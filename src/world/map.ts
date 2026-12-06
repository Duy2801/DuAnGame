import { mulberry32 } from '../game/utils';
import type { PanelId } from './bus';
import { T, TILE, isWaterTile } from './textures';

// ============================================================
// THIÊN ĐƯỜNG CÂU CÁ · QUẦN ĐẢO VỊNH THANH BÌNH (Bản đồ hữu cơ 72×52)
// Quần đảo ven hồ uốn lượn tự nhiên phong cách Studio Ghibli × Animal Crossing:
// Vịnh Làng Trăng Khuyết bờ Bắc + 6 vịnh sinh thái nối thông suốt cả đường bộ lẫn đường thủy!
// ============================================================

export type TownMapId =
  | 'lake'
  | 'coral_island'
  | 'lantern_town'
  | 'aurora_fjord'
  | 'sunset_mirage'
  | 'starfall_abyss';
export type MapId = TownMapId;

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const inRect = (r: Rect, tx: number, ty: number) => tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1;

export interface MapInfo {
  id: MapId;
  name: string;
  sub: string;
  icon: string;
  zone: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  spawn: [number, number];
  open: boolean;
}

export interface Structure {
  id: string;
  m: TownMapId;
  tex: string;
  tx: number;
  ty: number;
  tw: number;
  th: number;
  solidRows: number;
  label: string;
  panel: PanelId;
  door: [number, number];
  /** vị trí các ô cửa sổ phát sáng ấm áp về đêm (toạ độ tile cục bộ) */
  windows?: { x: number; y: number; w: number; h: number }[];
}

export interface NpcSpot {
  id: string;
  x: number;
  y: number;
  talk?: [number, number];
}

export interface Prop {
  tex: string;
  x: number;
  y: number;
}

export interface Waypoint {
  id: string;
  map: MapId;
  x: number;
  y: number;
  name: string;
  sub: string;
  icon: string;
  zoneId: number;
}

export interface LakeLife {
  moored: { x: number; y: number; flip?: boolean }[];
  routes: { tex: string; trail?: string; n?: number; pts: [number, number][]; loop: boolean; ms: number }[];
}

export interface FerrySpot {
  x: number;
  y: number;
  toMap: TownMapId;
  toSpawn: [number, number];
  label: string;
}

export interface MapData {
  info: MapInfo;
  ground: number[][];
  solid: boolean[][];
  /** ô vật cản dưới nước dành cho thuyền (đá ngầm, đảo nhỏ...) */
  boatSolid: boolean[][];
  props: Prop[];
  water: [number, number][];
  glows: { x: number; y: number; color: number; radius?: number }[];
  structures: Structure[];
  npcs: NpcSpot[];
  lakeLife: LakeLife;
  lamps: [number, number][];
  waypoints: Waypoint[];
  signs: { x: number; y: number; text: string }[];
  districts: (Rect & { name: string; level: string })[];
  /** Vị trí Hải Đăng San Hô (xoay tia sáng ban đêm) */
  lighthouse: { x: number; y: number };
  /** Có Hải Đăng đang hoạt động trên bản đồ này hay không */
  hasLighthouse?: boolean;
  /** Vị trí Thác Băng Cực Phong (sprite động + hạt sương bọt) */
  waterfall: { x: number; y: number };
  /** Có Thác Băng đang hoạt động trên bản đồ này hay không */
  hasWaterfall?: boolean;
  /** Bến phà / thuyền viễn dương đưa ngư thủ qua lại giữa các quần đảo */
  ferry?: FerrySpot;
}

export const MAP_W = 72;
export const MAP_H = 52;

const LAKE_INFO: MapInfo = {
  id: 'lake',
  name: 'Vịnh Thanh Bình',
  sub: 'Quần Đảo Câu Cá · 6 Vùng Nước Tuyệt Đẹp',
  icon: '🎣',
  zone: 0,
  ox: 0,
  oy: 0,
  w: MAP_W,
  h: MAP_H,
  spawn: [35, 11],
  open: true,
};

const CORAL_INFO: MapInfo = {
  id: 'coral_island',
  name: 'Quần Đảo San Hô Hoàng Hôn',
  sub: 'Quần Đảo Vòng San Hô · 4 Vùng Biển Huyền Ảo',
  icon: '🏝️',
  zone: 7,
  ox: 0,
  oy: 0,
  w: MAP_W,
  h: MAP_H,
  spawn: [12, 25],
  open: true,
};

const LANTERN_INFO: MapInfo = {
  id: 'lantern_town',
  name: 'Cổ Trấn Hoa Đăng Ven Sông',
  sub: 'Phố Cổ Song Ngạn · 4 Vùng Sông Nước Huyền Ảo',
  icon: '🏮',
  zone: 11,
  ox: 0,
  oy: 0,
  w: MAP_W,
  h: MAP_H,
  spawn: [24, 39],
  open: true,
};

const AURORA_INFO: MapInfo = {
  id: 'aurora_fjord',
  name: 'Vịnh Cực Quang Bắc Cực',
  sub: 'Hẻm Vịnh Băng Chữ V · 4 Vùng Bắc Cực Huyền Ảo',
  icon: '🌌',
  zone: 15,
  ox: 0,
  oy: 0,
  w: MAP_W,
  h: MAP_H,
  spawn: [36, 41],
  open: true,
};

const SUNSET_INFO: MapInfo = {
  id: 'sunset_mirage',
  name: 'Đảo Ảo Ảnh Hoàng Hôn',
  sub: 'Thế Giới Khung Giờ · Biển Gương Vàng Hồng · 2 Vùng Độc Quyền',
  icon: '🌅',
  zone: 19,
  ox: 0,
  oy: 0,
  w: MAP_W,
  h: MAP_H,
  spawn: [18, 36],
  open: true,
};

const STARFALL_INFO: MapInfo = {
  id: 'starfall_abyss',
  name: 'Đầm Tinh Vân Sao Băng',
  sub: 'Thế Giới Khung Giờ · Quần Đảo Thiên Thạch Pha Lê · 2 Vùng Độc Quyền',
  icon: '🌠',
  zone: 21,
  ox: 0,
  oy: 0,
  w: MAP_W,
  h: MAP_H,
  spawn: [36, 40],
  open: true,
};

export const MAPS: Record<TownMapId, MapInfo> = {
  lake: LAKE_INFO,
  coral_island: CORAL_INFO,
  lantern_town: LANTERN_INFO,
  aurora_fjord: AURORA_INFO,
  sunset_mirage: SUNSET_INFO,
  starfall_abyss: STARFALL_INFO,
};
export const TOWN_MAP_LIST: MapInfo[] = [
  LAKE_INFO,
  CORAL_INFO,
  LANTERN_INFO,
  AURORA_INFO,
  SUNSET_INFO,
  STARFALL_INFO,
];
export const OPEN_MAPS: MapId[] = [
  'lake',
  'coral_island',
  'lantern_town',
  'aurora_fjord',
  'sunset_mirage',
  'starfall_abyss',
];

export const isMapId = (id: unknown): id is MapId =>
  id === 'lake' ||
  id === 'coral_island' ||
  id === 'lantern_town' ||
  id === 'aurora_fjord' ||
  id === 'sunset_mirage' ||
  id === 'starfall_abyss';
export const isMapOpen = (id: MapId): boolean => OPEN_MAPS.includes(id);
export const zoneMapId = (zone?: number): MapId =>
  zone && zone >= 21
    ? 'starfall_abyss'
    : zone && zone >= 19
      ? 'sunset_mirage'
      : zone && zone >= 15
        ? 'aurora_fjord'
        : zone && zone >= 11
          ? 'lantern_town'
          : zone && zone >= 7
            ? 'coral_island'
            : 'lake';
export const toLocal = (_id: MapId, [x, y]: [number, number]): [number, number] => [x, y];
export const RESPAWN: { map: MapId; at: [number, number] } = { map: 'lake', at: [35, 11] };

/** 28 điểm dịch chuyển nhanh trên 6 thế giới (4 vĩnh viễn + 2 khung giờ đặc biệt) */
export const WAYPOINTS: Waypoint[] = [
  {
    id: 'wp_village',
    map: 'lake',
    x: 35,
    y: 10.2,
    name: 'Vịnh Làng Thanh Bình',
    sub: 'Quảng Trường La Bàn · Tiệm Câu · Thời Trang · Bảng Top',
    icon: '🏘️',
    zoneId: 1,
  },
  {
    id: 'wp_zone1',
    map: 'lake',
    x: 35,
    y: 19.0,
    name: 'Bờ Hồ Bình Minh',
    sub: 'Vùng 1 · Cầu Gỗ Trung Tâm · Vịnh Nước Ngọc Êm Ả',
    icon: '🌅',
    zoneId: 1,
  },
  {
    id: 'wp_zone2',
    map: 'lake',
    x: 13.5,
    y: 20.8,
    name: 'Đầm Sen Cổ Thụ',
    sub: 'Vùng 2 · Đảo Chòi Trà Sen Hồng · Hoa Anh Đào',
    icon: '🌸',
    zoneId: 2,
  },
  {
    id: 'wp_zone3',
    map: 'lake',
    x: 35,
    y: 29.8,
    name: 'Đảo Ngọc Trung Tâm',
    sub: 'Vùng 3 · Rừng Anh Đào & Lửa Trại · Vực Sâu Sapphire',
    icon: '🌊',
    zoneId: 3,
  },
  {
    id: 'wp_zone4',
    map: 'lake',
    x: 14.5,
    y: 37.0,
    name: 'Đầm Sương Đom Đóm',
    sub: 'Vùng 4 · Cầu Gỗ Uốn Rêu · Hàng Liễu Dạ Minh',
    icon: '🌙',
    zoneId: 4,
  },
  {
    id: 'wp_zone5',
    map: 'lake',
    x: 54.5,
    y: 38.5,
    name: 'Vịnh San Hô & Hải Đăng',
    sub: 'Vùng 5 · Bãi Cát Vàng · Rạn San Hô & Hải Đăng',
    icon: '🏝️',
    zoneId: 5,
  },
  {
    id: 'wp_zone6',
    map: 'lake',
    x: 60.5,
    y: 17.0,
    name: 'Vịnh Thác Băng Bắc Cực',
    sub: 'Vùng 6 · Thác Băng Tuôn Trào · Tinh Thể Pha Lê',
    icon: '❄️',
    zoneId: 6,
  },
  {
    id: 'wp_coral_harbor',
    map: 'coral_island',
    x: 13.0,
    y: 25.0,
    name: 'Bến Tiki Hải Đường',
    sub: 'Bán Đảo Tiki Bờ Tây · Tiệm Tiki · Biệt Thự Resort · Đền Vinh Danh',
    icon: '🏝️',
    zoneId: 7,
  },
  {
    id: 'wp_zone7',
    map: 'coral_island',
    x: 23.0,
    y: 25.0,
    name: 'Bãi Biển Hải Đường',
    sub: 'Vùng 7 · Cầu Gỗ Tiki Hướng Đông · Đầm Phá Pha Lê',
    icon: '🏖️',
    zoneId: 7,
  },
  {
    id: 'wp_zone8',
    map: 'coral_island',
    x: 35.0,
    y: 16.5,
    name: 'Xác Tàu Hải Tặc Cổ',
    sub: 'Vùng 8 · Đảo Cướp Biển Bờ Bắc · Vịnh Xác Tàu Đắm',
    icon: '⚓',
    zoneId: 8,
  },
  {
    id: 'wp_zone9',
    map: 'coral_island',
    x: 56.5,
    y: 25.0,
    name: 'Đền Ngọc Trai Huyền Ảo',
    sub: 'Vùng 9 · Đảo San Hô Viễn Đông · Thánh Địa Sò Ngọc',
    icon: '🐚',
    zoneId: 9,
  },
  {
    id: 'wp_zone10',
    map: 'coral_island',
    x: 39.0,
    y: 41.0,
    name: 'Hố Sâu Núi Lửa Biển',
    sub: 'Vùng 10 · Vành Đai Đá Obsidian Phía Nam · Vực Nhiệt Thủy',
    icon: '🌋',
    zoneId: 10,
  },
  {
    id: 'wp_lantern_harbor',
    map: 'lantern_town',
    x: 24.0,
    y: 39.0,
    name: 'Bến Hoa Đăng Phố Cổ',
    sub: 'Phố Đi Bộ Bờ Nam · Tiệm Câu Phố Hội · Tiệm Lụa Cô Linh',
    icon: '🏮',
    zoneId: 11,
  },
  {
    id: 'wp_zone11',
    map: 'lantern_town',
    x: 26.0,
    y: 33.0,
    name: 'Bến Hoa Đăng Phố Cổ',
    sub: 'Vùng 11 · Bến Thuyền Bờ Nam · Sông Hoa Đăng & Cá Koi',
    icon: '🏮',
    zoneId: 11,
  },
  {
    id: 'wp_zone12',
    map: 'lantern_town',
    x: 14.0,
    y: 14.0,
    name: 'Rừng Trúc Sương Mù',
    sub: 'Vùng 12 · Vịnh Trúc Ngọc Tây Bắc · Chòi Trà Sương Sớm',
    icon: '🎋',
    zoneId: 12,
  },
  {
    id: 'wp_zone13',
    map: 'lantern_town',
    x: 36.0,
    y: 25.0,
    name: 'Đảo Hoa Sen Cổ Trấn',
    sub: 'Vùng 13 · Đảo Nguyệt Liên Giữa Sông · Cổ Tự Chùa Son',
    icon: '⛩️',
    zoneId: 13,
  },
  {
    id: 'wp_zone14',
    map: 'lantern_town',
    x: 56.0,
    y: 26.0,
    name: 'Sông Ngân Hà Hoa Đăng',
    sub: 'Vùng 14 · Vịnh Hoa Đăng Phía Đông · Nguyệt Quang Kỳ Lân',
    icon: '🌕',
    zoneId: 14,
  },
  {
    id: 'wp_aurora_harbor',
    map: 'aurora_fjord',
    x: 36.0,
    y: 41.0,
    name: 'Bến Cảng Cực Quang',
    sub: 'Làng Cảng Bờ Nam · Nhà Gỗ Câu Cá · Tiệm Băng · Lầu Onsen',
    icon: '🌌',
    zoneId: 15,
  },
  {
    id: 'wp_zone15',
    map: 'aurora_fjord',
    x: 36.0,
    y: 33.5,
    name: 'Bến Cảng Cực Quang',
    sub: 'Vùng 15 · Cầu Gỗ Băng Cảng Nam · Vịnh Phản Chiếu Cực Quang',
    icon: '🌌',
    zoneId: 15,
  },
  {
    id: 'wp_zone16',
    map: 'aurora_fjord',
    x: 17.0,
    y: 25.0,
    name: 'Vịnh Chiến Thuyền Viking',
    sub: 'Vùng 16 · Vịnh Băng Trung Tây · Chiến Thuyền Rồng Đóng Băng',
    icon: '🛡️',
    zoneId: 16,
  },
  {
    id: 'wp_zone17',
    map: 'aurora_fjord',
    x: 52.5,
    y: 25.0,
    name: 'Đảo Suối Nóng Onsen Tuyết',
    sub: 'Vùng 17 · Đảo Nhiệt Trung Đông · Đầm Suối Nóng Ngọc Bích',
    icon: '♨️',
    zoneId: 17,
  },
  {
    id: 'wp_zone18',
    map: 'aurora_fjord',
    x: 36.0,
    y: 12.0,
    name: 'Vực Thẳm Sông Băng Vĩnh Cửu',
    sub: 'Vùng 18 · Vòm Băng Cực Bắc · Hố Sâu Pha Lê Tinh Tú',
    icon: '🧊',
    zoneId: 18,
  },
  {
    id: 'wp_sunset_harbor',
    map: 'sunset_mirage',
    x: 18.0,
    y: 36.0,
    name: 'Bến Gương Vàng',
    sub: 'Đảo Trăng Khuyết Tây · Tiệm Câu · Biệt Thự · Đền Vinh Danh',
    icon: '🌅',
    zoneId: 19,
  },
  {
    id: 'wp_zone19',
    map: 'sunset_mirage',
    x: 35.0,
    y: 38.0,
    name: 'Biển Gương Hoàng Hôn',
    sub: 'Vùng 19 · Bến Cồn Cát Vàng Hồng · Mặt Biển Phản Chiếu Mây Chiều',
    icon: '🪞',
    zoneId: 19,
  },
  {
    id: 'wp_zone20',
    map: 'sunset_mirage',
    x: 52.0,
    y: 18.5,
    name: 'Cổng Mặt Trời Chìm',
    sub: 'Vùng 20 · Đảo Vầng Dương Đông Bắc · Cổng Nhật Thực Nửa Chìm',
    icon: '⛩️',
    zoneId: 20,
  },
  {
    id: 'wp_starfall_harbor',
    map: 'starfall_abyss',
    x: 36.0,
    y: 40.0,
    name: 'Bến Đài Thiên Văn',
    sub: 'Cảng Đá Mặt Trăng Nam · Đài Câu · Tiệm Lụa · Điện Vinh Danh',
    icon: '🌠',
    zoneId: 21,
  },
  {
    id: 'wp_zone21',
    map: 'starfall_abyss',
    x: 36.0,
    y: 27.0,
    name: 'Bến Thiên Hà Trôi',
    sub: 'Vùng 21 · Đảo Thiên Hà Trung Tâm & Đôi Đảo Sao Rơi Tây–Đông',
    icon: '🌌',
    zoneId: 21,
  },
  {
    id: 'wp_zone22',
    map: 'starfall_abyss',
    x: 36.0,
    y: 12.5,
    name: 'Hố Đen Pha Lê Sao Băng',
    sub: 'Vùng 22 · Vành Thiên Thạch Cực Bắc · Xoáy Tinh Vân Pha Lê',
    icon: '☄️',
    zoneId: 22,
  },
];

export const waypointAt = (w: Waypoint): [number, number] => [w.x - MAPS[w.map].ox, w.y - MAPS[w.map].oy];

/** Các phân khu hiển thị banner khi dạo bước quanh hai quần đảo */
export const DISTRICTS: (Rect & { m: TownMapId; name: string; level: string })[] = [
  {
    m: 'lake',
    name: '🏘️ Vịnh Làng Thanh Bình',
    level: 'Quảng trường Trăng Khuyết · Tiệm Câu · Thời Trang · Bảng Top & Nhiệm Vụ',
    x0: 15,
    y0: 2,
    x1: 51,
    y1: 12,
  },
  {
    m: 'lake',
    name: '🌅 Vùng 1 · Bờ Hồ Bình Minh',
    level: 'Cầu gỗ trung tâm & đôi cầu vịnh · Nước ngọc trong veo êm ả',
    x0: 21,
    y0: 12,
    x1: 49,
    y1: 24,
  },
  {
    m: 'lake',
    name: '🌸 Vùng 2 · Đầm Sen Cổ Thụ',
    level: 'Đảo Chòi Trà Sen Hồng · Cầu đá vòm · Cá Koi & Hồng Liên Thần Ngư',
    x0: 2,
    y0: 12,
    x1: 23,
    y1: 31,
  },
  {
    m: 'lake',
    name: '🌊 Vùng 3 · Đảo Ngọc & Vực Thẳm Lòng Hồ',
    level: 'Đảo Ngọc Anh Đào · Vực sâu sapphire · Thủy Quái Leviathan',
    x0: 24,
    y0: 25,
    x1: 46,
    y1: 48,
  },
  {
    m: 'lake',
    name: '🌙 Vùng 4 · Đầm Sương Đom Đóm',
    level: 'Sàn gỗ rêu uốn lượn · Hàng liễu rủ dạ quang · Nguyệt Tinh Cổ Ngư',
    x0: 2,
    y0: 32,
    x1: 24,
    y1: 50,
  },
  {
    m: 'lake',
    name: '🏝️ Vùng 5 · Vịnh San Hô & Hải Đăng',
    level: 'Mũi cát vàng Hải Đăng · Rạn san hô ngũ sắc · Hải Hoàng Kỳ Lân Ngư',
    x0: 46,
    y0: 26,
    x1: 70,
    y1: 50,
  },
  {
    m: 'lake',
    name: '❄️ Vùng 6 · Vịnh Thác Băng Bắc Cực',
    level: 'Vịnh hẹp tuyết trắng · Thác băng tuôn trào · Băng Long Thần Ngư',
    x0: 50,
    y0: 1,
    x1: 70,
    y1: 26,
  },
  {
    m: 'coral_island',
    name: '🏝️ Bán Đảo Tiki Hải Đường',
    level: 'Phố Biển Bờ Tây · Quảng Trường Sao Biển · Tiệm Tiki · Resort & Bến Phà',
    x0: 3,
    y0: 14,
    x1: 16,
    y1: 37,
  },
  {
    m: 'coral_island',
    name: '🏖️ Vùng 7 · Bãi Biển Hải Đường',
    level: 'Cầu Gỗ Tiki Hướng Đông · Đầm Phá Pha Lê · Rạn San Hô Nắng Sớm',
    x0: 16,
    y0: 19,
    x1: 32,
    y1: 32,
  },
  {
    m: 'coral_island',
    name: '⚓ Vùng 8 · Xác Tàu Hải Tặc Cổ',
    level: 'Đảo Cướp Biển Bờ Bắc · Vịnh Xác Tàu Đắm · Kho Báu San Hô',
    x0: 18,
    y0: 2,
    x1: 50,
    y1: 20,
  },
  {
    m: 'coral_island',
    name: '🐚 Vùng 9 · Đền Ngọc Trai Huyền Ảo',
    level: 'Đảo San Hô Viễn Đông · Thánh Địa Sò Ngọc · Nước Dạ Quang',
    x0: 45,
    y0: 14,
    x1: 70,
    y1: 36,
  },
  {
    m: 'coral_island',
    name: '🌋 Vùng 10 · Hố Sâu Núi Lửa Biển',
    level: 'Vành Đai Đá Obsidian Phía Nam · Miệng Núi Lửa Ngầm · Đại Dương Thẳm',
    x0: 20,
    y0: 33,
    x1: 58,
    y1: 50,
  },
  {
    m: 'lantern_town',
    name: '🏮 Phố Cổ Hoa Đăng Bờ Nam',
    level: 'Phố Đi Bộ Đèn Lồng · Tiệm Câu Phố Hội · Tiệm Lụa Cô Linh & Bến Phà',
    x0: 5,
    y0: 34,
    x1: 54,
    y1: 48,
  },
  {
    m: 'lantern_town',
    name: '🏮 Vùng 11 · Bến Hoa Đăng Phố Cổ',
    level: 'Bến Thuyền Bờ Nam & Tây · Sông Lụa Đèn Lồng · Cá Koi & Kim Long',
    x0: 2,
    y0: 25,
    x1: 33,
    y1: 35,
  },
  {
    m: 'lantern_town',
    name: '🎋 Vùng 12 · Rừng Trúc Sương Mù',
    level: 'Vịnh Trúc Ngọc Tây Bắc · Chòi Trà Tre · Cầu Đỏ Tây & Sông Ngọc Bích',
    x0: 2,
    y0: 2,
    x1: 29,
    y1: 24,
  },
  {
    m: 'lantern_town',
    name: '⛩️ Vùng 13 · Đảo Hoa Sen Cổ Trấn',
    level: 'Đảo Nguyệt Liên Giữa Sông · Cổ Tự Chùa Son Bờ Bắc · Phượng Hoàng Ngư',
    x0: 29,
    y0: 4,
    x1: 49,
    y1: 34,
  },
  {
    m: 'lantern_town',
    name: '🌕 Vùng 14 · Sông Ngân Hà Hoa Đăng',
    level: 'Vịnh Hoa Đăng Phía Đông · Cầu Đỏ Đông · Bến Liễu Nguyệt Quang',
    x0: 49,
    y0: 10,
    x1: 70,
    y1: 48,
  },
  {
    m: 'aurora_fjord',
    name: '🌌 Làng Cảng Cực Quang Bờ Nam',
    level: 'Quảng Trường Hoa Tuyết · Nhà Gỗ Câu Cá · Tiệm Băng · Lầu Onsen & Bến Phà',
    x0: 16,
    y0: 37,
    x1: 56,
    y1: 49,
  },
  {
    m: 'aurora_fjord',
    name: '🌌 Vùng 15 · Bến Cảng Cực Quang',
    level: 'Đôi Cầu Gỗ Băng Cảng Nam · Vịnh Phản Chiếu Cực Quang · Kỳ Lân Biển',
    x0: 20,
    y0: 30,
    x1: 52,
    y1: 38,
  },
  {
    m: 'aurora_fjord',
    name: '🛡️ Vùng 16 · Vịnh Chiến Thuyền Viking',
    level: 'Vịnh Băng Trung Tây · Đảo Rồng Bắc Âu · Chiến Thuyền Viking',
    x0: 2,
    y0: 19,
    x1: 31,
    y1: 35,
  },
  {
    m: 'aurora_fjord',
    name: '♨️ Vùng 17 · Đảo Suối Nóng Onsen Tuyết',
    level: 'Đảo Nhiệt Trung Đông · Đầm Suối Nóng Ngọc Bích · Linh Ngư Suối Nóng',
    x0: 42,
    y0: 19,
    x1: 70,
    y1: 35,
  },
  {
    m: 'aurora_fjord',
    name: '🧊 Vùng 18 · Vực Thẳm Sông Băng Vĩnh Cửu',
    level: 'Vòm Băng Cực Bắc · Hố Sâu Pha Lê · Cá Voi Tinh Tú',
    x0: 2,
    y0: 1,
    x1: 69,
    y1: 18,
  },
  {
    m: 'sunset_mirage',
    name: '🌅 Bến Gương Vàng',
    level: 'Cồn Cát Trăng Khuyết Tây · Quảng Trường Mặt Trời · Bến Phà & Cửa Tiệm',
    x0: 4,
    y0: 23,
    x1: 26,
    y1: 47,
  },
  {
    m: 'sunset_mirage',
    name: '🪞 Vùng 19 · Biển Gương Hoàng Hôn',
    level: 'Đầm Phản Chiếu Vàng Hồng · Cầu Gỗ Xuyên Gương · Đột Biến Nhật Thực',
    x0: 2,
    y0: 26,
    x1: 46,
    y1: 50,
  },
  {
    m: 'sunset_mirage',
    name: '⛩️ Vùng 20 · Cổng Mặt Trời Chìm',
    level: 'Đảo Vầng Dương Đông Bắc · Khảm Đá Nhật Thực Ngầm · Thần Ngư Hoàng Hôn',
    x0: 30,
    y0: 2,
    x1: 69,
    y1: 29,
  },
  {
    m: 'starfall_abyss',
    name: '🌠 Bến Đài Thiên Văn',
    level: 'Cảng Đá Mặt Trăng Bờ Nam · La Bàn Tinh Tú · Bến Phà & Cửa Tiệm',
    x0: 18,
    y0: 35,
    x1: 54,
    y1: 49,
  },
  {
    m: 'starfall_abyss',
    name: '🌌 Vùng 21 · Bến Thiên Hà Trôi',
    level: 'Đảo Thiên Hà Tròn & Đôi Đảo Sao Rơi Tây–Đông · Cầu Ánh Sao',
    x0: 2,
    y0: 20,
    x1: 69,
    y1: 50,
  },
  {
    m: 'starfall_abyss',
    name: '☄️ Vùng 22 · Hố Đen Pha Lê Sao Băng',
    level: 'Vành Miệng Thiên Thạch Bắc · Tháp Pha Lê Tinh Vân · Đột Biến Tinh Vân',
    x0: 2,
    y0: 1,
    x1: 69,
    y1: 19,
  },
];

/** 8 Công trình chuyên biệt bố trí gọn dọc Đại Lộ Phố Chợ Trăng Khuyết trung tâm — đi bộ vài bước tới mọi tiệm! */
const STRUCTURES: Structure[] = [
  {
    id: 'questboard',
    m: 'lake',
    tex: 'b_quest',
    tx: 10.0,
    ty: 5.8,
    tw: 2,
    th: 2.0,
    solidRows: 1,
    label: '📋 Bảng Nhiệm Vụ Ngư Thủ',
    panel: 'quests',
    door: [11.0, 8.6],
  },
  {
    id: 'enchantshop',
    m: 'lake',
    tex: 'b_enchant',
    tx: 13.6,
    ty: 4.8,
    tw: 3.5,
    th: 3.2,
    solidRows: 2,
    label: '🔮 Đài Phù Phép',
    panel: 'enchantshop',
    door: [15.4, 8.8],
  },
  {
    id: 'fishshop',
    m: 'lake',
    tex: 'b_fish',
    tx: 18.8,
    ty: 4.6,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🪱 Tiệm Mồi & Hỗ Trợ Ông Năm',
    panel: 'fishing',
    door: [20.8, 8.9],
    windows: [
      { x: 19.4, y: 6.6, w: 0.55, h: 0.44 },
      { x: 21.65, y: 6.6, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'fishmarket',
    m: 'lake',
    tex: 'b_market',
    tx: 24.8,
    ty: 4.8,
    tw: 4,
    th: 3.2,
    solidRows: 2,
    label: '🐟 Chợ Cá Cô Tư · Thu Mua & Định Giá',
    panel: 'fishmarket',
    door: [26.8, 8.9],
  },
  {
    id: 'fishboard',
    m: 'lake',
    tex: 'b_board',
    tx: 30.8,
    ty: 5.4,
    tw: 2,
    th: 2.5,
    solidRows: 1,
    label: '🏆 Bảng Vinh Danh Top Câu Cá',
    panel: 'fishrank',
    door: [31.8, 8.6],
  },
  {
    id: 'rodshop',
    m: 'lake',
    tex: 'b_workshop',
    tx: 38.2,
    ty: 4.8,
    tw: 3.6,
    th: 3.2,
    solidRows: 2,
    label: '⚒️ Xưởng Luyện Cần & Vật Liệu',
    panel: 'rodshop',
    door: [40.0, 8.8],
  },
  {
    id: 'gachashop',
    m: 'lake',
    tex: 'b_gacha',
    tx: 43.4,
    ty: 4.8,
    tw: 3.5,
    th: 3.2,
    solidRows: 2,
    label: '🎁 Quầy Hộp Báu & Đổi Sò',
    panel: 'gachashop',
    door: [45.2, 8.8],
  },
  {
    id: 'wardrobe',
    m: 'lake',
    tex: 'b_fashion',
    tx: 48.2,
    ty: 4.6,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '👗 Tiệm Thời Trang Cô Linh',
    panel: 'wardrobe',
    door: [50.2, 8.9],
    windows: [
      { x: 48.8, y: 6.6, w: 0.55, h: 0.44 },
      { x: 51.05, y: 6.6, w: 0.55, h: 0.44 },
    ],
  },
];

/** 9 NPC chuyên trách đứng đón ngư thủ ngay cạnh từng cửa hàng trên Đại Lộ Trung Tâm & Bến Thuyền */
const NPCS: NpcSpot[] = [
  { id: 'questkeeper', x: 12.3, y: 8.6 },
  { id: 'enchanter', x: 17.4, y: 8.8 },
  { id: 'fisher', x: 23.2, y: 8.9 },
  { id: 'fishmonger', x: 29.2, y: 8.9 },
  { id: 'rankmaster', x: 33.1, y: 8.6 },
  { id: 'boatman', x: 36.8, y: 11.8 },
  { id: 'rodsmith', x: 42.1, y: 8.8 },
  { id: 'gachamaster', x: 47.2, y: 8.8 },
  { id: 'stylist', x: 52.4, y: 8.9 },
];

/** 8 thuyền neo dọc mọi bến câu + các tuyến thuyền chèo, thuyền buồm & đàn vịt tự nhiên khắp mặt hồ */
export const LAKE_LIFE: LakeLife = {
  moored: [
    { x: 42.3, y: 19.2 }, // Sát Cầu Gỗ Trung Tâm phía Đông (Vùng 1)
    { x: 25.3, y: 15.6, flip: true }, // Sát Cầu Vịnh Tây Làng (Vùng 1)
    { x: 45.2, y: 15.6 }, // Sát Cầu Hoàng Hôn Đông Làng (Vùng 1)
    { x: 19.3, y: 21.2 }, // Sát Sàn Câu Đảo Chòi Trà Đầm Sen (Vùng 2)
    { x: 44.3, y: 32.2 }, // Sát Bến Đông Đảo Ngọc (Vùng 3)
    { x: 18.3, y: 36.8 }, // Sát Cầu Gỗ Uốn Rêu Đầm Sương (Vùng 4)
    { x: 51.2, y: 38.5, flip: true }, // Sát Cầu Gỗ Vịnh San Hô (Vùng 5)
    { x: 57.2, y: 17.0, flip: true }, // Sát Bến Tuyết Thác Băng (Vùng 6)
  ],
  routes: [
    // Thuyền nan câu cá trôi êm ả phía Nam Đại Cầu Gỗ Trung Tâm (Vùng 1)
    {
      tex: 'boat_row',
      pts: [
        [25.5, 19.0],
        [28.5, 22.0],
        [35.0, 22.4],
        [42.0, 22.0],
        [45.0, 19.0],
      ],
      loop: false,
      ms: 36000,
    },
    // Thuyền buồm lướt gió qua Vực Sâu Sapphire & Vịnh San Hô (Vùng 3 & 5)
    {
      tex: 'boat_sail',
      pts: [
        [46, 25],
        [54, 28],
        [51, 34],
        [46, 41],
        [42, 38],
        [46, 31],
      ],
      loop: true,
      ms: 50000,
    },
    // Tàu buồm viễn dương cổ kính tuần tra vùng nước sâu phía Tây Đảo Ngọc
    {
      tex: 'ship_galleon',
      pts: [
        [24, 27],
        [26, 35],
        [23, 41],
        [20, 33],
      ],
      loop: true,
      ms: 58000,
    },
    // Đàn vịt mẹ & 3 vịt con bơi tung tăng vòng quanh Đảo Chòi Trà trong Đầm Sen Cổ Thụ (Vùng 2)
    {
      tex: 'duck',
      trail: 'duckling',
      n: 3,
      pts: [
        [18.0, 17.5],
        [21.5, 20.5],
        [20.5, 25.5],
        [15.5, 27.5],
        [10.5, 26.8],
      ],
      loop: false,
      ms: 32000,
    },
    // Đôi vịt trời dạo chơi gần Vịnh Tây Làng Thanh Bình
    {
      tex: 'duck',
      trail: 'duckling',
      n: 2,
      pts: [
        [27, 14],
        [30, 15.5],
        [27, 17.5],
      ],
      loop: false,
      ms: 24000,
    },
  ],
};

/** Cột đèn lồng gỗ ấm dọc Quảng Trường Trăng Khuyết, cầu gỗ và các bến câu */
const LAMPS: [number, number][] = [
  [17, 9],
  [22, 10],
  [28, 9],
  [33, 9],
  [36, 9],
  [41, 9],
  [46, 9],
  [30, 18],
  [40, 18],
  [21, 15],
  [49, 15],
  [12, 20],
  [15, 20],
  [32, 31],
  [38, 31],
  [54, 37],
  [60, 16],
];

/** Biển chỉ dẫn sinh thái tại từng vùng câu cá */
const SIGNS: { x: number; y: number; text: string }[] = [
  {
    x: 31.2,
    y: 11.2,
    text: '🪧 [Quảng Trường Ngư Vương] Toàn bộ 8 cửa tiệm (Mồi, Chợ Cá, Xưởng Cần, Hộp Báu, Thời Trang, Phù Phép) trải dọc Đại Lộ Trăng Khuyết ngay trước mắt — đứng sát mép nước bấm [V] để hạ thủy thuyền!',
  },
  {
    x: 15.2,
    y: 10.6,
    text: '🪧 [Vùng 2: Đầm Sen Cổ Thụ] Men theo vườn hoa anh đào qua Cầu Đá Vòm tới Đảo Chòi Trà săn 🌸 Hồng Liên Thần Ngư!',
  },
  {
    x: 37.5,
    y: 35.6,
    text: '🪧 [Vùng 3: Đảo Ngọc & Lòng Hồ Sâu] Vùng nước sâu quanh Đảo Ngọc là nơi cá hải tượng & 🦑 Thủy Quái Leviathan thường xuyên xuất hiện!',
  },
  {
    x: 5.8,
    y: 38.4,
    text: '🪧 [Vùng 4: Đầm Sương Đom Đóm] Sàn gỗ rêu giữa làn sương tím huyền ảo — săn cá dạ quang & 🔮 Nguyệt Tinh Cổ Ngư!',
  },
  {
    x: 61.2,
    y: 38.2,
    text: '🪧 [Vùng 5: Vịnh San Hô & Hải Đăng] Bãi cát vàng rực nắng bên ngọn Hải Đăng cổ — săn 👑 Hải Hoàng Kỳ Lân Ngư!',
  },
  {
    x: 51.6,
    y: 9.8,
    text: '🪧 [Vùng 6: Vịnh Thác Băng Bắc Cực] Qua Đèo Tuyết hoặc chèo thuyền vào vịnh băng săn ❄️ Băng Long Thần Ngư dưới chân Thác Băng!',
  },
];

const GLOW_COLORS: Record<string, { color: number; radius: number }> = {
  wisp_lantern: { color: 0x7dd3fc, radius: 42 },
  shrine_lantern: { color: 0xfde047, radius: 44 },
  silk_lantern: { color: 0xfbbf24, radius: 44 },
  aurora_lantern: { color: 0x34d399, radius: 46 },
  river_lantern: { color: 0xfcd34d, radius: 32 },
  glow_shroom: { color: 0x5eead4, radius: 24 },
  ice_crystal: { color: 0x7dd3fc, radius: 32 },
  sun_gate_arch: { color: 0xfdba74, radius: 78 },
  sunset_crystal: { color: 0xfb923c, radius: 36 },
  astral_spire: { color: 0xa78bfa, radius: 64 },
  star_crystal: { color: 0x22d3ee, radius: 36 },
};

/** Đường bờ Bắc uốn trăng khuyết mềm mại cho Vịnh Làng + Vịnh Đầm Sen + Vịnh Hẹp Thác Băng */
function northShoreY(x: number): number {
  if (x < 16) {
    return Math.round(13.6 + Math.sin((x - 6) * 0.5) * 1.0);
  }
  if (x <= 50) {
    // Vịnh Trăng Khuyết ôm quanh Làng Thanh Bình: lõm dịu về Bắc ở tâm (x=35 -> y=12), vươn mềm xuống Nam 2 bên cánh (y=14)
    const dx = (x - 35) / 14.2;
    return Math.round(12.0 + dx * dx * 2.35 + Math.sin(x * 0.34) * 0.3);
  }
  if (x <= 53) {
    return Math.round(13.5 - (x - 50) * 1.15);
  }
  if (x <= 63) {
    // Vịnh hẹp băng giá ăn sâu lên chân Thác Băng (x: 58..63, y: 9)
    return Math.round(9.1 + Math.max(0, (57 - x) * 0.35));
  }
  return 11;
}

/** Đường bờ Tây uốn mềm tạo hai vịnh: Đầm Sen Cổ Thụ & Đầm Sương Đom Đóm */
function westShoreX(y: number): number {
  const marshPoint = Math.exp(-Math.pow((y - 31.2) / 3.2, 2)) * 1.8;
  const raw = 6.7 + Math.sin((y - 13) * 0.22) * 1.2 + Math.cos((y - 25) * 0.41) * 0.55 + marshPoint;
  return Math.max(6, Math.min(9, Math.round(raw)));
}

/** Đường bờ Đông uốn mềm: vách vịnh tuyết Bắc Cực & Mũi Hải Đăng Cát Vàng nhô kiêu hãnh */
function eastShoreX(y: number): number {
  if (y <= 25) {
    return Math.max(62, Math.min(64, Math.round(63.4 + Math.sin(y * 0.31) * 0.8)));
  }
  // Mũi đất Hải Đăng San Hô nhô uyển chuyển về phía Tây quanh y=35.5
  const headland = Math.exp(-Math.pow((y - 35.5) / 4.1, 2)) * 5.2;
  const raw = 62.6 - headland + Math.sin(y * 0.28) * 0.7;
  return Math.max(57, Math.min(63, Math.round(raw)));
}

/** Đường bờ Nam uốn lượn tự nhiên thành các vịnh nhỏ êm đềm */
function southShoreY(x: number): number {
  if (x >= 33 && x <= 37) return 43;
  const raw = 43.8 + Math.sin(x * 0.14) * 1.15 + Math.cos(x * 0.29) * 0.6;
  return Math.max(42, Math.min(45, Math.round(raw)));
}

/** Phân vùng màu nước uốn cong hữu cơ (không cắt đường thẳng dọc/ngang cứng!) */
function waterBiomeFor(x: number, y: number): number {
  const wave = Math.sin(x * 0.17 + y * 0.14) * 1.6 + Math.cos(x * 0.11 - y * 0.19) * 1.1;
  if (x + wave * 0.7 >= 50 && y + wave * 0.5 < 25.5) return TILE.WATER_GLACIER;
  if (x + wave * 0.7 >= 46 && y + wave * 0.5 >= 25.5) return TILE.WATER_CORAL;
  if (x + wave * 0.6 <= 22.5 && y + wave * 0.5 < 31.5) return TILE.WATER_LOTUS;
  if (x + wave * 0.6 <= 23.5 && y + wave * 0.5 >= 31.5) return TILE.WATER_MIST;
  if (y + wave * 0.55 >= 23) return TILE.WATER_DEEP;
  return TILE.WATER_SHALLOW;
}

/**
 * Dọn tiểu cảnh chồng lấn, lát thềm quảng trường dưới từng cửa hàng, khóa va chạm theo ô nguyên
 * và dành sẵn khoảng trống quanh cửa ra vào & từng NPC chủ tiệm.
 */
function applyStructuresAndNpcPads(
  structures: Structure[],
  npcs: NpcSpot[],
  w: number,
  h: number,
  ground: number[][],
  solid: boolean[][],
  boatSolid: boolean[][],
  props: Prop[],
  reserveFn: (x0: number, y0: number, x1: number, y1: number) => void,
) {
  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const PROTECTED = new Set([
    'bridge_stone_h',
    'bridge_stone_v',
  ]);

  const hitsFootprint = (px: number, py: number): boolean => {
    const tx = Math.floor(px / T);
    const ty = Math.floor((py - 8) / T);
    for (const s of structures) {
      const x0 = Math.floor(s.tx);
      const x1 = Math.ceil(s.tx + s.tw);
      const y0 = Math.floor(s.ty);
      const b = Math.ceil(s.ty + s.th);
      if (tx >= x0 && tx < x1 && ty >= y0 && ty <= b) return true;
      const dx = Math.floor(s.door[0]);
      const dy = Math.floor(s.door[1]);
      if (Math.abs(tx - dx) <= 1 && Math.abs(ty - dy) <= 1) return true;
    }
    for (const n of npcs) {
      const nx = Math.floor(n.x);
      const ny = Math.floor(n.y);
      if (Math.abs(tx - nx) <= 1 && Math.abs(ty - ny) <= 1) return true;
    }
    return false;
  };

  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i];
    if (PROTECTED.has(p.tex)) continue;
    if (hitsFootprint(p.x, p.y)) {
      const tx = Math.floor(p.x / T);
      const ty = Math.floor((p.y - 8) / T);
      if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) {
        solid[ty][tx] = false;
      }
      props.splice(i, 1);
    }
  }

  for (const s of structures) {
    const x0 = Math.floor(s.tx);
    const x1 = Math.ceil(s.tx + s.tw);
    const y0 = Math.floor(s.ty);
    const b = Math.ceil(s.ty + s.th);
    for (let y = y0; y <= b; y++) {
      for (let x = x0; x < x1; x++) {
        if (ok(x, y) && !isWaterTile(ground[y][x]) && ground[y][x] !== TILE.DOCK && ground[y][x] !== TILE.DOCK_EDGE) {
          ground[y][x] = TILE.PLAZA;
        }
      }
    }
    const dx = Math.floor(s.door[0]);
    const dy = Math.floor(s.door[1]);
    for (let y = dy - 1; y <= dy; y++) {
      for (let x = dx - 1; x <= dx + 1; x++) {
        if (ok(x, y) && !isWaterTile(ground[y][x]) && ground[y][x] !== TILE.DOCK && ground[y][x] !== TILE.DOCK_EDGE) {
          if (ground[y][x] !== TILE.PLAZA) ground[y][x] = TILE.PATH;
          solid[y][x] = false;
        }
      }
    }
    for (let y = b - s.solidRows; y < b; y++) {
      for (let x = x0; x < x1; x++) {
        if (ok(x, y)) {
          solid[y][x] = true;
          boatSolid[y][x] = true;
        }
      }
    }
    reserveFn(x0 - 1, y0 - 1, x1, b + 1);
    reserveFn(dx - 1, dy - 1, dx + 1, dy + 1);
  }

  for (const n of npcs) {
    const nx = Math.floor(n.x);
    const ny = Math.floor(n.y);
    reserveFn(nx - 1, ny - 1, nx + 1, ny + 1);
    if (ok(nx, ny) && !isWaterTile(ground[ny][nx])) {
      solid[ny][nx] = false;
      if (ground[ny][nx] !== TILE.DOCK && ground[ny][nx] !== TILE.DOCK_EDGE && ground[ny][nx] !== TILE.PLAZA) {
        ground[ny][nx] = TILE.PATH;
      }
    }
  }
}

/** Dựng bản đồ Quần Đảo Vịnh Thanh Bình 72×52 (Map #1 — giữ nguyên 100% mọi tọa độ!) */
function buildLakeMap(): MapData {
  const rnd = mulberry32(20261204);
  const w = MAP_W;
  const h = MAP_H;

  const ground: number[][] = [];
  const solid: boolean[][] = [];
  const boatSolid: boolean[][] = [];
  const reserved: boolean[][] = [];

  for (let y = 0; y < h; y++) {
    ground.push(new Array(w).fill(TILE.GRASS));
    solid.push(new Array(w).fill(false));
    boatSolid.push(new Array(w).fill(true));
    reserved.push(new Array(w).fill(false));
  }

  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.floor(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.floor(x1)); x++) {
        fn(x, y);
      }
    }
  };
  const reserve = (x0: number, y0: number, x1: number, y1: number) => each(x0, y0, x1, y1, (x, y) => (reserved[y][x] = true));
  const fill = (x0: number, y0: number, x1: number, y1: number, tile: number) =>
    each(x0, y0, x1, y1, (x, y) => {
      ground[y][x] = tile;
      const isW = isWaterTile(tile);
      solid[y][x] = isW;
      boatSolid[y][x] = !isW;
    });
  const paintDisc = (cx: number, cy: number, rx: number, ry: number, tileFn: (x: number, y: number) => number, doReserve = false) => {
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        const t = tileFn(x, y);
        ground[y][x] = t;
        const isW = isWaterTile(t);
        solid[y][x] = isW;
        boatSolid[y][x] = !isW;
        if (doReserve) reserved[y][x] = true;
      }
    });
  };
  /** Vẽ đường mòn uốn lượn mềm mại qua chuỗi tọa độ tâm */
  const paintRibbon = (pts: [number, number][], radius: number, tileFn: (x: number, y: number) => number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const cx = x0 + (x1 - x0) * k;
        const cy = y0 + (y1 - y0) * k;
        paintDisc(cx, cy, radius, radius, tileFn, true);
        reserve(cx - radius - 0.8, cy - radius - 0.8, cx + radius + 0.8, cy + radius + 0.8);
      }
    }
  };

  const props: Prop[] = [];
  const glows: MapData['glows'] = [];
  const treePositions: [number, number][] = [];

  const placeL = (tex: string, xIn: number, yIn: number, isSolid = true, blockBoat = isSolid) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y)) return;
    props.push({ tex, x: x * T + 8, y: y * T + 16 });
    if (isSolid) solid[y][x] = true;
    if (blockBoat) boatSolid[y][x] = true;
    reserved[y][x] = true;
    const gl = GLOW_COLORS[tex];
    if (gl) glows.push({ x: x * T + 8, y: y * T + 4, color: gl.color, radius: gl.radius });
  };

  const canPlaceTree = (x: number, y: number, minDist = 2.15): boolean => {
    if (!ok(x, y) || reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) return false;
    for (const [tx, ty] of treePositions) {
      if (Math.hypot(tx - x, ty - y) < minDist) return false;
    }
    return true;
  };

  const placeTree = (tex: string, x: number, y: number, minDist = 2.15): boolean => {
    if (!canPlaceTree(x, y, minDist)) return false;
    placeL(tex, x, y, true, true);
    treePositions.push([x, y]);
    return true;
  };

  const placeTreeCluster = (cx: number, cy: number, radius: number, count: number, speciesFn: (x: number, y: number, i: number) => string) => {
    let placed = 0;
    for (let tries = 0; tries < count * 14 && placed < count; tries++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.65) * radius;
      const tx = Math.round(cx + Math.cos(ang) * dist);
      const ty = Math.round(cy + Math.sin(ang) * dist);
      if (tx <= 0 || ty <= 0 || tx >= w - 1 || ty >= h - 1) continue;
      if (placeTree(speciesFn(tx, ty, placed), tx, ty, 2.25)) placed++;
    }
  };

  // ---------------- 1. NỀN ĐỊA HÌNH ĐẤT LIỀN CHUYỂN SINH THÁI UỐN CONG TỰ NHIÊN ----------------
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = rnd();
      const wob = Math.sin(x * 0.21 + y * 0.17) * 2.1 + Math.cos(x * 0.13 - y * 0.23) * 1.3;
      if (x + wob >= 51 && y + wob * 0.5 < 26) {
        // Vùng 6: Tuyết trắng núi cao Đông Bắc
        ground[y][x] = r < 0.64 ? TILE.SNOW : TILE.SNOW2;
      } else if (x + wob >= 46 && y + wob * 0.5 >= 26) {
        // Vùng 5: Cát kem vàng nhiệt đới Đông Nam
        ground[y][x] = r < 0.68 ? TILE.SAND : TILE.SAND2;
      } else if (x + wob <= 22 && y + wob * 0.5 >= 32) {
        // Vùng 4: Đầm sương liễu rủ Tây Nam
        ground[y][x] = r < 0.7 ? TILE.SWAMP : TILE.SWAMP2;
      } else if (x + wob <= 21 && y + wob * 0.5 >= 9 && y + wob * 0.5 < 32) {
        // Vùng 2: Bờ Đầm Sen & vườn hoa anh đào phía Tây
        ground[y][x] = r < 0.58 ? TILE.MOSS : r < 0.84 ? TILE.PETALS : TILE.FLOWERS;
      } else {
        // Vùng 1 & 3: Thảo nguyên nắng ấm & Làng Thanh Bình
        ground[y][x] = r < 0.62 ? TILE.GRASS : r < 0.85 ? TILE.GRASS2 : TILE.FLOWERS;
      }
    }
  }

  // ---------------- 2. ĐÀO LÒNG HỒ UỐN LƯỢN TRĂNG KHUYẾT & 6 VỊNH SINH THÁI ----------------
  for (let y = 9; y <= 45; y++) {
    const wEdge = westShoreX(y);
    const eEdge = eastShoreX(y);
    for (let x = wEdge; x <= eEdge; x++) {
      const nEdge = northShoreY(x);
      const sEdge = southShoreY(x);
      if (y < nEdge || y > sEdge) continue;
      ground[y][x] = waterBiomeFor(x, y);
      solid[y][x] = true;
      boatSolid[y][x] = false;
    }
  }

  // Mỏm cỏ rêu & hoa sen tự nhiên chia duyên dáng cửa Vịnh Đầm Sen (x: 17..20, y: 13..15)
  paintDisc(19.2, 14.2, 2.3, 1.5, (x, y) => ((x + y) % 2 === 0 ? TILE.MOSS : TILE.PETALS), false);

  // Viền băng pha lê mỏng ôm mép vịnh tuyết Vùng 6 (y: 8..25)
  for (let y = 8; y <= 25; y++) {
    for (let x = 50; x <= 66; x++) {
      if (isWaterTile(ground[y][x])) continue;
      const adjGlacier =
        ground[y + 1]?.[x] === TILE.WATER_GLACIER ||
        ground[y - 1]?.[x] === TILE.WATER_GLACIER ||
        ground[y]?.[x - 1] === TILE.WATER_GLACIER ||
        ground[y]?.[x + 1] === TILE.WATER_GLACIER;
      if (adjGlacier) ground[y][x] = (x + y) % 2 === 0 ? TILE.ICE : TILE.ICE2;
    }
  }

  // ---------------- 3. VỊNH LÀNG THANH BÌNH TRĂNG KHUYẾT & QUẢNG TRƯỜNG LA BÀN ----------------
  // Thảm cỏ hoa dại & cánh anh đào nền dịu quanh Vịnh Làng
  for (let y = 2; y <= 13; y++) {
    for (let x = 14; x <= 51; x++) {
      if (isWaterTile(ground[y][x])) continue;
      const r = rnd();
      ground[y][x] = r < 0.44 ? TILE.GRASS : r < 0.72 ? TILE.GRASS2 : r < 0.88 ? TILE.FLOWERS : TILE.PETALS;
    }
  }

  // Đại lộ Trăng Khuyết cát vàng nắng uốn cong mềm mại dọc toàn bộ 8 cửa tiệm trung tâm!
  paintRibbon(
    [
      [10.5, 9.5],
      [15, 9.6],
      [21, 9.5],
      [28, 9.5],
      [35, 9.5],
      [42, 9.5],
      [48, 9.5],
      [52.5, 9.3],
    ],
    1.65,
    () => TILE.PATH,
  );

  // Quảng trường đá sa thạch Trăng Khuyết ôm quanh 8 cửa tiệm trung tâm
  for (let y = 6; y <= 11; y++) {
    for (let x = 10; x <= 52; x++) {
      if (isWaterTile(ground[y][x])) continue;
      const arcY = 9.3 + Math.pow((x - 35) / 18.0, 2) * 1.1;
      const distArc = Math.abs(y - arcY);
      const centralDist = Math.hypot((x - 35.5) / 4.2, (y - 8.5) / 2.6);
      if (centralDist <= 1.0 || (distArc <= 1.25 && x >= 11 && x <= 51)) {
        ground[y][x] = TILE.PLAZA;
        solid[y][x] = false;
        boatSolid[y][x] = true;
      }
    }
  }
  reserve(9, 4, 53, 12);

  // Dải cát kem ấm ôm dịu sát mép nước Vịnh Trăng Khuyết
  for (let x = 20; x <= 49; x++) {
    const sy = northShoreY(x) - 1;
    if (ok(x, sy) && !isWaterTile(ground[sy][x]) && ground[sy][x] !== TILE.PLAZA) {
      ground[sy][x] = x % 2 === 0 ? TILE.SAND : TILE.SAND2;
    }
  }
  // Bồn hoa & thảm cánh anh đào viền giữa các công trình & sườn đồi làng
  for (const [fx, fy] of [
    [20, 8], [21, 8], [28, 7], [29, 7], [31, 7], [39, 7], [40, 7], [47, 8], [48, 8],
    [26, 11], [27, 11], [28, 11], [42, 11], [43, 11], [44, 11],
  ]) {
    if (ok(fx, fy) && !isWaterTile(ground[fy][fx])) {
      ground[fy][fx] = (fx + fy) % 2 === 0 ? TILE.FLOWERS : TILE.PETALS;
    }
  }
  reserve(13, 4, 52, 12);

  // --- ĐẠI CẦU GỖ TRUNG TÂM & ĐÔI CẦU VỊNH DUYÊN DÁNG (VÙNG 1) ---
  // Cầu Gỗ Trung Tâm rộng rãi (x: 33..37, y: 11..18) + Sàn câu chữ T & đôi ban công ngắm hồ (x: 29..41, y: 18..20)
  fill(33, 11, 37, 18, TILE.DOCK);
  fill(30, 18, 40, 18, TILE.DOCK);
  fill(29, 19, 41, 19, TILE.DOCK);
  fill(30, 20, 40, 20, TILE.DOCK);
  reserve(28, 11, 42, 21);

  // Cầu Vịnh Tây Làng (x: 22..24, y: 12..16) + bục ngắm cảnh (x: 21..24, y: 15..16)
  fill(22, 12, 24, 16, TILE.DOCK);
  fill(21, 15, 24, 16, TILE.DOCK);
  reserve(20, 11, 25, 17);

  // Cầu Hoàng Hôn Đông Làng (x: 46..48, y: 12..16) + bục ngắm cảnh (x: 46..49, y: 15..16)
  fill(46, 12, 48, 16, TILE.DOCK);
  fill(46, 15, 49, 16, TILE.DOCK);
  reserve(45, 11, 50, 17);

  // Tiểu cảnh ấm cúng dọc Vịnh Làng Trăng Khuyết (xếp gọn giữa các khe cửa tiệm, không che cửa hay chắn lối!)
  placeL('flower_trellis', 33, 5, true);
  placeL('flower_trellis', 36, 5, true);
  placeL('picnic_table', 20, 11, true);
  placeL('picnic_table', 49, 11, true);
  for (const [fx, fy] of [[17, 8], [33, 8], [36, 8], [41, 8], [46, 8]]) {
    placeL('flowerbed', fx, fy, true);
  }
  placeL('bench', 27, 11, true);
  placeL('bench', 43, 11, true);
  placeL('barrel', 22, 8, true);
  placeL('crate', 28, 8, true);
  placeL('net_rack', 30, 20, true);
  placeL('crate', 40, 20, true);
  placeL('barrel', 21, 16, true);
  placeL('crate', 49, 16, true);
  // Cọc gỗ quấn dây thừng neo thuyền sát mép cầu (không cản đi bộ hay thuyền)
  placeL('dock_post', 28, 19, false, false);
  placeL('dock_post', 42, 18, false, false);
  placeL('dock_post', 25, 14, false, false);
  placeL('dock_post', 45, 14, false, false);

  // ---------------- 4. ĐƯỜNG VEN BỜ TÂY & VÙNG 2: ĐẦM SEN CỔ THỤ ----------------
  // Đường hoa uốn lượn từ Vịnh Làng phía Tây xuống Đường Ven Hồ Tây & Cầu Đá Vòm Đầm Sen
  paintRibbon(
    [
      [15, 10.5],
      [11, 11.2],
      [7, 12.2],
      [4.5, 14.5],
      [4.2, 21.0],
      [4.4, 28.5],
      [4.5, 36.5],
      [4.8, 43.5],
      [7.0, 46.5],
    ],
    1.35,
    (_x, y) => (y >= 32 ? TILE.STONE2 : TILE.PATH),
  );

  // Đảo Chòi Trà Sen Hồng bo tròn hữu cơ (x: 10..16, y: 19..24)
  paintDisc(13.0, 21.5, 3.75, 3.1, (x, y) => ((x + y) % 3 === 0 ? TILE.PETALS : TILE.MOSS), true);
  // Sàn gỗ đón khách & bục câu ngắm sen hướng Đông (x: 11..15, y: 20..22 + x: 16..18, y: 20..22)
  fill(11, 20, 15, 22, TILE.DOCK);
  fill(16, 20, 18, 22, TILE.DOCK);
  reserve(9, 18, 19, 25);

  // Cầu Đá Vòm Đông-Tây nối Đường Ven Hồ Tây sang Đảo Chòi Trà Sen (x: 4..10, y: 20..22 — 7×3 ô!)
  fill(4, 20, 10, 22, TILE.STONE);
  reserve(3, 19, 10, 23);
  placeL('bridge_stone_h', 7, 22, false, true);

  // Studio Chòi Trà Đầm Sen tọa lạc nửa Nam Đảo Sen (để khoảng sân đón y: 19..22 thoáng đẹp!)
  placeL('pavilion', 13, 23, true, true);
  solid[23][12] = true;
  solid[23][14] = true;
  placeL('shrine_lantern', 11, 19, true);
  placeL('shrine_lantern', 15, 19, true);
  placeL('bench', 11, 22, true);
  placeL('bench', 15, 22, true);
  placeL('dock_post', 19, 20, false, false);

  // Cụm hoa sen hồng rực rỡ & lá súng dày tự nhiên quanh Đảo Chòi Trà & mỏm rêu (thuyền lướt êm!)
  for (const [x, y, tex] of [
    [8, 15, 'lotus'], [9, 15, 'lilypad'], [10, 16, 'lotus'], [12, 16, 'lilypad'],
    [15, 15, 'lotus'], [16, 16, 'lilypad'], [17, 17, 'lotus'], [18, 16, 'lotus'],
    [20, 17, 'lilypad'], [21, 18, 'lotus'], [20, 20, 'lilypad'], [20, 23, 'lotus'],
    [19, 25, 'lotus'], [17, 26, 'lilypad'], [15, 27, 'lotus'], [13, 26, 'lilypad'],
    [11, 26, 'lotus'], [9, 25, 'lilypad'], [8, 24, 'lotus'], [8, 27, 'lotus'],
    [12, 28, 'lotus'], [17, 29, 'lilypad'], [20, 28, 'lotus'], [10, 18, 'lilypad'],
    [16, 18, 'lotus'], [22, 21, 'lilypad'],
  ] as [number, number, string][]) {
    if (isWaterTile(ground[y]?.[x])) placeL(tex, x, y, false, false);
  }
  for (const [x, y] of [[8, 17], [16, 14], [19, 16], [9, 29], [21, 26]]) {
    if (isWaterTile(ground[y]?.[x])) placeL('reeds', x, y, false, false);
  }

  // ---------------- 5. VÙNG 4: ĐẦM SƯƠNG ĐOM ĐÓM (TÂY NAM) ----------------
  // Sàn gỗ rêu uốn bậc tự nhiên vươn ra giữa đầm nước tím huyền ảo
  fill(5, 38, 11, 39, TILE.DOCK);
  fill(10, 36, 15, 38, TILE.DOCK);
  fill(14, 35, 17, 38, TILE.DOCK);
  reserve(4, 34, 18, 40);

  // Đèn lồng dạ minh, nấm phát sáng & góc lửa trại bên bờ Đầm Sương
  for (const [x, y] of [[10, 36], [16, 35], [14, 38], [6, 40], [17, 46]]) {
    placeL('wisp_lantern', x, y, true);
  }
  placeL('campfire_spot', 14, 46, true);
  placeL('bench', 12, 46, true);
  placeL('dock_post', 18, 35, false, false);
  for (const [x, y] of [[6, 33], [6, 35], [8, 45], [11, 45], [16, 45], [20, 46], [5, 42]]) {
    if (!isWaterTile(ground[y]?.[x]) && !solid[y]?.[x]) placeL('glow_shroom', x, y, false, false);
  }
  for (const [x, y] of [[9, 33], [11, 34], [18, 33], [9, 41], [13, 42], [19, 41], [16, 42]]) {
    if (isWaterTile(ground[y]?.[x])) placeL('reeds', x, y, false, false);
  }

  // ---------------- 6. ĐƯỜNG BỜ NAM & VÙNG 3: ĐẢO NGỌC TRUNG TÂM SAPPHIRE ----------------
  // Đường dạo bờ Nam uốn lượn mềm từ Đầm Sương → Cầu Đảo Ngọc → Bãi Cát Vàng San Hô
  paintRibbon(
    [
      [7.0, 46.5],
      [16.0, 47.2],
      [26.0, 46.8],
      [35.0, 46.0],
      [44.0, 46.8],
      [54.0, 46.8],
      [62.5, 45.2],
      [65.5, 41.5],
    ],
    1.4,
    (x) => (x >= 47 ? TILE.SAND : TILE.PATH),
  );
  // Nối gọn xuống chân Cầu Đá Vòm Nam Hồ (x: 34..36, y: 44..46)
  fill(34, 44, 36, 46, TILE.PATH);
  reserve(33, 43, 37, 47);

  // Đảo Ngọc Trung Tâm hình bán nguyệt hữu cơ rực rỡ (x: 29..41, y: 28..37)
  for (let y = 28; y <= 37; y++) {
    for (let x = 29; x <= 41; x++) {
      const dx = (x - 35.0) / 6.0;
      const dy = (y - 32.5) / 4.55;
      // Nét uốn khuyết mềm tạo dáng bán nguyệt tự nhiên
      const cove = Math.exp(-Math.pow((x - 35) / 2.2, 2)) * (y < 30 ? 0.14 : 0);
      if (dx * dx + dy * dy + cove <= 1.04) {
        ground[y][x] = (x + y) % 3 === 0 ? TILE.FLOWERS : (x + y) % 2 === 0 ? TILE.GRASS2 : TILE.GRASS;
        solid[y][x] = false;
        boatSolid[y][x] = true;
      }
    }
  }
  // Quảng trường đá tròn ấm quanh lửa trại trung tâm Đảo Ngọc (x: 33..37, y: 31..34)
  paintDisc(35.0, 32.5, 2.6, 2.0, () => TILE.PLAZA, true);
  fill(34, 35, 36, 37, TILE.STONE2);
  reserve(28, 27, 42, 38);

  // Cầu Gỗ Vực Sâu hướng Bắc từ Đảo Ngọc (x: 34..36, y: 25..28 + sàn T x: 32..38, y: 24..25)
  fill(34, 25, 36, 28, TILE.DOCK);
  fill(32, 24, 38, 25, TILE.DOCK);
  reserve(31, 23, 39, 29);

  // Bến thuyền nhỏ phía Đông Đảo Ngọc (x: 41..43, y: 31..33)
  fill(41, 31, 43, 33, TILE.DOCK);
  reserve(40, 30, 44, 34);

  // Cầu Đá Vòm Nam Hồ nối Đảo Ngọc với Đường Bờ Nam (x: 34..36, y: 38..43 — 3×6 ô!)
  fill(34, 38, 36, 43, TILE.STONE);
  reserve(33, 37, 37, 44);
  placeL('bridge_stone_v', 35, 43, false, true);

  // Rừng Hoa Anh Đào rực rỡ, lửa trại quây quần & đèn đá cổ tích trên Đảo Ngọc
  placeL('sakura', 30, 30, true);
  placeL('sakura', 31, 35, true);
  placeL('sakura', 40, 30, true);
  placeL('tree', 39, 35, true);
  placeL('campfire_spot', 35, 32, true);
  placeL('bench', 33, 33, true);
  placeL('bench', 37, 33, true);
  placeL('shrine_lantern', 33, 29, true);
  placeL('shrine_lantern', 37, 29, true);
  placeL('shrine_lantern', 33, 36, true);
  placeL('shrine_lantern', 37, 36, true);
  placeL('net_rack', 38, 24, true);
  placeL('dock_post', 44, 31, false, false);

  // Mỏm đá rêu cổ tích ngoài khơi Vực Sâu Sapphire (tránh tuyến tàu!)
  placeL('rock_lake', 26, 30, true, true);
  placeL('rock_lake', 44, 36, true, true);
  placeL('rock_lake', 30, 40, true, true);

  // ---------------- 7. VÙNG 5: VỊNH SAN HÔ & HẢI ĐĂNG (ĐÔNG NAM) ----------------
  // Đường dạo cát kem ven biển Đông vòng qua Mũi Hải Đăng lên Dốc Tuyết Đông Bắc
  paintRibbon(
    [
      [65.5, 41.5],
      [66.2, 36.0],
      [66.0, 29.5],
      [66.2, 22.5],
      [66.2, 16.5],
      [66.0, 8.0],
      [65.0, 3.0],
    ],
    1.35,
    (_x, y) => (y < 26 ? TILE.SNOW : TILE.SAND),
  );
  // Lối cát rộng dẫn từ đường ven biển ra mũi ngắm Hải Đăng & Cầu San Hô (y: 37..40, x: 58..66)
  paintRibbon(
    [
      [65.8, 39.0],
      [61.5, 38.5],
      [58.5, 38.5],
    ],
    1.45,
    () => TILE.SAND,
  );

  // Cầu gỗ Vịnh San Hô vươn từ mũi cát ra giữa rạn san hô (x: 53..59, y: 38..39 + sàn ngắm x: 52..55, y: 37..40)
  fill(53, 38, 59, 39, TILE.DOCK);
  fill(52, 37, 55, 40, TILE.DOCK);
  reserve(51, 36, 60, 41);

  // Studio Hải Đăng Vịnh San Hô sừng sững trên Mũi Cát (x: 62, y: 35 — thông thoáng lối đi xung quanh!)
  const lighthouse = { x: 62.5, y: 35 };
  placeL('lighthouse', 62, 35, true, true);
  solid[34][62] = true;
  solid[35][63] = true;
  reserve(60, 33, 64, 36);
  glows.push({ x: 62.5 * T, y: 31.8 * T, color: 0xfef08a, radius: 68 });

  // Lửa trại bãi biển, ghế gỗ, vỏ sò, sao biển & rạn san hô ngũ sắc dưới nước ngọc
  placeL('campfire_spot', 57, 45, true);
  placeL('bench', 55, 45, true);
  placeL('barrel', 61, 40, true);
  placeL('crate', 59, 37, true);
  placeL('dock_post', 51, 37, false, false);
  for (const [x, y, tex] of [
    [60, 42, 'shell'], [62, 43, 'starfish'], [54, 45, 'shell'], [50, 45, 'starfish'],
    [63, 39, 'shell'], [60, 34, 'starfish'], [61, 32, 'shell'], [64, 42, 'starfish'],
  ] as [number, number, string][]) {
    if (!isWaterTile(ground[y]?.[x]) && !solid[y]?.[x]) placeL(tex, x, y, false, false);
  }
  for (const [x, y] of [
    [48, 30], [50, 31], [54, 30], [56, 32], [55, 35], [49, 35],
    [48, 40], [50, 41], [54, 42], [57, 41], [56, 36], [51, 33],
  ]) {
    if (isWaterTile(ground[y]?.[x])) placeL('coral_reef', x, y, false, false);
  }

  // ---------------- 8. VÙNG 6: VỊNH THÁC BĂNG BẮC CỰC (ĐÔNG BẮC) ----------------
  // Đèo Tuyết phía Bắc vòng ngoạn mục phía trên đỉnh Thác Băng nối Vịnh Làng sang Bờ Đông!
  paintRibbon(
    [
      [51.5, 9.5],
      [52.5, 6.2],
      [54.5, 3.0],
      [60.5, 2.5],
      [65.0, 3.0],
    ],
    1.25,
    (_x, y) => (y <= 6 ? TILE.SNOW : TILE.STONE2),
  );

  // Cầu gỗ Bến Băng vươn từ bờ tuyết Đông ra đối diện Thác Băng (x: 59..65, y: 16..18 + bục x: 58..61, y: 15..18)
  fill(59, 16, 65, 18, TILE.DOCK);
  fill(58, 15, 61, 18, TILE.DOCK);
  reserve(57, 14, 66, 19);

  // Cầu gỗ ngắm thác băng nối liền trực tiếp từ mỏm đá Đông Làng vươn xuống Vịnh Băng!
  paintRibbon(
    [
      [51.5, 9.5],
      [52.0, 11.2],
    ],
    1.3,
    () => TILE.STONE2,
  );
  fill(51, 10, 53, 13, TILE.DOCK);
  reserve(50, 9, 54, 14);

  // Thác Băng Cực Phong (x: 61, y: 9.0 — vách đá tuyết phía sau y: 4..7, chân thác đổ thẳng xuống hồ băng y: 9!)
  const waterfall = { x: 61, y: 9.0 };
  for (let y = 4; y <= 7; y++) {
    for (let x = 58; x <= 63; x++) {
      ground[y][x] = y <= 6 ? TILE.ROCK : TILE.ICE;
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  // Đảm bảo hồ chân thác (x: 58..63, y: 8..10) luôn là nước băng trong vắt cho thuyền tiến sát ngắm thác!
  for (let y = 8; y <= 10; y++) {
    for (let x = 58; x <= 63; x++) {
      ground[y][x] = TILE.WATER_GLACIER;
      solid[y][x] = true;
      boatSolid[y][x] = false;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: waterfall.x * T, y: waterfall.y * T, color: 0x7dd3fc, radius: 58 });

  // Tinh thể băng pha lê phát sáng, đá tuyết & vật dụng Bến Băng
  for (const [x, y] of [[56, 7], [64, 10], [65, 20], [54, 8], [67, 13]]) {
    if (!isWaterTile(ground[y]?.[x])) placeL('ice_crystal', x, y, true);
  }
  for (const [x, y] of [[55, 6], [64, 7], [65, 23]]) {
    if (!isWaterTile(ground[y]?.[x])) placeL('rock_snow', x, y, true);
  }
  placeL('net_rack', 59, 15, true);
  placeL('crate', 64, 15, true);
  placeL('dock_post', 57, 16, false, false);

  // ---------------- 9. CÔNG TRÌNH STUDIO & ĐÈN LỒNG ----------------
  applyStructuresAndNpcPads(STRUCTURES, NPCS, w, h, ground, solid, boatSolid, props, reserve);

  // Đèn lồng bản đồ Hồ Thanh Bình: dùng hộp va chạm pixel 8×8 thống nhất (PROP_FOOTPRINTS) để không bít hẹp cầu gỗ/lối đi
  for (const [lx, ly] of LAMPS) {
    if (ok(lx, ly) && !reserved[ly][lx] && !isWaterTile(ground[ly][lx])) {
      props.push({ tex: 'lamp', x: lx * T + 8, y: ly * T + 16 });
      reserved[ly][lx] = true;
    }
  }

  // ---------------- 10. RỪNG CÂY TỰ NHIÊN THEO CỤM HỮU CƠ (KHÔNG HÀNG RÀO THẲNG TẮP!) ----------------
  // Viền rìa ngoài cùng của bản đồ giữ khóa va chạm mềm (không xếp hàng cây thẳng như tường gạch!)
  for (let x = 0; x < w; x++) {
    solid[0][x] = true;
    solid[h - 1][x] = true;
    reserved[0][x] = true;
    reserved[h - 1][x] = true;
  }
  for (let y = 0; y < h; y++) {
    solid[y][0] = true;
    solid[y][w - 1] = true;
    reserved[y][0] = true;
    reserved[y][w - 1] = true;
  }

  // A. Rừng anh đào & sồi xanh ôm mềm phía sau Vịnh Làng Thanh Bình (mở hoàn toàn tầm nhìn ra hồ!)
  placeTreeCluster(16, 3.0, 4.0, 6, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'tree'));
  placeTreeCluster(25, 2.5, 3.8, 6, (_x, _y, i) => (i % 3 === 0 ? 'sakura' : 'tree'));
  placeTreeCluster(34, 2.4, 3.8, 6, (_x, _y, i) => (i % 2 === 0 ? 'tree' : 'sakura'));
  placeTreeCluster(43, 2.5, 3.8, 6, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'tree'));
  placeTreeCluster(50, 3.8, 3.2, 5, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'pine'));

  // B. Cụm hoa anh đào & sồi thơ mộng quanh Vùng 2 (Đầm Sen Cổ Thụ — Tây Bắc)
  placeTreeCluster(8, 5, 4.8, 9, (_x, _y, i) => (i % 3 === 0 ? 'tree' : 'sakura'));
  placeTreeCluster(3, 9, 3.2, 5, () => 'sakura');
  placeTreeCluster(2.2, 16, 2.8, 4, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'willow'));
  placeTreeCluster(2.2, 25, 2.8, 4, (_x, _y, i) => (i % 2 === 0 ? 'willow' : 'sakura'));

  // C. Cụm liễu rủ dạ quang quanh Vùng 4 (Đầm Sương Đom Đóm — Tây Nam)
  placeTreeCluster(2.4, 34, 3.0, 5, () => 'willow');
  placeTreeCluster(2.6, 43, 3.5, 5, () => 'willow');
  placeTreeCluster(10, 49.0, 3.5, 5, () => 'willow');
  placeTreeCluster(19, 49.0, 3.6, 5, (_x, _y, i) => (i % 2 === 0 ? 'willow' : 'tree'));

  // D. Cụm sồi xanh & anh đào dọc thảo nguyên Bờ Nam (Vùng 3)
  placeTreeCluster(28, 49.0, 3.6, 5, (_x, _y, i) => (i % 3 === 0 ? 'sakura' : 'tree'));
  placeTreeCluster(41, 49.0, 3.6, 5, (_x, _y, i) => (i % 2 === 0 ? 'tree' : 'pine'));

  // E. Rặng dừa nhiệt đới mọc cụm tự nhiên trên đồi cát Vùng 5 (Vịnh San Hô & Hải Đăng)
  placeTreeCluster(50, 49.0, 3.4, 4, () => 'palm');
  placeTreeCluster(60, 48.4, 3.8, 5, () => 'palm');
  placeTreeCluster(68.5, 43.0, 3.4, 5, () => 'palm');
  placeTreeCluster(68.8, 34.5, 3.4, 5, () => 'palm');
  placeTreeCluster(68.5, 28.0, 3.0, 4, () => 'palm');
  placeTreeCluster(63.5, 31.5, 2.2, 2, () => 'palm');

  // F. Rừng thông tuyết & thông xanh cụm tự nhiên quanh Vùng 6 (Vịnh Thác Băng Bắc Cực)
  placeTreeCluster(56, 5.2, 2.8, 4, () => 'snow_pine');
  placeTreeCluster(68.5, 6.0, 3.4, 5, () => 'snow_pine');
  placeTreeCluster(68.8, 14.0, 3.4, 5, (_x, _y, i) => (i % 3 === 0 ? 'pine' : 'snow_pine'));
  placeTreeCluster(68.8, 22.0, 3.4, 5, (_x, _y, i) => (i % 2 === 0 ? 'snow_pine' : 'pine'));

  // Điểm xuyết tự nhiên bụi hoa, nấm phát sáng, vỏ sò & bụi cỏ trên các khoảng đất trống còn lại
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) continue;
      const r = rnd();
      if (x >= 51 && y < 26) {
        if (r < 0.03) placeTree('snow_pine', x, y, 2.8);
        else if (r < 0.055) placeL('rock_snow', x, y, true);
      } else if (x >= 47 && y >= 26) {
        if (r < 0.025) placeTree('palm', x, y, 3.0);
        else if (r < 0.07) placeL(r < 0.048 ? 'shell' : 'starfish', x, y, false, false);
      } else if (x <= 22 && y >= 32) {
        if (r < 0.025) placeTree('willow', x, y, 2.8);
        else if (r < 0.07) placeL('glow_shroom', x, y, false, false);
      } else if (x <= 21 && y < 32) {
        if (r < 0.03) placeTree('sakura', x, y, 2.8);
        else if (r < 0.09) placeL('flower_patch', x, y, false, false);
      } else {
        if (r < 0.024) placeTree(r < 0.012 ? 'tree' : 'sakura', x, y, 2.8);
        else if (r < 0.05) placeL('bush', x, y, true);
        else if (r < 0.1) placeL(r < 0.075 ? 'flower_patch' : 'tuft', x, y, false, false);
      }
    }
  }

  // Bảo đảm tuyệt đối điểm spawn, cửa công trình, NPC, biển chỉ dẫn & điểm Waypoint luôn thông thoáng 100%
  const lakeWaypoints = WAYPOINTS.filter((wp) => wp.map === 'lake');
  const clearPoints: [number, number][] = [
    LAKE_INFO.spawn,
    ...STRUCTURES.map((s) => s.door),
    ...lakeWaypoints.map((wp): [number, number] => [wp.x, wp.y]),
    ...NPCS.map((n): [number, number] => [n.x, n.y]),
  ];
  for (const [cx, cy] of clearPoints) {
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) {
      solid[ty][tx] = false;
    }
  }

  // Thu thập danh sách ô nước sạch cuối cùng (đã loại bỏ đảo, cầu gỗ & cầu đá)
  const water: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isWaterTile(ground[y][x])) {
        solid[y][x] = true;
        water.push([x, y]);
      }
    }
  }

  return {
    info: LAKE_INFO,
    ground,
    solid,
    boatSolid,
    props,
    water,
    glows,
    structures: STRUCTURES,
    npcs: NPCS,
    lakeLife: LAKE_LIFE,
    lamps: LAMPS,
    waypoints: lakeWaypoints,
    signs: SIGNS,
    districts: DISTRICTS.filter((d) => d.m === 'lake').map(({ m: _m, ...rest }) => rest),
    lighthouse,
    hasLighthouse: true,
    waterfall,
    hasWaterfall: true,
    ferry: {
      x: 38.5,
      y: 12.2,
      toMap: 'coral_island',
      toSpawn: [12, 25],
      label: '⛵ Khởi hành tới Quần Đảo San Hô',
    },
  };
}

// ============================================================
// MAP #2: QUẦN ĐẢO SAN HÔ HOÀNG HÔN (`coral_island` — 72×52)
// Quần đảo Vòng San Hô Nhiệt Đới đích thực — BÁN ĐẢO LÀNG TIKI BỜ TÂY!
// - Bán Đảo Làng Tiki Bờ Tây (x: 4..16, y: 14..36, spawn [12, 25]) với 3 công trình
//   xếp dọc phố biển nhìn ra Đầm Phá Bình Minh phía Đông + Đại Cầu Gỗ Tiki (Vùng 7)
// - Đảo Cướp Biển & Xác Tàu Hải Tặc Cổ ở Bắc Trung Tâm (Vùng 8: x: 27..45, y: 8..18)
// - Đảo San Hô Đền Ngọc Trai Viễn Đông (Vùng 9: x: 52..65, y: 17..33) nối cầu cọc giữa đầm
// - Vành Đai Núi Lửa Obsidian Trăng Khuyết Phía Nam (Vùng 10: x: 27..51, y: 38..46)
// ============================================================

const CORAL_STRUCTURES: Structure[] = [
  {
    id: 'tikishop',
    m: 'coral_island',
    tex: 'b_tikishop',
    tx: 8.5,
    ty: 17.5,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🌺 Tiệm Mồi Tiki Ông Năm',
    panel: 'fishing',
    door: [10.5, 21.5],
    windows: [
      { x: 9.1, y: 19.5, w: 0.55, h: 0.44 },
      { x: 11.35, y: 19.5, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'questboard',
    m: 'coral_island',
    tex: 'b_quest',
    tx: 8.5,
    ty: 23.6,
    tw: 2,
    th: 2.0,
    solidRows: 1,
    label: '📋 Bảng Nhiệm Vụ Đảo San Hô',
    panel: 'quests',
    door: [9.5, 26.4],
  },
  {
    id: 'resortvilla',
    m: 'coral_island',
    tex: 'b_resort_villa',
    tx: 8.5,
    ty: 28.5,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🌴 Biệt Thự Thời Trang Cô Linh',
    panel: 'wardrobe',
    door: [10.5, 32.5],
    windows: [
      { x: 9.1, y: 30.5, w: 0.55, h: 0.44 },
      { x: 11.35, y: 30.5, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'coral_fishmarket',
    m: 'coral_island',
    tex: 'b_market',
    tx: 32.5,
    ty: 9.2,
    tw: 3.6,
    th: 2.8,
    solidRows: 2,
    label: '🐟 Chợ Cá Đảo Cướp Biển · Thu Mua Cá',
    panel: 'fishmarket',
    door: [34.3, 12.6],
  },
  {
    id: 'pearlrank',
    m: 'coral_island',
    tex: 'b_pearlshrine',
    tx: 55.5,
    ty: 20.0,
    tw: 4,
    th: 3.0,
    solidRows: 2,
    label: '🏆 Đền Ngọc Vinh Danh San Hô',
    panel: 'fishrank',
    door: [57.5, 23.6],
  },
];

const CORAL_NPCS: NpcSpot[] = [
  { id: 'fisher', x: 12.8, y: 21.5 },
  { id: 'questkeeper', x: 11.0, y: 26.4 },
  { id: 'boatman', x: 14.5, y: 23.2 },
  { id: 'stylist', x: 12.8, y: 32.5 },
  { id: 'fishmonger', x: 36.5, y: 12.6 },
  { id: 'rankmaster', x: 55.0, y: 23.6 },
];

/** 8 thuyền neo dọc 4 đảo san hô + 4 tuyến thuyền buồm, chiến thuyền hải tặc & đàn vịt biển */
const CORAL_LIFE: LakeLife = {
  moored: [
    { x: 20.5, y: 21.5 }, // Sát mặt Bắc Đại Cầu Gỗ Tiki (Vùng 7)
    { x: 20.5, y: 29.5, flip: true }, // Sát mặt Nam Đại Cầu Gỗ Tiki (Vùng 7)
    { x: 17.5, y: 17.5 }, // Sát Bến Phà Bắc Bán Đảo Tây (Vùng 7)
    { x: 31.5, y: 19.2 }, // Sát Cầu Nam Đảo Cướp Biển (Vùng 8)
    { x: 38.2, y: 17.5, flip: true }, // Sát Cầu Nam Đảo Cướp Biển hướng ra Xác Tàu Hải Tặc (Vùng 8)
    { x: 51.2, y: 21.5 }, // Sát Bờ Tây Bắc Đảo Đền Ngọc Trai (Vùng 9)
    { x: 51.2, y: 29.5, flip: true }, // Sát Bờ Tây Nam Đảo Đền Ngọc Trai (Vùng 9)
    { x: 35.5, y: 38.2 }, // Sát Vịnh Hố Sâu Núi Lửa Biển (Vùng 10)
  ],
  routes: [
    // Thuyền chèo ngắm san hô trong Đầm Phá Bình Minh giữa Cầu Tiki & Đảo Cướp Biển (Vùng 7 & 8)
    {
      tex: 'boat_row',
      pts: [
        [25.5, 20.5],
        [32.0, 21.6],
        [43.5, 21.6],
        [47.0, 18.5],
        [43.5, 19.8],
        [32.0, 20.0],
      ],
      loop: true,
      ms: 36000,
    },
    // Thuyền buồm nhiệt đới lướt vòng quanh Đảo Ngọc Trai Viễn Đông & đại dương mở (Vùng 8, 9, 10)
    {
      tex: 'boat_sail',
      pts: [
        [49.0, 11.0],
        [67.0, 11.0],
        [68.0, 25.0],
        [67.0, 42.0],
        [55.0, 44.0],
        [50.0, 36.0],
        [62.0, 36.0],
        [66.5, 34.0],
        [66.5, 15.0],
      ],
      loop: true,
      ms: 52000,
    },
    // Chiến thuyền hải tặc tuần tra Vực Núi Lửa Biển & biển Nam vòng qua sừng Đông Obsidian (Vùng 7 & 10)
    {
      tex: 'ship_galleon',
      pts: [
        [27.0, 31.5],
        [39.0, 32.2],
        [51.0, 34.8],
        [55.0, 42.5],
        [50.0, 48.5],
        [32.0, 48.5],
        [22.0, 48.8],
        [14.5, 46.5],
      ],
      loop: false,
      ms: 54000,
    },
    // Đàn chim vịt biển dạo chơi dịu êm trong đầm pha lê sát Cầu Gỗ Tiki (Vùng 7)
    {
      tex: 'duck',
      trail: 'duckling',
      n: 3,
      pts: [
        [20.0, 20.5],
        [20.5, 17.5],
        [24.8, 18.5],
        [23.5, 21.0],
      ],
      loop: true,
      ms: 30000,
    },
  ],
};

const CORAL_SIGNS: { x: number; y: number; text: string }[] = [
  {
    x: 14.2,
    y: 26.8,
    text: '🪧 [Bán Đảo Tiki Hải Đường] Chào mừng tới Quần Đảo San Hô Hoàng Hôn! Đi thẳng Đông ra Đại Cầu Gỗ Tiki & Đảo Ngọc Trai, rẽ Bắc tới Xác Tàu Hải Tặc, hoặc rẽ Nam tới Hố Sâu Núi Lửa!',
  },
  {
    x: 24.5,
    y: 23.2,
    text: '🪧 [Vùng 7: Bãi Biển Hải Đường] Đầm phá pha lê xanh ngọc trong veo ngay trước phố biển Tiki · Rạn san hô nắng sớm & Cá Đuối Hoàng Kim!',
  },
  {
    x: 34.0,
    y: 15.2,
    text: '🪧 [Vùng 8: Xác Tàu Hải Tặc Cổ] Đảo Cướp Biển bờ Bắc ôm lấy con tàu đắm huyền thoại · Chèo thuyền vòng quanh xác tàu để săn Hải Tặc Bạch Tuộc Đế Vương!',
  },
  {
    x: 55.2,
    y: 23.2,
    text: '🪧 [Vùng 9: Đền Ngọc Trai Huyền Ảo] Thánh địa sò ngọc Viễn Đông phát sáng xà cừ về đêm · Vùng nước dạ quang của Nữ Hoàng Ngọc Trai Biển Đông!',
  },
  {
    x: 37.2,
    y: 41.2,
    text: '🪧 [Vùng 10: Hố Sâu Núi Lửa Biển] Vành đai đá Obsidian trăng khuyết ôm lấy khe nhiệt thủy đỏ rực · Lãnh địa của Cự Long Núi Lửa Đại Dương!',
  },
];

/** Phân vùng sinh thái mặt biển uốn cong hữu cơ cho Quần Đảo San Hô Hoàng Hôn (Bố cục Vòng Đảo) */
function coralWaterBiomeFor(x: number, y: number): number {
  const wave = Math.sin(x * 0.16 + y * 0.14) * 1.5 + Math.cos(x * 0.12 - y * 0.18) * 1.0;
  // Vùng 10: Hố Sâu Núi Lửa Biển (Nam) — đại dương chàm thẳm + túi thủy nhiệt dạ quang trong vịnh miệng núi lửa
  if (y + wave * 0.6 >= 33 && x + wave * 0.5 >= 21 && x + wave * 0.5 <= 56) {
    const ventA = Math.hypot(x - 39.0, y - 36.2);
    const ventB = Math.hypot(x - 43.5, y - 37.8);
    const ventC = Math.hypot(x - 34.8, y - 37.5);
    if (ventA < 3.8 || ventB < 3.0 || ventC < 2.8) return TILE.WATER_MIST;
    return TILE.WATER_DEEP;
  }
  // Vùng 9: Đầm Dạ Quang Đền Ngọc Trai (Viễn Đông)
  if (x + wave * 0.7 >= 47 && y + wave * 0.5 >= 14 && y + wave * 0.5 <= 36) {
    return TILE.WATER_MIST;
  }
  // Vùng 8: Đầm Ngọc Bích Xác Tàu Hải Tặc (Bắc Trung Tâm)
  if (y + wave * 0.6 <= 20 && x + wave * 0.6 >= 20 && x + wave * 0.6 <= 50) {
    return TILE.WATER_LOTUS;
  }
  // Đại dương sâu quanh rìa Nam & ngoài khơi xa
  if (y + wave * 0.5 >= 37 || x >= 66) return TILE.WATER_DEEP;
  // Vùng 7: Đầm Phá Bình Minh Caribe xanh ngọc rực nắng quanh Bán Đảo Tây & Cầu Tiki
  return TILE.WATER_CORAL;
}

/** Dựng bản đồ Map #2: Quần Đảo San Hô Hoàng Hôn (`coral_island` — 72×52) */
function buildCoralIslandMap(): MapData {
  const rnd = mulberry32(20261209);
  const w = MAP_W;
  const h = MAP_H;

  const ground: number[][] = [];
  const solid: boolean[][] = [];
  const boatSolid: boolean[][] = [];
  const reserved: boolean[][] = [];

  for (let y = 0; y < h; y++) {
    ground.push(new Array(w).fill(TILE.WATER_CORAL));
    solid.push(new Array(w).fill(true));
    boatSolid.push(new Array(w).fill(false));
    reserved.push(new Array(w).fill(false));
  }

  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.floor(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.floor(x1)); x++) {
        fn(x, y);
      }
    }
  };
  const reserve = (x0: number, y0: number, x1: number, y1: number) =>
    each(x0, y0, x1, y1, (x, y) => {
      reserved[y][x] = true;
    });
  const setTile = (x: number, y: number, tile: number) => {
    if (!ok(x, y)) return;
    ground[y][x] = tile;
    const isW = isWaterTile(tile);
    solid[y][x] = isW;
    boatSolid[y][x] = !isW;
  };
  const fill = (x0: number, y0: number, x1: number, y1: number, tile: number) =>
    each(x0, y0, x1, y1, (x, y) => setTile(x, y, tile));
  const paintDisc = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tileFn: (x: number, y: number) => number,
    doReserve = false,
  ) => {
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        setTile(x, y, tileFn(x, y));
        if (doReserve) reserved[y][x] = true;
      }
    });
  };
  const paintRibbon = (
    pts: [number, number][],
    radius: number,
    tileFn: (x: number, y: number) => number,
    landOnly = true,
  ) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const cx = x0 + (x1 - x0) * k;
        const cy = y0 + (y1 - y0) * k;
        each(cx - radius - 1, cy - radius - 1, cx + radius + 1, cy + radius + 1, (x, y) => {
          if (Math.hypot(x - cx, y - cy) <= radius) {
            if (landOnly && isWaterTile(ground[y][x])) return;
            setTile(x, y, tileFn(x, y));
            reserved[y][x] = true;
          }
        });
        reserve(cx - radius - 0.6, cy - radius - 0.6, cx + radius + 0.6, cy + radius + 0.6);
      }
    }
  };

  const props: Prop[] = [];
  const glows: MapData['glows'] = [];
  const lamps: [number, number][] = [];
  const treePositions: [number, number][] = [];

  const placeProp = (tex: string, xIn: number, yIn: number, isSolid = true, blockBoat = isSolid) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y)) return;
    props.push({ tex, x: x * T + 8, y: y * T + 16 });
    if (isSolid) solid[y][x] = true;
    if (blockBoat) boatSolid[y][x] = true;
    reserved[y][x] = true;
    const gl = GLOW_COLORS[tex];
    if (gl) glows.push({ x: x * T + 8, y: y * T + 4, color: gl.color, radius: gl.radius });
  };

  const placeLandProp = (tex: string, xIn: number, yIn: number, isSolid = true) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, true);
  };

  const placeTikiTotem = (xIn: number, yIn: number) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp('tiki_totem', x, y, true, true);
    lamps.push([x, y]);
  };

  const placeWaterProp = (tex: string, xIn: number, yIn: number, isSolid = false, blockBoat = false) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || !isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, blockBoat);
  };

  const canPlacePalm = (x: number, y: number, minDist = 2.25): boolean => {
    if (!ok(x, y) || reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) return false;
    if (ground[y][x] === TILE.DOCK || ground[y][x] === TILE.DOCK_EDGE) return false;
    for (const [tx, ty] of treePositions) {
      if (Math.hypot(tx - x, ty - y) < minDist) return false;
    }
    return true;
  };

  const placePalm = (x: number, y: number, minDist = 2.25): boolean => {
    if (!canPlacePalm(x, y, minDist)) return false;
    placeLandProp('palm', x, y, true);
    treePositions.push([x, y]);
    return true;
  };

  const placePalmCluster = (cx: number, cy: number, radius: number, count: number) => {
    let placed = 0;
    for (let tries = 0; tries < count * 16 && placed < count; tries++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.65) * radius;
      const tx = Math.round(cx + Math.cos(ang) * dist);
      const ty = Math.round(cy + Math.sin(ang) * dist);
      if (tx <= 1 || ty <= 1 || tx >= w - 2 || ty >= h - 2) continue;
      if (placePalm(tx, ty, 2.3)) placed++;
    }
  };

  // ---------------- 1. ĐẠI DƯƠNG NHIỆT ĐỚI 4 SINH THÁI TOÀN BẢN ĐỒ ----------------
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setTile(x, y, coralWaterBiomeFor(x, y));
    }
  }

  // ---------------- 2. BÁN ĐẢO LÀNG TIKI BỜ TÂY (x: 4..16, y: 14..36, spawn [12, 25]) ----------------
  for (let y = 14; y <= 36; y++) {
    const ny = (y - 25.0) / 11.4;
    if (Math.abs(ny) > 1.0) continue;
    const taper = Math.pow(Math.max(0, 1 - ny * ny), 0.42);
    const leftX = Math.round(4.0 + (1 - taper) * 3.8 + Math.sin(y * 0.28) * 0.45);
    // Bờ biển Đông uốn trăng khuyết nhẹ ôm Đầm Phá Bình Minh (x ≈ 15..16)
    const eastBulge = Math.exp(-Math.pow((y - 25.0) / 8.5, 2)) * 1.4;
    const rightX = Math.round(14.8 + eastBulge - (1 - taper) * 1.4 + Math.cos(y * 0.31) * 0.35);

    for (let x = Math.max(4, leftX); x <= Math.min(16, rightX); x++) {
      const edgeDist = Math.min(x - leftX, rightX - x, y - 14, 36 - y);
      const r = rnd();
      let tile: number;
      if (edgeDist <= 1 || x >= rightX - 2) {
        tile = r < 0.64 ? TILE.SAND : TILE.SAND2;
      } else {
        tile = r < 0.46 ? TILE.GRASS : r < 0.76 ? TILE.GRASS2 : TILE.FLOWERS;
      }
      setTile(x, y, tile);
    }
  }
  // Mũi cát tròn Bắc & Nam của Bán Đảo Tây đón đầu 2 cầu cọc vòng đảo
  paintDisc(13.0, 15.2, 3.0, 2.0, (x, y) => ((x + y) % 2 === 0 ? TILE.SAND : TILE.SAND2), false);
  paintDisc(13.0, 35.0, 3.0, 2.0, (x, y) => ((x + y) % 2 === 0 ? TILE.SAND : TILE.SAND2), false);

  // Phố Biển Dạo Bộ Bờ Tây chạy dọc từ Bắc (y=15) → Quảng Trường Sao Biển (12.8, 25) → Nam (y=35)
  paintRibbon(
    [
      [13.5, 15.0],
      [12.2, 18.0],
      [11.8, 21.5],
      [12.5, 25.0],
      [11.8, 29.0],
      [12.2, 32.5],
      [13.5, 35.5],
    ],
    1.8,
    () => TILE.PATH,
    true,
  );

  // Quảng Trường Cát Vàng & La Bàn Sao Biển trung tâm Bán Đảo Tây (12.8, 25.0)
  paintDisc(12.8, 25.0, 3.0, 4.2, () => TILE.PLAZA, true);
  for (let y = 19; y <= 33; y++) {
    for (let x = 10; x <= 14; x++) {
      if (!isWaterTile(ground[y][x])) setTile(x, y, TILE.PLAZA);
    }
  }
  // Bến Phà Bắc Bán Đảo Tây (13.5, 15.2) bằng phẳng hướng ra đầm phá mở
  fill(12, 14, 15, 16, TILE.SAND);
  reserve(5, 15, 15, 35);

  // Bồn hoa dâm bụt nhiệt đới giữa các công trình phố biển Tây
  for (const [fx, fy] of [
    [6, 22], [7, 22], [6, 23], [7, 23], [6, 28], [7, 28], [8, 28], [6, 34], [8, 34], [9, 16], [10, 16],
  ]) {
    if (ok(fx, fy) && !isWaterTile(ground[fy][fx])) {
      setTile(fx, fy, (fx + fy) % 2 === 0 ? TILE.FLOWERS : TILE.PETALS);
    }
  }

  // --- VÙNG 7: ĐẠI CẦU GỖ TIKI HƯỚNG ĐÔNG & CẦU CỌC XUYÊN ĐẦM TỚI ĐỀN NGỌC TRAI ---
  // Đại Cầu Gỗ Tiki hướng Đông từ Bán Đảo Tây (x: 15..27, y: 24..26) + Sàn câu kim cương rộng (x: 21..25, y: 22..28)
  fill(15, 24, 27, 26, TILE.DOCK);
  fill(21, 22, 25, 28, TILE.DOCK);
  // Đôi ban công ngắm bình minh phía Bắc & Nam phố biển Tây
  fill(15, 19, 18, 20, TILE.DOCK);
  fill(15, 30, 18, 31, TILE.DOCK);
  reserve(14, 18, 28, 32);

  // Cầu cọc gỗ ngoạn mục bắc thẳng qua Đầm Phá Trung Tâm sang Đảo San Hô Viễn Đông (3 ô rộng!)
  fill(27, 24, 37, 26, TILE.DOCK);
  // Đảo Cát Giữa Đầm (Mid-Lagoon Coral Sandbar Oasis: 39.5, 25.0) để ngư thủ dừng ngắm toàn cảnh vòng đảo!
  paintDisc(
    39.5,
    25.0,
    3.6,
    2.6,
    (x, y) => {
      const d = Math.hypot((x - 39.5) / 2.2, (y - 25.0) / 1.5);
      return d < 0.85 ? ((x + y) % 2 === 0 ? TILE.FLOWERS : TILE.GRASS2) : (x + y) % 2 === 0 ? TILE.SAND : TILE.SAND2;
    },
    false,
  );
  fill(37, 24, 42, 26, TILE.PATH);
  fill(38, 22, 41, 23, TILE.DOCK);
  fill(38, 27, 41, 28, TILE.DOCK);
  placeTikiTotem(37, 23);
  placeTikiTotem(42, 27);
  placeLandProp('bench', 39, 23, true);
  placePalm(41, 23, 1.5);
  reserve(36, 22, 43, 28);

  // Nhánh Đông Cầu Cọc nối từ Đảo Cát Giữa Đầm thẳng sang Đảo Đền Ngọc Trai Viễn Đông (x: 42..53, y: 24..26)
  fill(42, 24, 53, 26, TILE.DOCK);
  reserve(27, 23, 53, 27);

  // Tiểu cảnh nhiệt đới dọc Phố Biển Tây & Đại Cầu Gỗ Tiki
  placeLandProp('picnic_table', 12, 17, true);
  placeLandProp('picnic_table', 12, 34, true);
  placeLandProp('flowerbed', 10, 17, true);
  placeLandProp('flowerbed', 10, 21, true);
  placeLandProp('flowerbed', 10, 29, true);
  placeLandProp('flowerbed', 10, 33, true);
  placeLandProp('bench', 14, 21, true);
  placeLandProp('bench', 14, 29, true);
  placeLandProp('barrel', 15, 19, true);
  placeLandProp('crate', 15, 31, true);
  placeLandProp('net_rack', 21, 22, true);
  placeLandProp('crate', 21, 28, true);

  // Trụ Tiki phát sáng ấm áp dọc Phố Biển Tây & Đại Cầu Tiki (đẩy vào lamps!)
  for (const [tx, ty] of [
    [11, 16], [15, 18], [15, 22], [15, 28], [15, 32], [11, 35],
    [25, 22], [25, 28], [32, 24], [47, 24],
  ]) {
    placeTikiTotem(tx, ty);
  }
  // Cọc buộc thuyền sát mép cầu (dưới nước, không cản đi bộ hay thuyền)
  placeWaterProp('dock_post', 20, 22, false, false);
  placeWaterProp('dock_post', 20, 28, false, false);
  placeWaterProp('dock_post', 16, 17, false, false);

  // ---------------- 3. CẦU GỖ CONG TÂY BẮC & ĐẢO CƯỚP BIỂN BỜ BẮC (VÙNG 8: x: 27..45, y: 8..17) ----------------
  // Cầu gỗ cong 3 ô rộng từ mũi Bắc Bán Đảo Tây (14..16, 14..15) → Cồn Dâm Bụt → Đảo Cướp Biển (27..29, 11..13)
  fill(14, 13, 19, 15, TILE.DOCK);
  paintDisc(
    20.5,
    13.0,
    2.9,
    2.2,
    (x, y) => {
      const d = Math.hypot((x - 20.5) / 1.6, (y - 13.0) / 1.2);
      return d < 0.85 ? ((x + y) % 2 === 0 ? TILE.FLOWERS : TILE.GRASS2) : (x + y) % 2 === 0 ? TILE.SAND : TILE.SAND2;
    },
    false,
  );
  fill(19, 12, 22, 14, TILE.PATH);
  placeTikiTotem(19, 11);
  placePalm(22, 14, 1.5);
  reserve(18, 11, 23, 15);
  fill(22, 11, 29, 13, TILE.DOCK);
  reserve(14, 10, 29, 16);

  // Đảo Cướp Biển Bắc Trung Tâm (x: 27..45, y: 8..17) — chừa eo biển mở Bắc (y: 1..7) & Đông (x: 46..51)!
  for (let y = 8; y <= 17; y++) {
    for (let x = 27; x <= 45; x++) {
      const dx = (x - 35.5) / 9.2;
      const dy = (y - 12.2) / 4.8;
      // Vịnh xác tàu lõm cong Đông Nam ôm lấy Xác Tàu Hải Tặc Cổ tại (41, 15)
      const wreckCove =
        x >= 38 && y >= 12 ? Math.exp(-Math.pow((x - 41.2) / 3.4, 2) - Math.pow((y - 15.2) / 2.6, 2)) * 0.92 : 0;
      const wob = Math.sin(x * 0.34 + y * 0.29) * 0.08;
      if (dx * dx + dy * dy + wreckCove + wob <= 1.02) {
        const inner = Math.hypot((x - 34.0) / 5.4, (y - 12.0) / 2.8);
        const r = rnd();
        const tile =
          inner < 0.72
            ? r < 0.52
              ? TILE.GRASS2
              : r < 0.8
                ? TILE.MOSS
                : TILE.FLOWERS
            : r < 0.64
              ? TILE.SAND
              : TILE.SAND2;
        setTile(x, y, tile);
      }
    }
  }
  // Đầu cầu Tây & bãi cát ngắm xác tàu của Đảo Cướp Biển
  paintDisc(28.5, 12.0, 2.5, 2.0, (x, y) => ((x + y) % 2 === 0 ? TILE.SAND : TILE.SAND2), false);
  paintDisc(35.0, 15.2, 3.6, 1.8, (x, y) => ((x + y) % 2 === 0 ? TILE.SAND : TILE.SAND2), false);

  // Lối đi cát trên Đảo Cướp Biển nối cầu Tây → Trại Lửa (32, 12) → Cầu Nam (35, 16.5) & mũi Đông nhìn Xác Tàu
  paintRibbon(
    [
      [28.5, 12.0],
      [32.5, 12.5],
      [35.0, 15.5],
      [37.8, 12.5],
    ],
    1.3,
    () => TILE.PATH,
    true,
  );

  // Cầu gỗ câu cá hướng Nam của Đảo Cướp Biển (x: 33..37, y: 15..18)
  fill(33, 15, 37, 18, TILE.DOCK);
  reserve(32, 14, 38, 19);

  // Studio Xác Tàu Hải Tặc Cổ (`shipwreck`) tại (41, 15) trong vịnh ngọc bích — biển mở 3 phía cho thuyền lướt vòng!
  for (let y = 13; y <= 18; y++) {
    for (let x = 39; x <= 45; x++) {
      setTile(x, y, TILE.WATER_LOTUS);
    }
  }
  placeProp('shipwreck', 41, 15, true, true);
  for (let y = 14; y <= 15; y++) {
    for (let x = 40; x <= 42; x++) {
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: 41 * T + 8, y: 14.8 * T, color: 0x34d399, radius: 50 });

  // Trại lửa hải tặc (32, 12), hòm kho báu, thùng rượu & trụ Tiki Đảo Cướp Biển
  placeLandProp('campfire_spot', 32, 12, true);
  placeLandProp('bench', 30, 12, true);
  placeLandProp('bench', 34, 11, true);
  placeLandProp('barrel', 37, 11, true);
  placeLandProp('crate', 38, 12, true);
  placeLandProp('barrel', 32, 15, true);
  placeLandProp('net_rack', 37, 18, true);
  placeTikiTotem(29, 10);
  placeTikiTotem(33, 18);
  placeTikiTotem(38, 10);
  placeWaterProp('dock_post', 32, 18, false, false);
  reserve(29, 10, 38, 15);

  // ---------------- 4. ĐẢO SAN HÔ ĐỀN NGỌC TRAI VIỄN ĐÔNG (VÙNG 9: x: 52..65, y: 17..33) ----------------
  for (let y = 17; y <= 33; y++) {
    for (let x = 52; x <= 65; x++) {
      const dx = (x - 58.8) / 6.6;
      const dy = (y - 25.0) / 7.8;
      const wob = Math.sin(x * 0.34 - y * 0.27) * 0.08 + Math.cos(x * 0.22 + y * 0.39) * 0.05;
      if (dx * dx + dy * dy + wob <= 1.02) {
        const inner = Math.hypot((x - 59.0) / 4.2, (y - 25.0) / 5.0);
        const r = rnd();
        const tile =
          inner < 0.78
            ? r < 0.5
              ? TILE.MOSS
              : r < 0.8
                ? TILE.PETALS
                : TILE.FLOWERS
            : r < 0.62
              ? TILE.SAND
              : TILE.SAND2;
        setTile(x, y, tile);
      }
    }
  }
  // Quảng trường Đá Xà Cừ tròn quanh Thánh Địa Đền Ngọc Trai Viễn Đông (60, 25)
  paintDisc(59.5, 25.0, 4.0, 3.6, (x, y) => ((x + y) % 3 === 0 ? TILE.STONE2 : TILE.PLAZA), true);
  paintRibbon(
    [
      [52.5, 25.0],
      [56.5, 25.0],
      [57.0, 20.0],
      [57.0, 17.5],
    ],
    1.3,
    () => TILE.PATH,
    true,
  );
  paintRibbon(
    [
      [56.5, 25.0],
      [57.0, 30.0],
      [57.0, 32.5],
    ],
    1.3,
    () => TILE.PATH,
    true,
  );
  // Sàn câu hướng Bắc & Nam của Đảo Ngọc Trai vươn vào Đầm Dạ Quang
  fill(56, 16, 58, 18, TILE.DOCK);
  fill(56, 32, 58, 34, TILE.DOCK);
  reserve(52, 16, 63, 34);

  // Studio Đền Ngọc Trai Huyền Ảo (`pearl_shrine`) tọa lạc uy nghiêm ở Đông quảng trường (60, 25)
  placeLandProp('pearl_shrine', 60, 25, true);
  for (let y = 24; y <= 25; y++) {
    for (let x = 59; x <= 61; x++) {
      if (ok(x, y)) {
        solid[y][x] = true;
        boatSolid[y][x] = true;
        reserved[y][x] = true;
      }
    }
  }
  glows.push({ x: 60 * T + 8, y: 24.5 * T, color: 0xe879f9, radius: 68 });
  glows.push({ x: 60 * T + 8, y: 25.4 * T, color: 0x22d3ee, radius: 52 });

  // Tiểu cảnh huyền ảo quanh Đền Ngọc Trai
  placeLandProp('shrine_lantern', 58, 22, true);
  placeLandProp('shrine_lantern', 62, 22, true);
  placeLandProp('shrine_lantern', 58, 28, true);
  placeLandProp('shrine_lantern', 62, 28, true);
  placeTikiTotem(54, 23);
  placeTikiTotem(54, 27);
  placeTikiTotem(58, 16);
  placeTikiTotem(58, 34);
  placeLandProp('bench', 57, 28, true);
  placeLandProp('bench', 57, 22, true);
  placeLandProp('flowerbed', 62, 25, true);
  placeLandProp('net_rack', 56, 34, true);
  placeWaterProp('dock_post', 52, 22, false, false);
  placeWaterProp('dock_post', 52, 28, false, false);

  // ---------------- 5. CẦU GỖ CHÉO NAM & VÀNH ĐAI NÚI LỬA OBSIDIAN (VÙNG 10: x: 27..51, y: 38..46) ----------------
  // Cầu gỗ chéo 3 ô rộng từ mũi Nam Bán Đảo Tây (14..16, 35..36) → Đảo Đá Nhỏ → Sừng Tây Obsidian (27..29, 39..41)
  fill(14, 35, 20, 37, TILE.DOCK);
  paintDisc(
    21.5,
    38.5,
    2.9,
    2.2,
    (x, y) => ((x + y) % 2 === 0 ? TILE.ROCK : TILE.SAND2),
    false,
  );
  fill(20, 37, 23, 39, TILE.STONE2);
  placeTikiTotem(20, 39);
  reserve(19, 36, 24, 41);
  fill(23, 39, 29, 41, TILE.DOCK);
  reserve(14, 34, 29, 42);

  // Vành Đai Đá Núi Lửa Obsidian Trăng Khuyết phía Nam (x: 27..51, y: 38..46) — mở vịnh miệng núi lửa về phía Bắc!
  for (let y = 38; y <= 46; y++) {
    for (let x = 27; x <= 51; x++) {
      const dx = (x - 39.0) / 12.2;
      const dy = (y - 42.4) / 4.4;
      // Vịnh Hố Sâu Nhiệt Thủy lõm sâu vào trung tâm bờ Bắc (x: 34..44, y: 37..40)
      const calderaBay =
        y < 41.5 ? Math.exp(-Math.pow((x - 39.0) / 4.6, 2)) * (41.5 - y) * 0.42 : 0;
      const wob = Math.sin(x * 0.34 + y * 0.31) * 0.08;
      if (dx * dx + dy * dy + calderaBay + wob <= 1.04) {
        const rim = Math.hypot((x - 39.0) / 8.2, (y - 43.2) / 3.0);
        const r = rnd();
        const tile =
          rim < 0.72
            ? r < 0.56
              ? TILE.ROCK
              : TILE.STONE2
            : r < 0.54
              ? TILE.STONE2
              : TILE.SAND2;
        setTile(x, y, tile);
      }
    }
  }
  // Đôi mũi đá Obsidian vươn về Bắc ôm trọn Hố Sâu Núi Lửa Biển
  paintDisc(30.5, 40.2, 3.2, 2.2, (x, y) => ((x + y) % 2 === 0 ? TILE.ROCK : TILE.STONE2), false);
  paintDisc(47.2, 40.5, 3.2, 2.2, (x, y) => ((x + y) % 2 === 0 ? TILE.ROCK : TILE.STONE2), false);

  // Lối đá núi lửa chạy dọc vành đai trăng khuyết từ cầu Tây → Cầu Câu Vực Thẳm (39, 41) → Trại Lửa (44, 43) → Mũi Đông
  paintRibbon(
    [
      [28.5, 40.5],
      [33.0, 42.8],
      [39.0, 42.8],
      [44.5, 43.2],
      [48.0, 41.2],
    ],
    1.35,
    () => TILE.STONE2,
    true,
  );
  paintDisc(44.5, 43.2, 2.6, 1.9, () => TILE.PLAZA, true);

  // Cầu Câu Hố Sâu Núi Lửa vươn về Bắc thẳng trên khe nhiệt thủy đỏ rực (x: 38..40, y: 38..42 + sàn T x: 37..41, y: 38..39)
  fill(38, 38, 40, 42, TILE.DOCK);
  fill(37, 38, 41, 39, TILE.DOCK);
  reserve(36, 37, 42, 43);

  // Hào quang thủy nhiệt đỏ san hô-cam ấm từ Hố Sâu & vành đai Obsidian
  glows.push({ x: 39.0 * T, y: 36.2 * T, color: 0xfb7185, radius: 66 });
  glows.push({ x: 44.5 * T, y: 43.2 * T, color: 0xf97316, radius: 56 });
  glows.push({ x: 34.5 * T, y: 37.5 * T, color: 0xfb7185, radius: 50 });

  // Tiểu cảnh Núi Lửa Biển
  placeLandProp('campfire_spot', 44, 43, true);
  placeLandProp('bench', 42, 44, true);
  placeLandProp('bench', 46, 43, true);
  placeLandProp('barrel', 35, 42, true);
  placeLandProp('crate', 42, 41, true);
  placeLandProp('net_rack', 41, 38, true);
  placeTikiTotem(37, 38);
  placeTikiTotem(31, 41);
  placeTikiTotem(47, 40);
  placeTikiTotem(39, 45);
  placeWaterProp('dock_post', 36, 38, false, false);
  reserve(41, 41, 47, 45);

  // ---------------- 6. RẠN SAN HÔ NGŨ SẮC, ĐÁ NGẦM & VỎ SÒ SAO BIỂN ----------------
  for (const [x, y] of [
    // Vùng 7 — Đầm Phá Bình Minh quanh Cầu Tiki
    [18, 22], [19, 27], [23, 20], [26, 21], [27, 28], [22, 30], [31, 22], [33, 28],
    [17, 16], [19, 32], [29, 20], [35, 21],
    // Vùng 8 — Quanh Xác Tàu & Đảo Cướp Biển
    [39, 17], [43, 17], [44, 14], [43, 12], [37, 19], [28, 16], [24, 15], [34, 6],
    // Vùng 9 — Đầm Dạ Quang Ngọc Trai Viễn Đông
    [50, 20], [49, 28], [53, 16], [53, 34], [64, 18], [64, 32], [46, 22], [46, 28],
    // Vùng 10 — Hố Sâu Núi Lửa Biển
    [35, 36], [42, 36], [38, 35], [44, 37], [32, 37], [48, 37], [38, 48], [45, 47],
  ]) {
    if (isWaterTile(ground[y]?.[x]) && !boatSolid[y]?.[x]) {
      placeWaterProp('coral_reef', x, y, false, false);
    }
  }

  // Vài mỏm đá biển ngoài khơi (tránh hoàn toàn các tuyến thuyền & cửa eo!)
  for (const [x, y] of [
    [6, 9], [16, 6], [52, 7], [63, 12], [63, 39], [22, 46], [9, 42],
  ]) {
    if (isWaterTile(ground[y]?.[x]) && !boatSolid[y]?.[x]) {
      placeWaterProp('rock_lake', x, y, true, true);
    }
  }

  // Vỏ sò & sao biển trên bãi cát các đảo
  for (const [x, y, tex] of [
    [14, 17, 'shell'], [14, 22, 'starfish'], [14, 28, 'shell'], [14, 33, 'starfish'],
    [30, 14, 'shell'], [37, 13, 'starfish'], [33, 9, 'shell'],
    [54, 20, 'shell'], [62, 21, 'starfish'], [62, 29, 'shell'], [54, 30, 'starfish'],
    [33, 44, 'shell'], [46, 44, 'starfish'],
  ] as [number, number, string][]) {
    if (ok(x, y) && !isWaterTile(ground[y][x]) && !solid[y][x] && ground[y][x] !== TILE.DOCK) {
      placeLandProp(tex, x, y, false);
    }
  }

  // ---------------- 7. CÔNG TRÌNH STUDIO ----------------
  applyStructuresAndNpcPads(CORAL_STRUCTURES, CORAL_NPCS, w, h, ground, solid, boatSolid, props, reserve);

  // ---------------- 8. RẶNG DỪA NHIỆT ĐỚI & TIỂU CẢNH TỰ NHIÊN TRÊN 4 ĐẢO ----------------
  for (let x = 0; x < w; x++) {
    solid[0][x] = true;
    solid[h - 1][x] = true;
    boatSolid[0][x] = true;
    boatSolid[h - 1][x] = true;
    reserved[0][x] = true;
    reserved[h - 1][x] = true;
  }
  for (let y = 0; y < h; y++) {
    solid[y][0] = true;
    solid[y][w - 1] = true;
    boatSolid[y][0] = true;
    boatSolid[y][w - 1] = true;
    reserved[y][0] = true;
    reserved[y][w - 1] = true;
  }

  // Rặng dừa ôm lưng Tây Bán Đảo Làng Tiki
  placePalmCluster(5.2, 18.0, 2.2, 3);
  placePalmCluster(4.8, 25.0, 2.2, 3);
  placePalmCluster(5.2, 32.0, 2.2, 3);
  placePalmCluster(9.0, 15.5, 2.0, 2);
  placePalmCluster(9.0, 34.5, 2.0, 2);

  // Rặng dừa trên Đảo Cướp Biển Bờ Bắc (Vùng 8)
  placePalmCluster(30.5, 9.5, 2.4, 3);
  placePalmCluster(36.5, 9.5, 2.4, 3);
  placePalmCluster(41.5, 10.5, 2.0, 2);

  // Rặng dừa quanh Đảo Đền Ngọc Trai Viễn Đông (Vùng 9)
  placePalmCluster(59.5, 19.2, 2.4, 3);
  placePalmCluster(63.2, 25.0, 2.4, 3);
  placePalmCluster(60.0, 31.0, 2.4, 3);

  // Rặng dừa dẻo dai trên Vành Đai Đá Obsidian Phía Nam (Vùng 10)
  placePalmCluster(29.5, 42.5, 2.2, 2);
  placePalmCluster(48.5, 42.5, 2.2, 2);
  placePalmCluster(38.0, 45.2, 2.2, 2);

  // Điểm xuyết tự nhiên hoa dâm bụt, vỏ sò, bụi cỏ & đá núi lửa trên ô đất trống
  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      if (reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) continue;
      const t = ground[y][x];
      if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) continue;
      const r = rnd();
      if (y >= 37 && x >= 24 && x <= 53) {
        if (r < 0.06 && t === TILE.ROCK) placeLandProp('rock', x, y, true);
        else if (r < 0.11 && (t === TILE.SAND2 || t === TILE.STONE2)) placeLandProp(r < 0.085 ? 'shell' : 'starfish', x, y, false);
      } else if (t === TILE.SAND || t === TILE.SAND2) {
        if (r < 0.065) placeLandProp(r < 0.04 ? 'shell' : 'starfish', x, y, false);
      } else {
        if (r < 0.035) placePalm(x, y, 2.8);
        else if (r < 0.12) placeLandProp(r < 0.08 ? 'flower_patch' : 'tuft', x, y, false);
      }
    }
  }

  // Bảo đảm tuyệt đối spawn, cửa công trình, NPC, bến phà & Waypoints thông thoáng 100%
  const coralWaypoints = WAYPOINTS.filter((wp) => wp.map === 'coral_island');
  const coralFerry: FerrySpot = {
    x: 16.3,
    y: 16.3,
    toMap: 'lake',
    toSpawn: [35, 11],
    label: '⛵ Quay về Vịnh Thanh Bình',
  };
  const clearPoints: [number, number][] = [
    CORAL_INFO.spawn,
    [coralFerry.x, coralFerry.y],
    ...CORAL_STRUCTURES.map((s) => s.door),
    ...coralWaypoints.map((wp): [number, number] => [wp.x, wp.y]),
    ...CORAL_NPCS.map((n): [number, number] => [n.x, n.y]),
  ];
  for (const [cx, cy] of clearPoints) {
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) {
      solid[ty][tx] = false;
    }
  }

  const water: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isWaterTile(ground[y][x])) {
        solid[y][x] = true;
        water.push([x, y]);
      }
    }
  }

  return {
    info: CORAL_INFO,
    ground,
    solid,
    boatSolid,
    props,
    water,
    glows,
    structures: CORAL_STRUCTURES,
    npcs: CORAL_NPCS,
    lakeLife: CORAL_LIFE,
    lamps,
    waypoints: coralWaypoints,
    signs: CORAL_SIGNS,
    districts: DISTRICTS.filter((d) => d.m === 'coral_island').map(({ m: _m, ...rest }) => rest),
    lighthouse: { x: -99, y: -99 },
    hasLighthouse: false,
    waterfall: { x: -99, y: -99 },
    hasWaterfall: false,
    ferry: coralFerry,
  };
}

// ============================================================
// MAP #3: CỔ TRẤN HOA ĐĂNG VEN SÔNG (`lantern_town` — 72×52)
// ĐẠI KÊNH ĐÀO CHỮ S & PHỐ CỔ SONG NGẠN (Kiểu Hội An × Phượng Hoàng Cổ Trấn!):
// - Dòng Sông Hoa Đăng chữ S cắt ngang giữa bản đồ (y ≈ 17..34 từ x=1..70)
// - Đôi bờ phố cổ lát đá rực đèn lồng: Bờ Bắc (Chùa Cổ & Rừng Trúc) & Bờ Nam (Chợ Đêm & Spawn [24, 39])
// - Hai cây Cầu Gỗ Đỏ biểu tượng bắc qua sông (Cầu Tây x: 19..21 & Cầu Đông x: 50..52)
// - Đảo Hoa Sen Cổ Trấn ở tâm sông chữ S (Vùng 13: x: 32..40, y: 22..28) chừa luồng thuyền Bắc rộng 6 ô
// - Vịnh Trúc Sương Mù Tây Bắc (Vùng 12) & Sông Ngân Hà Hoa Đăng Phía Đông (Vùng 14)
// ============================================================

const LANTERN_STRUCTURES: Structure[] = [
  {
    id: 'lanternshop',
    m: 'lantern_town',
    tex: 'b_lantern_shop',
    tx: 14,
    ty: 40.0,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🏮 Tiệm Mồi Phố Hội Ông Năm',
    panel: 'fishing',
    door: [16.0, 44.2],
    windows: [
      { x: 14.6, y: 42.0, w: 0.55, h: 0.44 },
      { x: 16.85, y: 42.0, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'questboard',
    m: 'lantern_town',
    tex: 'b_quest',
    tx: 21.0,
    ty: 40.8,
    tw: 2,
    th: 2.0,
    solidRows: 1,
    label: '📋 Bảng Nhiệm Vụ Phố Hoa Đăng',
    panel: 'quests',
    door: [22.0, 43.6],
  },
  {
    id: 'silkboutique',
    m: 'lantern_town',
    tex: 'b_silk_boutique',
    tx: 29,
    ty: 40.0,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🌸 Tiệm Lụa Cổ Trấn Cô Linh',
    panel: 'wardrobe',
    door: [31.0, 44.2],
    windows: [
      { x: 29.6, y: 42.0, w: 0.55, h: 0.44 },
      { x: 31.85, y: 42.0, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'lantern_fishmarket',
    m: 'lantern_town',
    tex: 'b_market',
    tx: 39.0,
    ty: 40.5,
    tw: 4,
    th: 3.0,
    solidRows: 2,
    label: '🐟 Chợ Cá Phố Cổ · Thu Mua Cá',
    panel: 'fishmarket',
    door: [41.0, 44.2],
  },
  {
    id: 'pagodarank',
    m: 'lantern_town',
    tex: 'b_pagoda_shrine',
    tx: 40,
    ty: 8.5,
    tw: 4,
    th: 3.5,
    solidRows: 2,
    label: '⛩️ Cổ Tự Hoa Đăng Vinh Danh',
    panel: 'fishrank',
    door: [42.0, 12.5],
  },
];

const LANTERN_NPCS: NpcSpot[] = [
  { id: 'fisher', x: 18.5, y: 44.2 },
  { id: 'questkeeper', x: 23.6, y: 43.6 },
  { id: 'boatman', x: 28.0, y: 36.2 },
  { id: 'stylist', x: 33.6, y: 44.2 },
  { id: 'fishmonger', x: 43.6, y: 44.2 },
  { id: 'rankmaster', x: 44.8, y: 12.5 },
];

/** 8 thuyền neo dọc song ngạn & các bến hoa đăng + 4 tuyến thuyền lướt suốt dòng sông chữ S */
const LANTERN_LIFE: LakeLife = {
  moored: [
    { x: 22.8, y: 32.2, flip: true }, // Sát mặt Tây Bến Hoa Đăng Bờ Nam (Vùng 11)
    { x: 30.2, y: 32.2 }, // Sát mặt Đông Bến Hoa Đăng Bờ Nam (Vùng 11)
    { x: 16.5, y: 32.5, flip: true }, // Sát Bờ Tây Nam Phố Cổ (Vùng 11)
    { x: 16.8, y: 14.5 }, // Sát Bến Câu Vịnh Trúc Sương Mù (Vùng 12)
    { x: 30.5, y: 24.5, flip: true }, // Sát Bờ Tây Đảo Hoa Sen Cổ Trấn (Vùng 13)
    { x: 42.2, y: 24.5 }, // Sát Bờ Đông Đảo Hoa Sen Cổ Trấn (Vùng 13)
    { x: 42.0, y: 17.2 }, // Sát Bờ Cổ Tự Chùa Son Bờ Bắc (Vùng 13)
    { x: 56.5, y: 29.2 }, // Sát Bến Ngân Hà Hoa Đăng Phía Đông (Vùng 14)
  ],
  routes: [
    // Thuyền hoa đăng trôi êm ả giữa Sông Chữ S vòng quanh mặt Bắc Đảo Hoa Sen (Vùng 11 & 13)
    {
      tex: 'boat_row',
      pts: [
        [25, 28],
        [27, 21],
        [36, 19],
        [45, 21],
        [46, 30],
        [42, 31],
        [44, 21],
        [36, 19],
        [28, 22],
      ],
      loop: true,
      ms: 42000,
    },
    // Thuyền buồm lụa du ngoạn Vịnh Ngân Hà Hoa Đăng rộng lớn phía Đông (Vùng 14)
    {
      tex: 'boat_sail',
      pts: [
        [56, 18],
        [64, 17],
        [66, 26],
        [65, 35],
        [58, 35],
        [62, 27],
        [62, 20],
      ],
      loop: true,
      ms: 48000,
    },
    // Thuyền nan ngắm sương trượt từ Vịnh Trúc Sương Mù qua Eo Ngọc ra Sông Chính (Vùng 12 & 13)
    {
      tex: 'boat_row',
      pts: [
        [18, 12],
        [25, 13],
        [27, 19],
        [25, 25],
        [26, 17],
        [23, 12],
      ],
      loop: true,
      ms: 40000,
    },
    // Đàn vịt mẹ & 3 vịt con bơi tung tăng trên sông hoa đăng Tây Phố Cổ (Vùng 11)
    {
      tex: 'duck',
      trail: 'duckling',
      n: 3,
      pts: [
        [8, 25],
        [14, 24],
        [16, 29],
        [10, 30],
        [7, 27],
      ],
      loop: true,
      ms: 32000,
    },
  ],
};

const LANTERN_SIGNS: { x: number; y: number; text: string }[] = [
  {
    x: 22.2,
    y: 37.2,
    text: '🪧 [Phố Cổ Hoa Đăng Bờ Nam] Chào mừng tới Cổ Trấn Song Ngạn! Qua Cầu Đỏ Tây tới Rừng Trúc Sương Mù, qua Cầu Gỗ Giữa tới Đảo Hoa Sen, hoặc qua Cầu Đỏ Đông tới Cổ Tự Bờ Bắc & Vịnh Ngân Hà!',
  },
  {
    x: 24.5,
    y: 33.8,
    text: '🪧 [Vùng 11: Bến Hoa Đăng Phố Cổ] Dòng sông lấp lánh ánh đèn hoa đăng bờ Nam · Cá Vàng Hoa Đăng, Cá Koi Gấm & Kim Long Hoàng Triều!',
  },
  {
    x: 12.2,
    y: 15.2,
    text: '🪧 [Vùng 12: Rừng Trúc Sương Mù] Vịnh Trúc Ngọc Tây Bắc ẩn mình giữa rừng trúc xanh rì · Săn Cá Vược Sương Mù & Thanh Long Trúc Lâm!',
  },
  {
    x: 34.2,
    y: 26.2,
    text: '🪧 [Vùng 13: Đảo Hoa Sen Cổ Trấn] Đảo Nguyệt Liên giữa lòng sông chữ S soi bóng Cổ Tự Chùa Son bờ Bắc · Thánh địa của Phượng Hoàng Ngư Hoa Đăng!',
  },
  {
    x: 54.2,
    y: 26.2,
    text: '🪧 [Vùng 14: Sông Ngân Hà Hoa Đăng] Vịnh sông phía Đông mở rộng ngập tràn hoa đăng trôi nổi · Nơi cư ngụ của Linh Quy Ngọc Tuyền & Nguyệt Quang Kỳ Lân!',
  },
];

/** Phân vùng sinh thái mặt sông chữ S uốn cong hữu cơ cho Cổ Trấn Hoa Đăng Ven Sông */
function lanternWaterBiomeFor(x: number, y: number): number {
  const wave = Math.sin(x * 0.16 + y * 0.14) * 1.4 + Math.cos(x * 0.12 - y * 0.18) * 0.9;
  // Vùng 14: Vịnh Ngân Hà Hoa Đăng Phía Đông (x >= 51) — nước chàm đêm & ánh trăng bạc
  if (x + wave * 0.7 >= 51) {
    const moonA = Math.hypot(x - 60.0, y - 24.0);
    const moonB = Math.hypot(x - 62.5, y - 33.0);
    if (moonA < 5.0 || moonB < 4.4) return TILE.WATER_MIST;
    return TILE.WATER_DEEP;
  }
  // Vùng 12: Vịnh Trúc Sương Mù & Kênh Ngọc Bắc (Tây Bắc: x <= 29, y <= 21) — sông ngọc bích xanh mướt
  if (x + wave * 0.65 <= 29 && y + wave * 0.5 <= 21) {
    return TILE.WATER_LOTUS;
  }
  // Vùng 13: Giữa sông quanh Đảo Hoa Sen & Cổ Tự Bờ Bắc (x: 30..50, y: 15..29) — mặt nước hoàng hôn trầm ấm
  if (x + wave * 0.6 >= 30 && x + wave * 0.6 <= 50 && y + wave * 0.5 <= 29) {
    return TILE.WATER_MIST;
  }
  // Vùng 11: Sông Hoa Đăng Phố Cổ (Tây & Nam) — sông ngọc ánh vàng đèn lồng ấm áp
  return TILE.WATER_CORAL;
}

/** Dựng bản đồ Map #3: Cổ Trấn Hoa Đăng Ven Sông (`lantern_town` — 72×52) */
function buildLanternTownMap(): MapData {
  const rnd = mulberry32(20261218);
  const w = MAP_W;
  const h = MAP_H;

  const ground: number[][] = [];
  const solid: boolean[][] = [];
  const boatSolid: boolean[][] = [];
  const reserved: boolean[][] = [];

  for (let y = 0; y < h; y++) {
    ground.push(new Array(w).fill(TILE.WATER_CORAL));
    solid.push(new Array(w).fill(true));
    boatSolid.push(new Array(w).fill(false));
    reserved.push(new Array(w).fill(false));
  }

  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.floor(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.floor(x1)); x++) {
        fn(x, y);
      }
    }
  };
  const reserve = (x0: number, y0: number, x1: number, y1: number) =>
    each(x0, y0, x1, y1, (x, y) => {
      reserved[y][x] = true;
    });
  const setTile = (x: number, y: number, tile: number) => {
    if (!ok(x, y)) return;
    ground[y][x] = tile;
    const isW = isWaterTile(tile);
    solid[y][x] = isW;
    boatSolid[y][x] = !isW;
  };
  const fill = (x0: number, y0: number, x1: number, y1: number, tile: number) =>
    each(x0, y0, x1, y1, (x, y) => setTile(x, y, tile));
  const paintDisc = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tileFn: (x: number, y: number) => number,
    doReserve = false,
  ) => {
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        setTile(x, y, tileFn(x, y));
        if (doReserve) reserved[y][x] = true;
      }
    });
  };
  const paintRibbon = (
    pts: [number, number][],
    radius: number,
    tileFn: (x: number, y: number) => number,
    landOnly = true,
  ) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const cx = x0 + (x1 - x0) * k;
        const cy = y0 + (y1 - y0) * k;
        each(cx - radius - 1, cy - radius - 1, cx + radius + 1, cy + radius + 1, (x, y) => {
          if (Math.hypot(x - cx, y - cy) <= radius) {
            if (landOnly && isWaterTile(ground[y][x])) return;
            setTile(x, y, tileFn(x, y));
            reserved[y][x] = true;
          }
        });
        reserve(cx - radius - 0.6, cy - radius - 0.6, cx + radius + 0.6, cy + radius + 0.6);
      }
    }
  };

  const props: Prop[] = [];
  const glows: MapData['glows'] = [];
  const lamps: [number, number][] = [];
  const treePositions: [number, number][] = [];

  const placeProp = (tex: string, xIn: number, yIn: number, isSolid = true, blockBoat = isSolid) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y)) return;
    props.push({ tex, x: x * T + 8, y: y * T + 16 });
    if (isSolid) solid[y][x] = true;
    if (blockBoat) boatSolid[y][x] = true;
    reserved[y][x] = true;
    const gl = GLOW_COLORS[tex];
    if (gl) glows.push({ x: x * T + 8, y: y * T + 4, color: gl.color, radius: gl.radius });
  };

  const placeLandProp = (tex: string, xIn: number, yIn: number, isSolid = true) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, true);
  };

  const placeSilkLantern = (xIn: number, yIn: number) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp('silk_lantern', x, y, true, true);
    lamps.push([x, y]);
  };

  const placeWaterProp = (tex: string, xIn: number, yIn: number, isSolid = false, blockBoat = false) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || !isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, blockBoat);
  };

  const canPlaceFoliage = (x: number, y: number, minDist = 2.15): boolean => {
    if (!ok(x, y) || reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) return false;
    const t = ground[y][x];
    if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) return false;
    for (const [tx, ty] of treePositions) {
      if (Math.hypot(tx - x, ty - y) < minDist) return false;
    }
    return true;
  };

  const placeFoliage = (tex: string, x: number, y: number, minDist = 2.15): boolean => {
    if (!canPlaceFoliage(x, y, minDist)) return false;
    placeLandProp(tex, x, y, true);
    treePositions.push([x, y]);
    return true;
  };

  const placeFoliageCluster = (
    cx: number,
    cy: number,
    radius: number,
    count: number,
    speciesFn: (x: number, y: number, i: number) => string,
    minDist = 2.15,
  ) => {
    let placed = 0;
    for (let tries = 0; tries < count * 18 && placed < count; tries++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.65) * radius;
      const tx = Math.round(cx + Math.cos(ang) * dist);
      const ty = Math.round(cy + Math.sin(ang) * dist);
      if (tx <= 1 || ty <= 1 || tx >= w - 2 || ty >= h - 2) continue;
      if (placeFoliage(speciesFn(tx, ty, placed), tx, ty, minDist)) placed++;
    }
  };

  // ---------------- 1. DÒNG SÔNG CHỮ S & KÊNH NGỌC BÍCH TOÀN BẢN ĐỒ ----------------
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setTile(x, y, lanternWaterBiomeFor(x, y));
    }
  }

  // ---------------- 2. BỜ NAM PHỐ CỔ CHỢ ĐÈN LỒNG (x: 5..64, y: 34..47, spawn [24, 39]) ----------------
  // Đường bờ Nam uốn chữ S duyên dáng: hơi cong Bắc ở trung tâm (x: 24..46 -> y=34), mở rộng thành Vịnh Ngân Hà phía Đông (x > 52 -> y=39)!
  for (let x = 5; x <= 64; x++) {
    const sCurve =
      x <= 22
        ? 35.4 + Math.sin((x - 5) * 0.25) * 0.8
        : x <= 51
          ? 34.4 + Math.sin((x - 22) * 0.22) * 0.9
          : 35.0 + Math.min(4.6, (x - 51) * 0.65) + Math.cos(x * 0.3) * 0.4;
    const topY = Math.round(sCurve);
    const endTaper = x < 9 ? (9 - x) * 1.1 : x > 60 ? (x - 60) * 1.1 : 0;
    const botY = Math.round(47.4 - endTaper + Math.sin(x * 0.19) * 0.55);

    for (let y = Math.max(34, topY); y <= Math.min(48, botY); y++) {
      const edgeDist = Math.min(y - topY, botY - y, x - 5, 64 - x);
      const r = rnd();
      let tile: number;
      if (x >= 53) {
        // Bán Đảo Bến Liễu Nguyệt Quang Đông Nam (Vùng 14)
        tile = edgeDist <= 1 ? TILE.STONE2 : r < 0.6 ? TILE.MOSS : TILE.GRASS2;
      } else if (edgeDist <= 1 || y <= topY + 2) {
        // Kè bờ đá vàng Hội An ôm dọc bờ Nam sông hoa đăng
        tile = r < 0.66 ? TILE.STONE : TILE.PATH;
      } else {
        tile = r < 0.44 ? TILE.GRASS : r < 0.72 ? TILE.GRASS2 : r < 0.88 ? TILE.FLOWERS : TILE.PETALS;
      }
      setTile(x, y, tile);
    }
  }

  // Phố Đi Bộ Kè Đá Vàng Bờ Nam nối thông từ Tây (x=8) → Cầu Đỏ Tây (20) → Quảng Trường Hoa Sen (24,39) → Cầu Đảo Sen (36) → Cầu Đỏ Đông (51) → Bến Liễu Đông Nam (58,42)!
  paintRibbon(
    [
      [8.0, 38.5],
      [15.5, 38.0],
      [20.0, 36.8],
      [24.0, 38.5],
      [31.0, 37.5],
      [36.0, 36.2],
      [43.0, 37.2],
      [51.0, 36.8],
      [55.5, 41.2],
      [59.0, 42.5],
    ],
    1.65,
    (x) => (x >= 53 ? TILE.STONE2 : TILE.PATH),
    true,
  );
  // Đại lộ Chợ Đêm phía trước mặt tiền các tiệm phố cổ Bờ Nam (y = 43..45)
  paintRibbon(
    [
      [11.0, 44.2],
      [16.0, 44.2],
      [20.5, 44.2],
      [24.5, 43.2],
      [30.5, 44.2],
      [36.0, 43.0],
      [44.0, 41.5],
      [51.0, 38.0],
    ],
    1.55,
    () => TILE.PATH,
    true,
  );

  // Quảng trường Đá Hoa Sen Đèn Lồng (tâm tại 24.0, 39.0 — điểm Spawn!)
  paintDisc(24.0, 39.0, 4.4, 3.0, () => TILE.PLAZA, true);
  // Hành lang nối thẳng Quảng Trường (24, 39) ra Bến Hoa Đăng Bờ Nam (26, 35) & xuống Chợ Đêm (24, 44)
  fill(22, 35, 27, 44, TILE.PLAZA);
  fill(28, 35, 33, 38, TILE.PLAZA);
  // Sân đá bạc Bến Liễu Nguyệt Quang Đông Nam (58.5, 42.5)
  paintDisc(58.5, 42.5, 3.0, 2.2, () => TILE.PLAZA, true);
  reserve(10, 35, 53, 46);

  // Thảm cánh hoa & hoa giấy cổ trấn dọc phố Bờ Nam
  for (const [fx, fy] of [
    [11, 39], [12, 39], [18, 39], [27, 39], [33, 40], [34, 40], [40, 39], [41, 39], [46, 39], [47, 39],
  ]) {
    if (ok(fx, fy) && !isWaterTile(ground[fy][fx])) {
      setTile(fx, fy, (fx + fy) % 2 === 0 ? TILE.FLOWERS : TILE.PETALS);
    }
  }

  // --- VÙNG 11: BẾN HOA ĐĂNG BỜ NAM (x: 24..28, y: 31..35 + sàn T x: 23..29, y: 31..33) ---
  fill(24, 31, 28, 35, TILE.DOCK);
  fill(23, 31, 29, 33, TILE.DOCK);
  // Bến Trà Tây Phố Cổ (x: 11..14, y: 33..35)
  fill(11, 33, 14, 35, TILE.DOCK);
  reserve(10, 30, 30, 36);

  // Tiểu cảnh ấm cúng Phố Cổ Bờ Nam & Bến Liễu Đông Nam
  placeLandProp('flower_trellis', 18, 38, true);
  placeLandProp('flower_trellis', 34, 38, true);
  placeLandProp('picnic_table', 10, 41, true);
  placeLandProp('picnic_table', 40, 40, true);
  for (const [fx, fy] of [[12, 41], [17, 40], [27, 40], [33, 41], [38, 38], [45, 38]]) {
    placeLandProp('flowerbed', fx, fy, true);
  }
  placeLandProp('bench', 19, 38, true);
  placeLandProp('bench', 29, 38, true);
  placeLandProp('bench', 43, 38, true);
  placeLandProp('barrel', 12, 43, true);
  placeLandProp('crate', 32, 43, true);
  placeLandProp('net_rack', 23, 31, true);
  placeLandProp('crate', 29, 31, true);
  // Tiểu cảnh Bến Liễu Nguyệt Quang Đông Nam (58.5, 42.5)
  placeLandProp('campfire_spot', 58, 42, true);
  placeLandProp('bench', 56, 43, true);
  placeLandProp('bench', 60, 43, true);
  placeLandProp('wisp_lantern', 55, 40, true);
  placeLandProp('wisp_lantern', 61, 41, true);
  glows.push({ x: 58.5 * T, y: 42.5 * T, color: 0xa5b4fc, radius: 62 });
  glows.push({ x: 60.0 * T, y: 26.0 * T, color: 0xfbbf24, radius: 70 });

  // Đèn lồng lụa Hội An rực rỡ dọc Phố Cổ Bờ Nam & Bến Hoa Đăng
  for (const [lx, ly] of [
    [10, 37], [15, 36], [18, 35], [22, 35], [27, 35], [32, 35], [38, 35], [44, 36], [49, 36], [53, 36],
    [23, 33], [29, 33], [14, 45], [22, 45], [30, 45],
  ]) {
    placeSilkLantern(lx, ly);
  }
  placeWaterProp('dock_post', 22, 32, false, false);
  placeWaterProp('dock_post', 30, 32, false, false);
  placeWaterProp('dock_post', 15, 33, false, false);

  // ---------------- 3. HAI CÂY CẦU GỖ ĐỎ BIỂU TƯỢNG & BẾN NGÂN HÀ PHÍA ĐÔNG ----------------
  // A. Cầu Gỗ Đỏ Phía Tây (x: 19..21, y: 18..36 — rộng 3 ô, bắc ngang sông chữ S sang Rừng Trúc Tây Bắc!)
  fill(19, 18, 21, 36, TILE.DOCK);
  reserve(18, 17, 22, 37);

  // B. Cầu Gỗ Đỏ Phía Đông (x: 50..52, y: 15..36 — rộng 3 ô, bắc ngang sông chữ S sang Cổ Tự Bờ Bắc!)
  fill(50, 15, 52, 36, TILE.DOCK);
  reserve(49, 14, 53, 37);

  // C. VÙNG 14: Đại Bến Hoa Đăng Ngân Hà vươn thẳng Đông từ Cầu Đỏ Đông vào Vịnh Ngân Hà (x: 52..59, y: 25..27 + sàn rộng x: 55..59, y: 24..28)
  fill(52, 25, 59, 27, TILE.DOCK);
  fill(55, 24, 59, 28, TILE.DOCK);
  reserve(52, 23, 60, 29);
  placeSilkLantern(59, 24);
  placeSilkLantern(59, 28);
  placeLandProp('net_rack', 55, 24, true);
  placeLandProp('crate', 55, 28, true);
  placeWaterProp('dock_post', 57, 29, false, false);

  // ---------------- 4. VÙNG 13: ĐẢO HOA SEN CỔ TRẤN GIỮA SÔNG CHỮ S (x: 32..40, y: 22..28) ----------------
  // Đảo Nguyệt Liên hình bầu dục thanh nhã ngay tâm dòng sông — chừa luồng thuyền Bắc rộng 6 ô (y: 16..21)!
  for (let y = 22; y <= 28; y++) {
    for (let x = 32; x <= 40; x++) {
      const dx = (x - 36.0) / 4.4;
      const dy = (y - 25.0) / 3.4;
      const wob = Math.sin(x * 0.4 + y * 0.35) * 0.06;
      if (dx * dx + dy * dy + wob <= 1.04) {
        const inner = Math.hypot((x - 36.0) / 2.6, (y - 25.0) / 2.0);
        const r = rnd();
        const tile =
          inner < 0.8
            ? r < 0.45
              ? TILE.PLAZA
              : TILE.PETALS
            : r < 0.55
              ? TILE.MOSS
              : TILE.FLOWERS;
        setTile(x, y, tile);
      }
    }
  }
  paintDisc(36.0, 25.5, 2.7, 2.0, () => TILE.PLAZA, true);
  // Cầu Gỗ Đỏ nhánh nhỏ nối từ Bờ Nam lên Đảo Hoa Sen (x: 35..37, y: 28..35 — 3 ô rộng!)
  fill(35, 28, 37, 35, TILE.DOCK);
  // Đôi ban công câu cá ngắm hoa sen hướng Tây & Đông của Đảo Hoa Sen
  fill(31, 24, 32, 26, TILE.DOCK);
  fill(40, 24, 41, 26, TILE.DOCK);
  reserve(31, 21, 41, 35);

  // Chòi Trà Nguyệt Liên (`pavilion`) tọa lạc phía Bắc Đảo Hoa Sen (36, 23), chừa trọn sân đá phía Nam (36, 25) thông thoáng!
  placeLandProp('pavilion', 36, 23, true);
  solid[23][35] = true;
  solid[23][37] = true;
  reserved[23][35] = true;
  reserved[23][37] = true;
  placeSilkLantern(33, 24);
  placeSilkLantern(39, 24);
  placeSilkLantern(33, 27);
  placeSilkLantern(39, 27);
  placeLandProp('bench', 33, 26, true);
  placeLandProp('bench', 39, 26, true);
  placeWaterProp('dock_post', 30, 24, false, false);
  placeWaterProp('dock_post', 42, 24, false, false);
  glows.push({ x: 36 * T + 8, y: 25 * T, color: 0xf43f5e, radius: 56 });
  glows.push({ x: 36 * T + 8, y: 23.5 * T, color: 0xf59e0b, radius: 54 });

  // ---------------- 5. VÙNG 12: RỪNG TRÚC SƯƠNG MÙ & VỊNH TRÚC NGỌC TÂY BẮC (x: 5..23, y: 5..19) ----------------
  // Địa hình chữ C xanh mướt đồi trúc ôm lấy Vịnh Trúc Ngọc (x: 13..24, y: 10..15) mở rộng Đông ra Eo Trúc (x: 24..29)!
  for (let y = 5; y <= 19; y++) {
    for (let x = 5; x <= 23; x++) {
      const inWestHills = x >= 5 && x <= 12 && y >= 5 && y <= 19;
      const inNorthRidge = x >= 6 && x <= 22 && y >= 5 && y <= 9;
      const inSouthQuay = x >= 6 && x <= 22 && y >= 16 && y <= 19;
      if (!inWestHills && !inNorthRidge && !inSouthQuay) continue;
      // Bo tròn góc ngoài mềm mại theo dáng đồi tự nhiên
      const cornerDist = Math.hypot((x - 14.0) / 10.2, (y - 12.2) / 8.0);
      if (cornerDist > 1.08) continue;
      const r = rnd();
      const tile = r < 0.56 ? TILE.MOSS : r < 0.84 ? TILE.GRASS2 : TILE.FLOWERS;
      setTile(x, y, tile);
    }
  }
  // Bến tiếp đất đầu Cầu Đỏ Tây (x: 18..22, y: 16..18) & đường đá rêu uốn quanh Vịnh Trúc Ngọc
  paintDisc(20.0, 17.5, 2.8, 1.8, (x, y) => ((x + y) % 2 === 0 ? TILE.STONE2 : TILE.MOSS), false);
  paintRibbon(
    [
      [20.0, 18.0],
      [15.0, 17.5],
      [10.2, 16.5],
      [9.5, 14.0],
      [10.0, 9.0],
      [15.0, 7.5],
      [20.0, 7.5],
    ],
    1.3,
    () => TILE.STONE2,
    true,
  );
  // Bến Gỗ Rừng Trúc vươn thẳng vào Vịnh Trúc Ngọc Sương Mù (x: 11..15, y: 13..15)
  fill(11, 13, 15, 15, TILE.DOCK);
  reserve(9, 12, 16, 18);

  // Tiểu cảnh Rừng Trúc Sương Mù: Lửa trại ấm (10, 16), ghế gỗ, đèn lồng & chòi đá ngắm sương
  placeLandProp('campfire_spot', 10, 16, true);
  placeLandProp('bench', 8, 16, true);
  placeLandProp('bench', 12, 17, true);
  placeLandProp('barrel', 17, 17, true);
  placeLandProp('net_rack', 15, 13, true);
  placeSilkLantern(18, 17);
  placeSilkLantern(15, 15);
  placeSilkLantern(11, 12);
  placeSilkLantern(16, 8);
  placeSilkLantern(21, 8);
  placeWaterProp('dock_post', 16, 13, false, false);
  glows.push({ x: 14.5 * T, y: 14.0 * T, color: 0x34d399, radius: 54 });

  // ---------------- 6. BỜ BẮC CỔ TỰ CHÙA SON (x: 30..56, y: 5..16) ----------------
  // Bờ Bắc phố cổ lát đá cổ kính với Cổ Tự Chùa Son (`b_pagoda_shrine`) hướng Nam nhìn sang Đảo Hoa Sen!
  for (let x = 30; x <= 56; x++) {
    const nx = (x - 43.0) / 13.5;
    if (Math.abs(nx) > 1.0) continue;
    const taper = Math.pow(Math.max(0, 1 - nx * nx), 0.36);
    const topY = Math.round(5.0 + (1 - taper) * 3.0 + Math.sin(x * 0.28) * 0.35);
    const botY = Math.round(15.6 - (1 - taper) * 1.4 + Math.cos(x * 0.25) * 0.45);
    for (let y = Math.max(5, topY); y <= Math.min(16, botY); y++) {
      const edgeDist = Math.min(y - topY, botY - y, x - 30, 56 - x);
      const r = rnd();
      const tile =
        edgeDist <= 1 || y >= botY - 2
          ? r < 0.65
            ? TILE.STONE
            : TILE.PATH
          : r < 0.44
            ? TILE.PETALS
            : r < 0.78
              ? TILE.MOSS
              : TILE.FLOWERS;
      setTile(x, y, tile);
    }
  }
  // Phố Kè Đá Bờ Bắc nối Cầu Đỏ Đông (51, 15) → Sân Cổ Tự Chùa Son (42, 12.5) → Mũi Ngắm Eo Trúc (32, 13)
  paintRibbon(
    [
      [51.0, 15.0],
      [48.0, 13.2],
      [42.0, 12.8],
      [35.0, 13.2],
      [31.5, 13.0],
    ],
    1.55,
    () => TILE.PATH,
    true,
  );
  paintDisc(42.0, 12.0, 4.2, 2.6, () => TILE.PLAZA, true);
  // Ban công ngắm kênh phía Tây Cổ Tự
  fill(30, 12, 32, 14, TILE.DOCK);
  reserve(30, 7, 54, 16);

  placeSilkLantern(38, 12);
  placeSilkLantern(46, 12);
  placeSilkLantern(34, 14);
  placeSilkLantern(49, 14);
  placeSilkLantern(53, 14);
  placeLandProp('bench', 37, 14, true);
  placeLandProp('bench', 46, 14, true);
  placeLandProp('flowerbed', 38, 10, true);
  placeLandProp('flowerbed', 45, 10, true);
  placeLandProp('flower_trellis', 35, 9, true);
  placeLandProp('flower_trellis', 48, 9, true);
  placeWaterProp('dock_post', 43, 16, false, false);

  // ---------------- 7. ĐÈN HOA ĐĂNG TRÔI SÔNG, HOA SEN, LÁ SÚNG & ĐÁ SÔNG ----------------
  // 30 cụm Đèn Hoa Đăng trôi lấp lánh dọc toàn bộ Sông Chữ S & Vịnh Ngân Hà Đông (KHÔNG cản thuyền!)
  for (const [x, y] of [
    // Vùng 11 — Sông Hoa Đăng Phố Cổ Tây & Nam
    [8, 27], [12, 25], [15, 29], [17, 23], [24, 29], [28, 28], [31, 31], [23, 24],
    // Vùng 12 — Vịnh Trúc Ngọc & Eo Trúc
    [16, 11], [19, 13], [22, 11], [25, 14], [27, 10], [26, 18],
    // Vùng 13 — Sông Chữ S quanh Đảo Hoa Sen & trước Cổ Tự Bờ Bắc
    [32, 19], [36, 18], [40, 19], [44, 19], [43, 27], [46, 24], [46, 31], [31, 21],
    // Vùng 14 — Vịnh Ngân Hà Hoa Đăng Phía Đông (rực rỡ dày đặc!)
    [55, 19], [58, 21], [62, 18], [64, 24], [62, 29], [57, 32], [64, 33], [67, 27],
  ]) {
    if (isWaterTile(ground[y]?.[x]) && !boatSolid[y]?.[x]) {
      placeWaterProp('river_lantern', x, y, false, false);
    }
  }

  // Hoa sen, lá súng & lau sậy quanh Đảo Hoa Sen, Vịnh Trúc & Bến Liễu Đông Nam
  for (const [x, y, tex] of [
    [30, 23, 'lotus'], [31, 27, 'lilypad'], [33, 29, 'lotus'], [39, 29, 'lilypad'],
    [42, 23, 'lotus'], [41, 27, 'lilypad'], [34, 20, 'lotus'], [38, 20, 'lilypad'],
    [14, 11, 'lotus'], [17, 15, 'lilypad'], [21, 14, 'lotus'], [13, 12, 'reeds'],
    [9, 22, 'reeds'], [15, 21, 'lilypad'], [6, 31, 'reeds'],
    [54, 34, 'lotus'], [60, 36, 'lilypad'], [65, 38, 'reeds'], [66, 15, 'lotus'],
  ] as [number, number, string][]) {
    if (isWaterTile(ground[y]?.[x]) && !boatSolid[y]?.[x] && !reserved[y]?.[x]) {
      placeWaterProp(tex, x, y, false, false);
    }
  }

  // ---------------- 8. CÔNG TRÌNH STUDIO ----------------
  applyStructuresAndNpcPads(LANTERN_STRUCTURES, LANTERN_NPCS, w, h, ground, solid, boatSolid, props, reserve);

  // ---------------- 9. RỪNG TRÚC XANH, HOA ANH ĐÀO & HÀNG LIỄU BỜ SÔNG ----------------
  for (let x = 0; x < w; x++) {
    solid[0][x] = true;
    solid[h - 1][x] = true;
    boatSolid[0][x] = true;
    boatSolid[h - 1][x] = true;
    reserved[0][x] = true;
    reserved[h - 1][x] = true;
  }
  for (let y = 0; y < h; y++) {
    solid[y][0] = true;
    solid[y][w - 1] = true;
    boatSolid[y][0] = true;
    boatSolid[y][w - 1] = true;
    reserved[y][0] = true;
    reserved[y][w - 1] = true;
  }

  // A. Rừng Trúc Xanh dày mượt trên đồi Tây Bắc (Vùng 12)
  placeFoliageCluster(7.5, 8.0, 2.6, 5, () => 'bamboo', 1.8);
  placeFoliageCluster(7.0, 14.0, 2.4, 4, (_x, _y, i) => (i === 0 ? 'willow' : 'bamboo'), 1.8);
  placeFoliageCluster(14.5, 6.2, 2.4, 4, () => 'bamboo', 1.8);
  placeFoliageCluster(20.5, 6.5, 2.2, 3, () => 'bamboo', 1.8);

  // B. Hoa Anh Đào & Trúc thanh tao quanh Cổ Tự Bờ Bắc (Vùng 13)
  placeFoliageCluster(33.5, 7.5, 2.4, 4, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'bamboo'), 2.0);
  placeFoliageCluster(49.5, 7.5, 2.4, 4, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'bamboo'), 2.0);
  placeFoliageCluster(54.5, 11.5, 2.0, 2, () => 'sakura', 2.0);
  placeFoliage('sakura', 33, 23, 1.5);
  placeFoliage('sakura', 39, 23, 1.5);

  // C. Vườn Anh Đào & Liễu Rủ ôm phía sau Phố Cổ Bờ Nam (Vùng 11)
  placeFoliageCluster(7.5, 42.5, 2.8, 4, (_x, _y, i) => (i % 2 === 0 ? 'willow' : 'sakura'));
  placeFoliageCluster(16.0, 46.8, 2.8, 4, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'bamboo'));
  placeFoliageCluster(26.0, 46.8, 2.8, 4, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'bamboo'));
  placeFoliageCluster(38.0, 45.8, 3.0, 5, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'bamboo'));
  placeFoliageCluster(48.0, 45.2, 3.0, 5, (_x, _y, i) => (i % 2 === 0 ? 'willow' : 'sakura'));

  // D. Hàng Liễu Rủ Ánh Trăng trên Bến Liễu Đông Nam (Vùng 14)
  placeFoliageCluster(62.2, 42.5, 2.4, 3, () => 'willow', 1.9);
  placeFoliageCluster(57.5, 45.5, 2.4, 3, (_x, _y, i) => (i % 2 === 0 ? 'willow' : 'bamboo'), 1.9);

  // Điểm xuyết tự nhiên nấm dạ quang, thảm hoa & bụi cỏ
  for (let y = 4; y < h - 3; y++) {
    for (let x = 4; x < w - 4; x++) {
      if (reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) continue;
      const t = ground[y][x];
      if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) continue;
      const r = rnd();
      if (x >= 53 && y >= 37) {
        if (r < 0.09) placeLandProp('glow_shroom', x, y, false);
        else if (r < 0.14) placeLandProp('tuft', x, y, false);
      } else if (x <= 24 && y <= 20) {
        if (r < 0.05) placeFoliage('bamboo', x, y, 2.4);
        else if (r < 0.13) placeLandProp(r < 0.09 ? 'flower_patch' : 'tuft', x, y, false);
      } else {
        if (r < 0.025) placeFoliage(r < 0.014 ? 'bamboo' : 'sakura', x, y, 2.8);
        else if (r < 0.12) placeLandProp(r < 0.08 ? 'flower_patch' : 'tuft', x, y, false);
      }
    }
  }

  // Bảo đảm tuyệt đối spawn, cửa công trình, NPC, bến phà & Waypoints thông thoáng 100%
  const lanternWaypoints = WAYPOINTS.filter((wp) => wp.map === 'lantern_town');
  const lanternFerry: FerrySpot = {
    x: 31.5,
    y: 34.5,
    toMap: 'lake',
    toSpawn: [35, 11],
    label: '⛵ Quay về Vịnh Thanh Bình',
  };
  const clearPoints: [number, number][] = [
    LANTERN_INFO.spawn,
    [lanternFerry.x, lanternFerry.y],
    ...LANTERN_STRUCTURES.map((s) => s.door),
    ...lanternWaypoints.map((wp): [number, number] => [wp.x, wp.y]),
    ...LANTERN_NPCS.map((n): [number, number] => [n.x, n.y]),
  ];
  for (const [cx, cy] of clearPoints) {
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) {
      solid[ty][tx] = false;
    }
  }

  const water: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isWaterTile(ground[y][x])) {
        solid[y][x] = true;
        water.push([x, y]);
      }
    }
  }

  return {
    info: LANTERN_INFO,
    ground,
    solid,
    boatSolid,
    props,
    water,
    glows,
    structures: LANTERN_STRUCTURES,
    npcs: LANTERN_NPCS,
    lakeLife: LANTERN_LIFE,
    lamps,
    waypoints: lanternWaypoints,
    signs: LANTERN_SIGNS,
    districts: DISTRICTS.filter((d) => d.m === 'lantern_town').map(({ m: _m, ...rest }) => rest),
    lighthouse: { x: -99, y: -99 },
    hasLighthouse: false,
    waterfall: { x: -99, y: -99 },
    hasWaterfall: false,
    ferry: lanternFerry,
  };
}

// ============================================================
// MAP #4: VỊNH CỰC QUANG BẮC CỰC (`aurora_fjord` — 72×52)
// HẺM VỊNH SÔNG BĂNG CHỮ V HÙNG VĨ — LÀNG CẢNG BỜ NAM NHÌN LÊN CỰC BẮC!
// - Đôi vách núi tuyết dốc đứng ôm rìa Tây (x: 1..11) & Đông (x: 61..70) tạo hẻm vịnh chữ V mở rộng về Bắc!
// - Làng Cảng Viking & Suối Nóng ở Đáy Nam Vịnh (x: 16..56, y: 37..48, spawn [36, 41]) + Đôi Cầu Băng (Vùng 15)
// - Vịnh Chiến Thuyền Viking Trung Tây (Vùng 16: x: 10..26, y: 18..31) nối đường tuyết vách Tây
// - Đảo Suối Nóng Onsen Tuyết Trung Đông (Vùng 17: x: 47..59, y: 20..30) bốc khói ấm nối cầu đá vách Đông
// - Vòm Sông Băng & Vực Thẳm Vĩnh Cửu Cực Bắc (Vùng 18: x: 24..48, y: 6..14) mở eo biển Đông cho thuyền lướt tự do!
// ============================================================

const AURORA_STRUCTURES: Structure[] = [
  {
    id: 'auroralodge',
    m: 'aurora_fjord',
    tex: 'b_aurora_lodge',
    tx: 19,
    ty: 41.5,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '❄️ Tiệm Mồi Bắc Cực Ông Năm',
    panel: 'fishing',
    door: [21.0, 45.5],
    windows: [
      { x: 19.6, y: 43.5, w: 0.55, h: 0.44 },
      { x: 21.85, y: 43.5, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'questboard',
    m: 'aurora_fjord',
    tex: 'b_quest',
    tx: 26.5,
    ty: 42.0,
    tw: 2,
    th: 2.0,
    solidRows: 1,
    label: '📋 Bảng Nhiệm Vụ Cực Quang',
    panel: 'quests',
    door: [27.5, 44.8],
  },
  {
    id: 'aurora_fishmarket',
    m: 'aurora_fjord',
    tex: 'b_market',
    tx: 41.0,
    ty: 41.8,
    tw: 4,
    th: 3.0,
    solidRows: 2,
    label: '🐟 Chợ Cá Cực Quang · Thu Mua Cá',
    panel: 'fishmarket',
    door: [43.0, 45.2],
  },
  {
    id: 'iceboutique',
    m: 'aurora_fjord',
    tex: 'b_ice_boutique',
    tx: 48.5,
    ty: 41.5,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '💎 Tiệm Thời Trang Băng Cô Linh',
    panel: 'wardrobe',
    door: [50.5, 45.5],
    windows: [
      { x: 49.1, y: 43.5, w: 0.55, h: 0.44 },
      { x: 51.35, y: 43.5, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'onsenrank',
    m: 'aurora_fjord',
    tex: 'b_onsen_pavilion',
    tx: 26,
    ty: 7.8,
    tw: 4,
    th: 3.0,
    solidRows: 2,
    label: '🏆 Lầu Vinh Danh Cực Bắc',
    panel: 'fishrank',
    door: [28.0, 11.4],
  },
];

const AURORA_NPCS: NpcSpot[] = [
  { id: 'fisher', x: 23.5, y: 45.5 },
  { id: 'questkeeper', x: 29.2, y: 44.8 },
  { id: 'boatman', x: 38.5, y: 38.4 },
  { id: 'fishmonger', x: 45.5, y: 45.2 },
  { id: 'stylist', x: 53.0, y: 45.5 },
  { id: 'rankmaster', x: 30.6, y: 11.4 },
];

/** 8 thuyền neo dọc các cầu cảng băng tuyết + 4 tuyến thuyền lướt dọc Hẻm Vịnh Chữ V */
const AURORA_LIFE: LakeLife = {
  moored: [
    { x: 30.2, y: 33.2, flip: true }, // Sát mặt Tây Đại Cầu Cảng Cực Quang (Vùng 15)
    { x: 42.2, y: 33.2 }, // Sát mặt Đông Đại Cầu Cảng Cực Quang (Vùng 15)
    { x: 23.2, y: 34.5, flip: true }, // Sát Cầu Băng Tây Cảng Nam (Vùng 15)
    { x: 49.2, y: 34.5 }, // Sát Cầu Băng Đông Cảng Nam (Vùng 15)
    { x: 21.3, y: 25.8 }, // Sát Bến Quan Sát Chiến Thuyền Viking (Vùng 16)
    { x: 45.2, y: 25.0, flip: true }, // Sát Bến Câu Đảo Suối Nóng Onsen (Vùng 17)
    { x: 33.0, y: 14.5, flip: true }, // Sát Bến Vực Sông Băng Cực Bắc (Vùng 18)
    { x: 40.5, y: 14.5 }, // Sát Bến Vực Sông Băng Cực Bắc phía Đông (Vùng 18)
  ],
  routes: [
    // Thuyền nan Bắc Âu lướt trên Vịnh Cảng Cực Quang phía Nam (Vùng 15)
    {
      tex: 'boat_row',
      pts: [
        [27.0, 29.5],
        [36.0, 28.0],
        [44.0, 29.5],
        [43.5, 31.2],
        [36.0, 30.2],
        [28.5, 31.2],
      ],
      loop: true,
      ms: 36000,
    },
    // Thuyền buồm băng tuyết lướt dọc Hẻm Vịnh Chữ V qua Eo Biển Đông ra Biển Cực Bắc (Vùng 15, 17, 18)
    {
      tex: 'boat_sail',
      pts: [
        [36.0, 27.0],
        [43.0, 21.0],
        [53.0, 15.0],
        [56.0, 7.0],
        [54.0, 2.5],
        [46.0, 2.5],
        [35.0, 2.5],
        [23.0, 2.5],
        [14.0, 6.0],
      ],
      loop: false,
      ms: 52000,
    },
    // Chiến thuyền viễn dương tuần tra giữa Vịnh Chiến Thuyền Viking & Vực Băng Cực Bắc (Vùng 16 & 18)
    {
      tex: 'ship_galleon',
      pts: [
        [28, 25],
        [32, 19],
        [41, 18],
        [44, 24],
        [37, 27],
        [29, 28],
      ],
      loop: true,
      ms: 50000,
    },
    // Đàn vịt Bắc Cực & 3 vịt con bơi giữa Đầm Nhiệt Suối Nóng Onsen ấm áp (Vùng 17)
    {
      tex: 'duck',
      trail: 'duckling',
      n: 3,
      pts: [
        [44, 21],
        [47, 18],
        [54, 18],
        [49, 20],
        [45, 22],
      ],
      loop: true,
      ms: 30000,
    },
  ],
};

const AURORA_SIGNS: { x: number; y: number; text: string }[] = [
  {
    x: 33.2,
    y: 38.8,
    text: '🪧 [Bến Cảng Cực Quang Bờ Nam] Chào mừng tới Hẻm Vịnh Băng Chữ V! Đi thẳng Bắc ra Cầu Cảng Cực Quang, rẽ Tây theo Đường Tuyết Vách Đá tới Vịnh Viking & Vòm Băng Cực Bắc, hoặc rẽ Đông tới Đảo Suối Nóng Onsen!',
  },
  {
    x: 34.2,
    y: 33.2,
    text: '🪧 [Vùng 15: Bến Cảng Cực Quang] Đôi cầu gỗ tuyết nhìn thẳng lên hẻm vịnh phản chiếu Bắc Cực Quang · Cá Hồi Bắc Cực & Kỳ Lân Biển Cực Quang!',
  },
  {
    x: 16.0,
    y: 23.5,
    text: '🪧 [Vùng 16: Vịnh Chiến Thuyền Viking] Mỏm đá rồng Trung Tây nhìn thẳng ra Chiến Thuyền Viking đóng băng · Săn Cá Sói Răng Băng & Bạch Tuộc Băng Giá!',
  },
  {
    x: 50.8,
    y: 23.5,
    text: '🪧 [Vùng 17: Đảo Suối Nóng Onsen Tuyết] Đầm nhiệt ngọc bích nghi ngút khói ấm giữa tuyết trắng · Thánh địa của Cá Chép Tuyết Liên & Linh Ngư Suối Nóng!',
  },
  {
    x: 34.2,
    y: 11.2,
    text: '🪧 [Vùng 18: Vực Thẳm Sông Băng Vĩnh Cửu] Vòm Băng Cực Bắc vươn trên hố sâu tinh tú pha lê · Lãnh địa tối thượng của Cá Voi Tinh Tú Bắc Cực Quang!',
  },
];

/** Phân vùng sinh thái mặt vịnh băng chữ V uốn cong hữu cơ cho Vịnh Cực Quang Bắc Cực */
function auroraWaterBiomeFor(x: number, y: number): number {
  const wave = Math.sin(x * 0.16 + y * 0.14) * 1.4 + Math.cos(x * 0.12 - y * 0.18) * 0.9;
  // Vùng 18: Vực Thẳm Sông Băng Vĩnh Cửu (Cực Bắc: y <= 18) — hố sâu tinh tú chàm-tím & cực quang pha lê
  if (y + wave * 0.55 <= 18) {
    const abyssA = Math.hypot(x - 36.0, y - 16.0);
    const abyssB = Math.hypot(x - 36.0, y - 4.0);
    if (abyssA < 5.5 || abyssB < 4.5) return TILE.WATER_MIST;
    return TILE.WATER_DEEP;
  }
  // Vùng 17: Đầm Nhiệt Suối Nóng Onsen Tuyết (Trung Đông: x >= 44, y: 18..34) — đầm nước nóng ngọc bích ấm!
  if (x + wave * 0.65 >= 44 && y + wave * 0.5 >= 18 && y + wave * 0.5 <= 34) {
    return TILE.WATER_CORAL;
  }
  // Vùng 16: Vịnh Chiến Thuyền Viking (Trung Tây: x <= 30, y: 18..34) — vịnh băng pha lê trong xanh
  if (x + wave * 0.65 <= 30 && y + wave * 0.5 >= 18 && y + wave * 0.5 <= 34) {
    return TILE.WATER_GLACIER;
  }
  // Vùng 15: Lòng Hẻm Vịnh & Cảng Cực Quang Phía Nam
  return TILE.WATER_GLACIER;
}

/** Dựng bản đồ Map #4: Vịnh Cực Quang Bắc Cực (`aurora_fjord` — 72×52) */
function buildAuroraFjordMap(): MapData {
  const rnd = mulberry32(20261224);
  const w = MAP_W;
  const h = MAP_H;

  const ground: number[][] = [];
  const solid: boolean[][] = [];
  const boatSolid: boolean[][] = [];
  const reserved: boolean[][] = [];

  for (let y = 0; y < h; y++) {
    ground.push(new Array(w).fill(TILE.WATER_GLACIER));
    solid.push(new Array(w).fill(true));
    boatSolid.push(new Array(w).fill(false));
    reserved.push(new Array(w).fill(false));
  }

  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.floor(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.floor(x1)); x++) {
        fn(x, y);
      }
    }
  };
  const reserve = (x0: number, y0: number, x1: number, y1: number) =>
    each(x0, y0, x1, y1, (x, y) => {
      reserved[y][x] = true;
    });
  const setTile = (x: number, y: number, tile: number) => {
    if (!ok(x, y)) return;
    ground[y][x] = tile;
    const isW = isWaterTile(tile);
    solid[y][x] = isW;
    boatSolid[y][x] = !isW;
  };
  const fill = (x0: number, y0: number, x1: number, y1: number, tile: number) =>
    each(x0, y0, x1, y1, (x, y) => setTile(x, y, tile));
  const paintDisc = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tileFn: (x: number, y: number) => number,
    doReserve = false,
  ) => {
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        setTile(x, y, tileFn(x, y));
        if (doReserve) reserved[y][x] = true;
      }
    });
  };
  const paintRibbon = (
    pts: [number, number][],
    radius: number,
    tileFn: (x: number, y: number) => number,
    landOnly = true,
  ) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const cx = x0 + (x1 - x0) * k;
        const cy = y0 + (y1 - y0) * k;
        each(cx - radius - 1, cy - radius - 1, cx + radius + 1, cy + radius + 1, (x, y) => {
          if (Math.hypot(x - cx, y - cy) <= radius) {
            if (landOnly && isWaterTile(ground[y][x])) return;
            setTile(x, y, tileFn(x, y));
            reserved[y][x] = true;
          }
        });
        reserve(cx - radius - 0.6, cy - radius - 0.6, cx + radius + 0.6, cy + radius + 0.6);
      }
    }
  };

  const props: Prop[] = [];
  const glows: MapData['glows'] = [];
  const lamps: [number, number][] = [];
  const treePositions: [number, number][] = [];

  const placeProp = (tex: string, xIn: number, yIn: number, isSolid = true, blockBoat = isSolid) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y)) return;
    props.push({ tex, x: x * T + 8, y: y * T + 16 });
    if (isSolid) solid[y][x] = true;
    if (blockBoat) boatSolid[y][x] = true;
    reserved[y][x] = true;
    const gl = GLOW_COLORS[tex];
    if (gl) glows.push({ x: x * T + 8, y: y * T + 4, color: gl.color, radius: gl.radius });
  };

  const placeLandProp = (tex: string, xIn: number, yIn: number, isSolid = true) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, true);
  };

  const placeAuroraLantern = (xIn: number, yIn: number) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp('aurora_lantern', x, y, true, true);
    lamps.push([x, y]);
  };

  const placeWaterProp = (tex: string, xIn: number, yIn: number, isSolid = false, blockBoat = false) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || !isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, blockBoat);
  };

  const canPlaceFoliage = (x: number, y: number, minDist = 2.15): boolean => {
    if (!ok(x, y) || reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) return false;
    const t = ground[y][x];
    if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) return false;
    for (const [tx, ty] of treePositions) {
      if (Math.hypot(tx - x, ty - y) < minDist) return false;
    }
    return true;
  };

  const placeFoliage = (tex: string, x: number, y: number, minDist = 2.15): boolean => {
    if (!canPlaceFoliage(x, y, minDist)) return false;
    placeLandProp(tex, x, y, true);
    treePositions.push([x, y]);
    return true;
  };

  const placeFoliageCluster = (
    cx: number,
    cy: number,
    radius: number,
    count: number,
    speciesFn: (x: number, y: number, i: number) => string,
    minDist = 2.15,
  ) => {
    let placed = 0;
    for (let tries = 0; tries < count * 18 && placed < count; tries++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.65) * radius;
      const tx = Math.round(cx + Math.cos(ang) * dist);
      const ty = Math.round(cy + Math.sin(ang) * dist);
      if (tx <= 1 || ty <= 1 || tx >= w - 2 || ty >= h - 2) continue;
      if (placeFoliage(speciesFn(tx, ty, placed), tx, ty, minDist)) placed++;
    }
  };

  // ---------------- 1. HẺM VỊNH BĂNG CHỮ V MỞ VỀ CỰC BẮC TOÀN BẢN ĐỒ ----------------
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setTile(x, y, auroraWaterBiomeFor(x, y));
    }
  }

  // ---------------- 2. ĐÔI DÃY NÚI TUYẾT TÂY & ĐÔNG + THUNG LŨNG CẢNG NAM (HÌNH CHỮ V!) ----------------
  for (let y = 0; y < h; y++) {
    // Vách núi Tây rộng hơn ở Nam (x: 0..16), vát chéo mở rộng hẻm vịnh lên Bắc (x: 0..8)
    const vProgress = Math.max(0, (y - 4) / 36);
    const westEdge = Math.round(7.5 + vProgress * 5.2 + Math.sin(y * 0.25) * 0.9);
    // Vách núi Đông đối xứng: hẹp ở Bắc (x: 64..71), rộng dần về Nam (x: 58..71)
    const eastEdge = Math.round(64.5 - vProgress * 5.2 + Math.cos(y * 0.25) * 0.9);

    for (let x = 0; x < w; x++) {
      // Bờ Nam uốn trăng khuyết ôm Đáy Hẻm Vịnh (tâm x=36 -> y=37, hai vai vươn lên y=34)
      const southArch = 37.5 - Math.pow((x - 36) / 22.0, 2) * 2.4 + Math.sin(x * 0.22) * 0.45;
      const inWestRidge = x <= westEdge && y >= 2;
      const inEastRidge = x >= eastEdge && y >= 2;
      const inSouthValley = y >= Math.round(southArch);

      if (!inWestRidge && !inEastRidge && !inSouthValley) continue;

      const r = rnd();
      const onOuterCliff = x <= 4 || x >= w - 5 || y >= h - 3;
      const nearWater =
        (inWestRidge && !inSouthValley && x >= westEdge - 1) ||
        (inEastRidge && !inSouthValley && x <= eastEdge + 1) ||
        (inSouthValley && y <= Math.round(southArch) + 1);

      let tile: number;
      if (onOuterCliff) {
        tile = r < 0.45 ? TILE.ROCK : r < 0.8 ? TILE.SNOW : TILE.SNOW2;
      } else if (nearWater) {
        tile = r < 0.56 ? TILE.SNOW2 : r < 0.86 ? TILE.ICE : TILE.SNOW;
      } else {
        tile = r < 0.58 ? TILE.SNOW : r < 0.88 ? TILE.SNOW2 : TILE.ICE2;
      }
      setTile(x, y, tile);
    }
  }

  // ---------------- 3. LÀNG CẢNG CỰC QUANG BỜ NAM (x: 16..56, y: 37..48, spawn [36, 41]) ----------------
  // Quảng trường Hoa Tuyết - La Bàn Bắc Âu (tâm tại 36.0, 40.5) nhìn thẳng Bắc lên hẻm vịnh!
  paintDisc(36.0, 40.5, 5.8, 2.8, () => TILE.PLAZA, true);
  // Đại lộ Bờ Cảng Nam (y: 38..40) nối từ Đường Vách Tây → Quảng Trường → Đường Vách Đông
  paintRibbon(
    [
      [10.0, 39.5],
      [16.0, 39.2],
      [25.0, 39.2],
      [36.0, 39.5],
      [47.0, 39.2],
      [56.0, 39.2],
      [62.0, 39.5],
    ],
    1.65,
    () => TILE.PATH,
    true,
  );
  // Đại lộ Trước Cửa Làng Tuyết (y: 45..49) uốn mềm ôm trước Lầu Suối Nóng (36, 48.5) & nối thông cửa cả 4 công trình!
  paintRibbon(
    [
      [19.0, 45.8],
      [27.0, 45.8],
      [31.5, 46.8],
      [36.0, 48.5],
      [40.5, 46.8],
      [45.0, 45.8],
      [52.0, 44.0],
      [56.0, 39.5],
    ],
    1.55,
    () => TILE.PATH,
    true,
  );
  // Hành lang rộng kết nối mượt Đại lộ Trước Cửa ↔ Quảng Trường Hoa Tuyết (chừa khoảng sân thoáng hoàn toàn quanh La Bàn 36, 40.5!)
  fill(22, 39, 24, 46, TILE.PATH);
  fill(30, 39, 33, 47, TILE.PLAZA);
  fill(39, 39, 42, 47, TILE.PLAZA);
  fill(48, 39, 50, 45, TILE.PATH);
  fill(34, 37, 38, 44, TILE.PLAZA);
  fill(39, 37, 42, 39, TILE.PLAZA);
  paintDisc(36.0, 48.5, 3.4, 1.5, () => TILE.PLAZA, true);
  reserve(18, 37, 54, 49);

  // --- VÙNG 15: ĐẠI CẦU GỖ BĂNG CẢNG NAM & ĐÔI CẦU VỊNH HƯỚNG BẮC ---
  // Đại Cầu Gỗ Tuyết Trung Tâm hướng Bắc (x: 34..38, y: 32..38) + Sàn T rộng (x: 31..41, y: 32..34)
  fill(34, 32, 38, 38, TILE.DOCK);
  fill(31, 32, 41, 34, TILE.DOCK);
  // Cầu Băng Tây Cảng Nam (x: 24..26, y: 34..38) & Cầu Băng Đông Cảng Nam (x: 46..48, y: 34..38)
  fill(24, 34, 26, 38, TILE.DOCK);
  fill(46, 34, 48, 38, TILE.DOCK);
  reserve(23, 31, 49, 38);

  // Tiểu cảnh Làng Cảng Cực Quang Bờ Nam
  placeLandProp('picnic_table', 18, 39, true);
  placeLandProp('picnic_table', 52, 39, true);
  for (const [ix, iy] of [[23, 42], [31, 42], [41, 42], [49, 42]]) {
    placeLandProp('ice_crystal', ix, iy, true);
  }
  placeLandProp('bench', 31, 39, true);
  placeLandProp('bench', 41, 39, true);
  placeLandProp('barrel', 24, 43, true);
  placeLandProp('crate', 47, 43, true);
  placeLandProp('net_rack', 31, 32, true);
  placeLandProp('crate', 41, 32, true);
  placeLandProp('barrel', 24, 35, true);
  placeLandProp('crate', 48, 35, true);

  // Đèn Cực Quang (`aurora_lantern`) lung linh dọc Cảng Nam & Đôi Cầu Băng
  for (const [lx, ly] of [
    [16, 38], [22, 38], [28, 38], [33, 38], [39, 38], [44, 38], [50, 38], [55, 38],
    [31, 34], [41, 34], [26, 34], [46, 34], [25, 47], [33, 48], [39, 48], [46, 47],
  ]) {
    placeAuroraLantern(lx, ly);
  }
  placeWaterProp('dock_post', 30, 33, false, false);
  placeWaterProp('dock_post', 42, 33, false, false);
  placeWaterProp('dock_post', 23, 34, false, false);
  placeWaterProp('dock_post', 49, 34, false, false);

  // ---------------- 4. ĐƯỜNG TUYẾT VÁCH TÂY & VÙNG 16: VỊNH CHIẾN THUYỀN VIKING (TRUNG TÂY) ----------------
  // Đường Tuyết Vách Đá Tây dẫn từ Cảng Nam (10, 39) men lên Trung Tây (9, 25) & tiếp tục lên Cực Bắc (7, 11)!
  paintRibbon(
    [
      [10.0, 39.5],
      [9.5, 33.0],
      [9.2, 25.0],
      [8.2, 18.0],
      [7.5, 11.0],
    ],
    1.5,
    () => TILE.PATH,
    true,
  );

  // Mỏm Đá Rồng Viking Trung Tây (x: 13..19, y: 22..28) nối vách Tây bằng Cầu Gỗ Tuyết (x: 9..14, y: 24..26)
  for (let y = 22; y <= 28; y++) {
    for (let x = 13; x <= 19; x++) {
      const dx = (x - 16.0) / 3.6;
      const dy = (y - 25.0) / 3.4;
      if (dx * dx + dy * dy <= 1.05) {
        const r = rnd();
        setTile(x, y, r < 0.56 ? TILE.SNOW : r < 0.84 ? TILE.SNOW2 : TILE.ICE);
      }
    }
  }
  // Nối gọn khe tuyết sát bờ Tây (tránh đọng hố nước 1 ô giữa vách Tây & Mỏm Viking!)
  fill(11, 27, 13, 28, TILE.SNOW2);
  fill(9, 24, 15, 26, TILE.DOCK);
  paintDisc(15.5, 25.5, 2.4, 2.0, () => TILE.PATH, true);
  // Sàn Gỗ Quan Sát Chiến Thuyền Viking vươn Đông (x: 16..20, y: 24..26)
  fill(16, 24, 20, 26, TILE.DOCK);
  reserve(8, 21, 21, 29);

  // Studio Chiến Thuyền Viking (`viking_ship`) đóng băng kiêu hãnh tại (24, 24) — chừa biển băng rộng 360° cho thuyền lướt vòng!
  for (let y = 20; y <= 28; y++) {
    for (let x = 21; x <= 28; x++) {
      setTile(x, y, TILE.WATER_GLACIER);
    }
  }
  placeProp('viking_ship', 24, 24, true, true);
  for (let y = 23; y <= 24; y++) {
    for (let x = 23; x <= 25; x++) {
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: 24 * T + 8, y: 23.8 * T, color: 0x38bdf8, radius: 56 });
  glows.push({ x: 24 * T + 8, y: 24.0 * T, color: 0xfb923c, radius: 40 });

  // Trại lửa Viking ấm (15, 27), tinh thể băng & đèn cực quang Vùng 16
  placeLandProp('campfire_spot', 15, 27, true);
  placeLandProp('bench', 14, 23, true);
  placeLandProp('barrel', 17, 23, true);
  placeLandProp('net_rack', 19, 24, true);
  placeLandProp('ice_crystal', 13, 27, true);
  placeAuroraLantern(12, 24);
  placeAuroraLantern(19, 26);
  placeAuroraLantern(10, 32);
  placeAuroraLantern(9, 18);
  placeWaterProp('dock_post', 20, 27, false, false);

  // ---------------- 5. ĐƯỜNG TUYẾT VÁCH ĐÔNG & VÙNG 17: ĐẢO SUỐI NÓNG ONSEN TUYẾT (TRUNG ĐÔNG) ----------------
  // Đường Tuyết Vách Đá Đông dẫn từ Cảng Nam (62, 39) men lên đầu Cầu Đá Vòm Đảo Onsen (62, 25)!
  paintRibbon(
    [
      [62.0, 39.5],
      [62.5, 32.5],
      [62.8, 25.0],
    ],
    1.5,
    () => TILE.PATH,
    true,
  );

  // Đảo Suối Nóng Onsen Tuyết Trung Đông (x: 48..58, y: 20..30) — bao quanh bởi đầm nước nóng ngọc bích bốc khói!
  for (let y = 20; y <= 30; y++) {
    for (let x = 48; x <= 58; x++) {
      const dx = (x - 53.2) / 5.4;
      const dy = (y - 25.0) / 5.0;
      const wob = Math.sin(x * 0.34 - y * 0.29) * 0.08 + Math.cos(x * 0.22 + y * 0.4) * 0.05;
      if (dx * dx + dy * dy + wob <= 1.04) {
        const inner = Math.hypot((x - 54.0) / 3.6, (y - 25.0) / 3.2);
        const r = rnd();
        const tile =
          inner < 0.78
            ? r < 0.48
              ? TILE.MOSS
              : r < 0.78
                ? TILE.STONE2
                : TILE.PETALS
            : r < 0.62
              ? TILE.SNOW
              : TILE.SNOW2;
        setTile(x, y, tile);
      }
    }
  }
  // Cầu Đá Vòm Đông nối Vách Đá Đông (x=63) sang Đảo Onsen (x=57): 7×3 ô (x: 57..63, y: 24..26)!
  fill(57, 24, 63, 26, TILE.STONE);
  reserve(56, 23, 64, 27);
  placeProp('bridge_stone_h', 60, 26, false, true);

  // Sân đá khoáng ấm áp quanh Nhà Tắm Suối Nóng Onsen (55, 24) & lối dẫn sang Bến Câu Tây (46..50, 24..26)
  paintDisc(54.2, 25.0, 3.6, 2.8, (x, y) => ((x + y) % 3 === 0 ? TILE.STONE2 : TILE.PLAZA), true);
  paintRibbon(
    [
      [57.0, 25.0],
      [53.0, 25.5],
      [49.5, 25.0],
    ],
    1.3,
    () => TILE.PATH,
    true,
  );
  // Bến Gỗ Câu Cá Đầm Nhiệt Onsen vươn về Tây (x: 46..50, y: 24..26)
  fill(46, 24, 50, 26, TILE.DOCK);
  reserve(45, 23, 59, 29);

  // Studio Nhà Tắm Suối Nóng Onsen (`onsen_pavilion`) trên sân đá khoáng ấm (55, 24)
  placeLandProp('onsen_pavilion', 55, 24, true);
  for (let y = 23; y <= 24; y++) {
    for (let x = 54; x <= 56; x++) {
      if (ok(x, y)) {
        solid[y][x] = true;
        boatSolid[y][x] = true;
        reserved[y][x] = true;
      }
    }
  }
  glows.push({ x: 55 * T + 8, y: 23.5 * T, color: 0x2dd4bf, radius: 68 });
  glows.push({ x: 55 * T + 8, y: 24.4 * T, color: 0xfb923c, radius: 58 });

  placeAuroraLantern(53, 22);
  placeAuroraLantern(57, 22);
  placeAuroraLantern(53, 27);
  placeAuroraLantern(57, 27);
  placeAuroraLantern(46, 24);
  placeAuroraLantern(62, 32);
  placeLandProp('bench', 51, 27, true);
  placeLandProp('bench', 54, 28, true);
  placeLandProp('boulder', 56, 21, true);
  placeLandProp('net_rack', 46, 26, true);
  placeWaterProp('dock_post', 45, 24, false, false);

  // ---------------- 6. CẦU GỖ BĂNG TÂY BẮC & VÙNG 18: VÒM SÔNG BĂNG CỰC BẮC (x: 24..48, y: 6..14) ----------------
  // Cầu Gỗ Băng 3 ô rộng từ Vách Tây Bắc (x: 8..25, y: 10..12) nối sang Vòm Băng Cực Bắc — chừa EO BIỂN ĐÔNG RỘNG 15 Ô (x: 49..63) cho thuyền đi vòng ra biển Bắc (y: 1..5)!
  fill(8, 10, 25, 12, TILE.DOCK);
  // Trạm dừng băng nhỏ trên cầu Tây Bắc (16.5, 11.0)
  paintDisc(16.5, 11.0, 2.5, 1.9, (x, y) => ((x + y) % 2 === 0 ? TILE.ICE : TILE.SNOW2), false);
  fill(14, 10, 19, 12, TILE.PATH);
  placeAuroraLantern(16, 9);
  reserve(8, 9, 26, 13);

  // Vòm Sông Băng & Thềm Pha Lê Vĩnh Cửu Cực Bắc (x: 24..48, y: 6..14) — mở vịnh vực sâu pha lê về hướng Nam!
  for (let y = 6; y <= 14; y++) {
    for (let x = 24; x <= 48; x++) {
      const dx = (x - 36.0) / 12.2;
      const dy = (y - 9.8) / 4.2;
      // Vịnh vực băng lõm cong hướng Nam nhìn thẳng xuống lòng Hẻm Vịnh Chữ V!
      const abyssCove =
        y > 10.6 ? Math.exp(-Math.pow((x - 36.0) / 4.8, 2)) * (y - 10.6) * 0.42 : 0;
      const wob = Math.sin(x * 0.34 + y * 0.31) * 0.08;
      if (dx * dx + dy * dy + abyssCove + wob <= 1.04) {
        const inner = Math.hypot((x - 36.0) / 8.0, (y - 9.2) / 2.8);
        const r = rnd();
        const tile =
          inner < 0.72
            ? r < 0.48
              ? TILE.ICE
              : r < 0.8
                ? TILE.ICE2
                : TILE.STONE2
            : r < 0.54
              ? TILE.SNOW2
              : TILE.ICE;
        setTile(x, y, tile);
      }
    }
  }
  // Đôi sừng thềm băng ôm gọn Vực Thẳm Sông Băng Vĩnh Cửu
  paintDisc(27.5, 11.8, 3.0, 2.0, (x, y) => ((x + y) % 2 === 0 ? TILE.ICE : TILE.SNOW2), false);
  paintDisc(44.5, 11.8, 3.0, 2.0, (x, y) => ((x + y) % 2 === 0 ? TILE.ICE2 : TILE.SNOW2), false);

  // Lối đi đá pha lê chạy xuyên Vòm Băng Cực Bắc tới Bến Vực Thẳm (36, 12) & Lửa Trại Pha Lê (41, 10)
  paintRibbon(
    [
      [25.0, 11.0],
      [30.5, 9.6],
      [36.0, 9.6],
      [41.5, 10.2],
      [45.0, 11.5],
    ],
    1.35,
    () => TILE.STONE2,
    true,
  );
  paintDisc(41.5, 10.2, 2.6, 1.9, () => TILE.PLAZA, true);

  // Bến Băng Vực Thẳm hướng Nam (x: 34..38, y: 10..14) & Ban công ngắm biển Bắc (x: 35..37, y: 5..7)
  fill(34, 10, 38, 14, TILE.DOCK);
  fill(35, 5, 37, 7, TILE.DOCK);
  reserve(33, 5, 39, 15);

  // Hào quang Cực Quang Lục Bảo (#34d399) & Tinh Vân Tím (#a78bfa) rực rỡ quanh Vòm Băng Cực Bắc!
  glows.push({ x: 36.0 * T, y: 16.0 * T, color: 0xa78bfa, radius: 72 });
  glows.push({ x: 41.5 * T, y: 10.2 * T, color: 0x34d399, radius: 66 });
  glows.push({ x: 30.0 * T, y: 11.0 * T, color: 0x38bdf8, radius: 54 });
  glows.push({ x: 36.0 * T, y: 4.5 * T, color: 0x34d399, radius: 60 });

  placeLandProp('campfire_spot', 41, 10, true);
  placeLandProp('bench', 39, 9, true);
  placeLandProp('bench', 43, 10, true);
  placeLandProp('barrel', 32, 10, true);
  placeLandProp('net_rack', 38, 14, true);
  placeAuroraLantern(34, 14);
  placeAuroraLantern(28, 10);
  placeAuroraLantern(44, 10);
  placeAuroraLantern(36, 6);
  for (const [cx, cy] of [[29, 8], [33, 7], [39, 7], [44, 8], [46, 12], [26, 12]]) {
    if (ok(cx, cy) && !isWaterTile(ground[cy][cx]) && !solid[cy][cx] && ground[cy][cx] !== TILE.DOCK) {
      placeLandProp('ice_crystal', cx, cy, true);
    }
  }
  placeWaterProp('dock_post', 33, 14, false, false);
  placeWaterProp('dock_post', 39, 14, false, false);
  reserve(38, 7, 44, 13);

  // ---------------- 7. MỎM ĐÁ BĂNG NGOÀI KHƠI ----------------
  for (const [x, y] of [
    [13, 17], [15, 31], [56, 15], [58, 33], [49, 4], [20, 4],
  ]) {
    if (isWaterTile(ground[y]?.[x]) && !boatSolid[y]?.[x] && !reserved[y]?.[x]) {
      placeWaterProp('rock_lake', x, y, true, true);
    }
  }

  // ---------------- 8. CÔNG TRÌNH STUDIO ----------------
  applyStructuresAndNpcPads(AURORA_STRUCTURES, AURORA_NPCS, w, h, ground, solid, boatSolid, props, reserve);

  // ---------------- 9. RỪNG THÔNG TUYẾT TRÊN ĐÔI VÁCH NÚI CHỮ V & HOA ĐÀO SUỐI NÓNG ----------------
  for (let x = 0; x < w; x++) {
    solid[0][x] = true;
    solid[h - 1][x] = true;
    boatSolid[0][x] = true;
    boatSolid[h - 1][x] = true;
    reserved[0][x] = true;
    reserved[h - 1][x] = true;
  }
  for (let y = 0; y < h; y++) {
    solid[y][0] = true;
    solid[y][w - 1] = true;
    boatSolid[y][0] = true;
    boatSolid[y][w - 1] = true;
    reserved[y][0] = true;
    reserved[y][w - 1] = true;
  }

  // A. Rừng thông tuyết dày dặn dọc Vách Núi Tuyết Tây (x: 2..6)
  placeFoliageCluster(3.5, 8.0, 2.8, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(3.8, 17.0, 3.0, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(4.2, 26.0, 3.2, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(4.8, 35.0, 3.4, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(7.5, 44.5, 3.8, 6, () => 'snow_pine', 2.0);

  // B. Rừng thông tuyết dày dặn dọc Vách Núi Tuyết Đông (x: 65..69)
  placeFoliageCluster(68.0, 8.0, 2.8, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(67.8, 17.0, 3.0, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(67.2, 26.0, 3.2, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(66.5, 35.0, 3.4, 5, () => 'snow_pine', 1.9);
  placeFoliageCluster(63.5, 44.5, 3.8, 6, () => 'snow_pine', 2.0);

  // C. Thông tuyết ôm lưng Nam Làng Cảng Cực Quang (y: 48..49)
  placeFoliageCluster(17.0, 48.5, 3.0, 5, () => 'snow_pine', 2.0);
  placeFoliageCluster(28.0, 49.0, 2.8, 4, () => 'snow_pine', 2.0);
  placeFoliageCluster(42.0, 49.0, 2.8, 4, () => 'snow_pine', 2.0);
  placeFoliageCluster(54.0, 48.0, 3.2, 5, () => 'snow_pine', 2.0);

  // D. Hoa anh đào mùa đông & thông tuyết quanh Đảo Suối Nóng Onsen Tuyết (Vùng 17)
  placeFoliageCluster(51.5, 21.5, 2.0, 2, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'snow_pine'), 1.9);
  placeFoliageCluster(56.5, 28.5, 2.0, 2, (_x, _y, i) => (i % 2 === 0 ? 'sakura' : 'snow_pine'), 1.9);

  // E. Thông tuyết ven rìa Vòm Băng Cực Bắc (Vùng 18)
  placeFoliageCluster(27.0, 8.2, 2.2, 2, () => 'snow_pine', 2.0);
  placeFoliageCluster(45.0, 8.2, 2.2, 2, () => 'snow_pine', 2.0);

  // Điểm xuyết tự nhiên đá tuyết & tinh thể băng nhỏ trên các sườn núi tuyết
  for (let y = 3; y < h - 3; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) continue;
      const t = ground[y][x];
      if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) continue;
      const r = rnd();
      if (y <= 15 && x >= 23 && x <= 49) {
        if (r < 0.065) placeLandProp('rock_snow', x, y, true);
      } else if (x >= 48 && x <= 59 && y >= 19 && y <= 31) {
        if (r < 0.07) placeLandProp('tuft', x, y, false);
      } else {
        if (r < 0.032) placeFoliage('snow_pine', x, y, 2.6);
        else if (r < 0.075) placeLandProp('rock_snow', x, y, true);
      }
    }
  }

  // Bảo đảm tuyệt đối spawn, cửa công trình, NPC, bến phà & Waypoints thông thoáng 100%
  const auroraWaypoints = WAYPOINTS.filter((wp) => wp.map === 'aurora_fjord');
  const auroraFerry: FerrySpot = {
    x: 40.5,
    y: 36.5,
    toMap: 'lake',
    toSpawn: [35, 11],
    label: '⛵ Quay về Vịnh Thanh Bình',
  };
  const clearPoints: [number, number][] = [
    AURORA_INFO.spawn,
    [auroraFerry.x, auroraFerry.y],
    ...AURORA_STRUCTURES.map((s) => s.door),
    ...auroraWaypoints.map((wp): [number, number] => [wp.x, wp.y]),
    ...AURORA_NPCS.map((n): [number, number] => [n.x, n.y]),
  ];
  for (const [cx, cy] of clearPoints) {
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) {
      solid[ty][tx] = false;
    }
  }

  const water: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isWaterTile(ground[y][x])) {
        solid[y][x] = true;
        water.push([x, y]);
      }
    }
  }

  return {
    info: AURORA_INFO,
    ground,
    solid,
    boatSolid,
    props,
    water,
    glows,
    structures: AURORA_STRUCTURES,
    npcs: AURORA_NPCS,
    lakeLife: AURORA_LIFE,
    lamps,
    waypoints: auroraWaypoints,
    signs: AURORA_SIGNS,
    districts: DISTRICTS.filter((d) => d.m === 'aurora_fjord').map(({ m: _m, ...rest }) => rest),
    lighthouse: { x: -99, y: -99 },
    hasLighthouse: false,
    waterfall: { x: -99, y: -99 },
    hasWaterfall: false,
    ferry: auroraFerry,
  };
}

// ============================================================
// MAP #5: ĐẢO ẢO ẢNH HOÀNG HÔN (`sunset_mirage` — 72×52 · Thế Giới Khung Giờ)
// ĐÔI ĐẢO CỒN CÁT TRĂNG KHUYẾT VÀNG HỒNG + CẦU GỖ GƯƠNG NƯỚC CHÉO XUYÊN TÂM!
// - Tây Nam: Bến Gương Vàng (x: 5..26, y: 24..46, spawn [18, 36]) + bến phà Bắc (18.5, 25.2)
// - Nam Trung Tâm (V19): Biển Gương Hoàng Hôn (wp [35.0, 38.0]) — cồn cát gương & cầu chữ T
// - Trung Tâm: Cầu gỗ chéo uốn qua trụ nắng phản chiếu + Trạm Ngắm Gương Trời (36, 26)
// - Đông Bắc (V20): Cổng Mặt Trời Chìm (wp [52.0, 18.5]) — đảo Vầng Dương ôm cổng Torii chìm (52, 13)
// ============================================================

const SUNSET_STRUCTURES: Structure[] = [
  {
    id: 'sunsetshop',
    m: 'sunset_mirage',
    tex: 'b_lantern_shop',
    tx: 12.0,
    ty: 26.2,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🌅 Tiệm Mồi Gương Vàng Ông Năm',
    panel: 'fishing',
    door: [14.0, 30.3],
    windows: [
      { x: 12.6, y: 28.2, w: 0.55, h: 0.44 },
      { x: 14.85, y: 28.2, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'questboard',
    m: 'sunset_mirage',
    tex: 'b_quest',
    tx: 11.5,
    ty: 33.5,
    tw: 2,
    th: 2.0,
    solidRows: 1,
    label: '📋 Bảng Nhiệm Vụ Hoàng Hôn',
    panel: 'quests',
    door: [12.5, 36.2],
  },
  {
    id: 'sunsetvilla',
    m: 'sunset_mirage',
    tex: 'b_resort_villa',
    tx: 14.5,
    ty: 39.8,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '👗 Biệt Thự Hoàng Hôn Cô Linh',
    panel: 'wardrobe',
    door: [16.5, 43.9],
    windows: [
      { x: 15.1, y: 41.8, w: 0.55, h: 0.44 },
      { x: 17.35, y: 41.8, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'sunsetrank',
    m: 'sunset_mirage',
    tex: 'b_pearlshrine',
    tx: 56,
    ty: 11.0,
    tw: 4,
    th: 3.0,
    solidRows: 2,
    label: '🏆 Đền Vinh Danh Vầng Dương',
    panel: 'fishrank',
    door: [58.0, 14.6],
  },
  {
    id: 'sunset_fishmarket',
    m: 'sunset_mirage',
    tex: 'b_market',
    tx: 53.0,
    ty: 19.2,
    tw: 3.8,
    th: 2.8,
    solidRows: 2,
    label: '🐟 Chợ Cá Biển Gương · Thu Mua Cá',
    panel: 'fishmarket',
    door: [54.9, 22.6],
  },
];

const SUNSET_NPCS: NpcSpot[] = [
  { id: 'fisher', x: 16.5, y: 30.3 },
  { id: 'boatman', x: 20.5, y: 32.8 },
  { id: 'questkeeper', x: 14.1, y: 36.2 },
  { id: 'stylist', x: 19.0, y: 43.9 },
  { id: 'rankmaster', x: 55.4, y: 14.6 },
  { id: 'fishmonger', x: 57.2, y: 22.6 },
];

const SUNSET_LIFE: LakeLife = {
  moored: [
    { x: 21.3, y: 25.4 }, // Sát Bến Phà Bắc Bến Gương Vàng
    { x: 25.0, y: 35.8 }, // Vịnh nhỏ giữa 2 cầu Bến Gương Vàng
    { x: 31.4, y: 24.4, flip: true }, // Mặt Tây Trạm Ngắm Gương Trời
    { x: 40.4, y: 26.2 }, // Mặt Đông Trạm Ngắm Gương Trời
    { x: 43.3, y: 38.0 }, // Đầu Đông Cầu Biển Gương Hoàng Hôn (V19)
    { x: 48.2, y: 16.2, flip: true }, // Sát Cầu Nghi Lễ Cổng Mặt Trời Chìm (V20)
  ],
  routes: [
    // Thuyền nan lướt êm qua vịnh gương Tây Bắc
    {
      tex: 'boat_row',
      pts: [
        [10.0, 14.0],
        [20.0, 11.0],
        [31.0, 14.0],
        [28.0, 20.5],
        [16.0, 20.0],
      ],
      loop: true,
      ms: 38000,
    },
    // Thuyền buồm đón gió chiều dọc biển gương Đông Nam
    {
      tex: 'boat_sail',
      pts: [
        [46.0, 32.0],
        [58.0, 31.0],
        [63.0, 41.0],
        [51.0, 45.5],
        [43.0, 42.0],
      ],
      loop: true,
      ms: 48000,
    },
    // Đàn vịt con bơi dưới ánh hoàng hôn phía Nam vịnh V19
    {
      tex: 'duck',
      trail: 'duckling',
      n: 3,
      pts: [
        [27.0, 44.5],
        [32.0, 46.8],
        [39.5, 46.2],
        [33.5, 44.2],
      ],
      loop: true,
      ms: 28000,
    },
  ],
};

const SUNSET_SIGNS: { x: number; y: number; text: string }[] = [
  {
    x: 16.0,
    y: 34.0,
    text: '🪧 [Bến Gương Vàng · Thế Giới Khung Giờ] Đi thẳng Đông qua Cầu Biển Gương tới Vùng 19, hoặc bước dọc Đại Cầu Chéo xuyên trụ nắng hoàng hôn tới Cổng Mặt Trời Chìm (Vùng 20)!',
  },
  {
    x: 33.0,
    y: 37.0,
    text: '🪧 [Vùng 19: Biển Gương Hoàng Hôn] Mặt biển phẳng như gương soi mây chiều vàng hồng · Dễ gặp đột biến 🌅 Nhật Thực (×2.5 giá) & cá quý độc quyền!',
  },
  {
    x: 36.0,
    y: 25.0,
    text: '🪧 [Trạm Ngắm Gương Trời] Giao điểm giữa hai cồn cát trăng khuyết — đứng giữa trụ nắng phản chiếu và ngắm biển hoàng hôn vô tận!',
  },
  {
    x: 50.5,
    y: 19.5,
    text: '🪧 [Vùng 20: Cổng Mặt Trời Chìm] Cổng Nhật Thực vàng hồng nửa chìm giữa thảm đá khảm cổ · Thánh địa của Thần Ngư Hoàng Hôn độc bản!',
  },
];

function sunsetWaterBiomeFor(x: number, y: number): number {
  const wave = Math.sin(x * 0.14 + y * 0.12) * 1.5 + Math.cos(x * 0.1 - y * 0.16) * 0.9;
  // Quanh Cổng Mặt Trời Chìm (V20)
  const gateDist = Math.hypot((x - 52.0) / 1.15, y - 14.0);
  if (gateDist < 7.5) return TILE.WATER_LOTUS;
  if (x + (52 - y) * 0.6 + wave >= 60) return TILE.WATER_CORAL;
  // Vùng biển tím hoàng hôn sâu ở 2 góc viễn dương
  if ((x < 11 && y < 14) || (x > 61 && y > 39)) return TILE.WATER_MIST;
  if (y + wave * 0.5 < 10 || y + wave * 0.5 > 45) return TILE.WATER_DEEP;
  return TILE.WATER_CORAL;
}

/** Dựng bản đồ Map #5: Đảo Ảo Ảnh Hoàng Hôn (`sunset_mirage` — 72×52) */
function buildSunsetMirageMap(): MapData {
  const rnd = mulberry32(20260819);
  const w = MAP_W;
  const h = MAP_H;

  const ground: number[][] = [];
  const solid: boolean[][] = [];
  const boatSolid: boolean[][] = [];
  const reserved: boolean[][] = [];

  for (let y = 0; y < h; y++) {
    ground.push(new Array(w).fill(TILE.WATER_CORAL));
    solid.push(new Array(w).fill(true));
    boatSolid.push(new Array(w).fill(false));
    reserved.push(new Array(w).fill(false));
  }

  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.floor(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.floor(x1)); x++) {
        fn(x, y);
      }
    }
  };
  const reserve = (x0: number, y0: number, x1: number, y1: number) =>
    each(x0, y0, x1, y1, (x, y) => {
      reserved[y][x] = true;
    });
  const setTile = (x: number, y: number, tile: number) => {
    if (!ok(x, y)) return;
    ground[y][x] = tile;
    const isW = isWaterTile(tile);
    solid[y][x] = isW;
    boatSolid[y][x] = !isW;
  };
  const fill = (x0: number, y0: number, x1: number, y1: number, tile: number) =>
    each(x0, y0, x1, y1, (x, y) => setTile(x, y, tile));
  const paintDisc = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tileFn: (x: number, y: number) => number,
    doReserve = false,
  ) => {
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        setTile(x, y, tileFn(x, y));
        if (doReserve) reserved[y][x] = true;
      }
    });
  };
  const paintRibbon = (
    pts: [number, number][],
    radius: number,
    tileFn: (x: number, y: number) => number,
    landOnly = true,
  ) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const cx = x0 + (x1 - x0) * k;
        const cy = y0 + (y1 - y0) * k;
        each(cx - radius - 1, cy - radius - 1, cx + radius + 1, cy + radius + 1, (x, y) => {
          if (Math.hypot(x - cx, y - cy) <= radius) {
            if (landOnly && isWaterTile(ground[y][x])) return;
            setTile(x, y, tileFn(x, y));
            reserved[y][x] = true;
          }
        });
      }
    }
  };

  const props: Prop[] = [];
  const glows: MapData['glows'] = [];
  const lamps: [number, number][] = [];
  const treePositions: [number, number][] = [];

  const placeProp = (tex: string, xIn: number, yIn: number, isSolid = true, blockBoat = isSolid) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y)) return;
    props.push({ tex, x: x * T + 8, y: y * T + 16 });
    if (isSolid) solid[y][x] = true;
    if (blockBoat) boatSolid[y][x] = true;
    reserved[y][x] = true;
    const gl = GLOW_COLORS[tex];
    if (gl) glows.push({ x: x * T + 8, y: y * T + 4, color: gl.color, radius: gl.radius });
  };
  const placeLandProp = (tex: string, xIn: number, yIn: number, isSolid = true) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, true);
  };
  const placeWaterProp = (tex: string, xIn: number, yIn: number, isSolid = false, blockBoat = false) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || !isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, blockBoat);
  };
  const placeSunsetLantern = (xIn: number, yIn: number) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp('silk_lantern', x, y, true, true);
    lamps.push([x, y]);
    glows.push({ x: x * T + 8, y: y * T + 2, color: 0xfba97c, radius: 46 });
  };
  const placeFoliage = (tex: string, x: number, y: number, minDist = 2.2): boolean => {
    if (!ok(x, y) || reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) return false;
    const t = ground[y][x];
    if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) return false;
    for (const [tx, ty] of treePositions) {
      if (Math.hypot(tx - x, ty - y) < minDist) return false;
    }
    placeLandProp(tex, x, y, true);
    treePositions.push([x, y]);
    return true;
  };
  const placeFoliageCluster = (
    cx: number,
    cy: number,
    radius: number,
    count: number,
    speciesFn: (i: number) => string,
    minDist = 2.15,
  ) => {
    let placed = 0;
    for (let tries = 0; tries < count * 18 && placed < count; tries++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.65) * radius;
      const tx = Math.round(cx + Math.cos(ang) * dist);
      const ty = Math.round(cy + Math.sin(ang) * dist);
      if (tx <= 2 || ty <= 2 || tx >= w - 3 || ty >= h - 3) continue;
      if (placeFoliage(speciesFn(placed), tx, ty, minDist)) placed++;
    }
  };

  // ---------------- 1. BIỂN GƯƠNG HOÀNG HÔN MỞ RỘNG 360° ----------------
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setTile(x, y, sunsetWaterBiomeFor(x, y));
    }
  }

  // ---------------- 2. ĐẢO TRĂNG KHUYẾT TÂY: BẾN GƯƠNG VÀNG (x: 5..25, y: 24..46, spawn [18, 36]) ----------------
  const sandTile = (x: number, y: number) => {
    const r = rnd();
    const edgeWave = Math.sin(x * 0.45 + y * 0.35);
    if (r < 0.14 && edgeWave > 0.35) return TILE.PETALS;
    return r < 0.58 ? TILE.SAND : TILE.SAND2;
  };
  for (let y = 23; y <= 47; y++) {
    for (let x = 4; x <= 26; x++) {
      const dCore = Math.hypot((x - 14.8) / 9.8, (y - 35.6) / 9.4);
      const dNorth = Math.hypot((x - 13.5) / 6.2, (y - 28.0) / 4.2);
      const dSouth = Math.hypot((x - 17.6) / 7.8, (y - 42.2) / 4.4);
      const wob = Math.sin(x * 0.32 + y * 0.28) * 0.06 + Math.cos(x * 0.25 - y * 0.38) * 0.04;
      if (Math.min(dCore, dNorth, dSouth) + wob <= 1.0) {
        setTile(x, y, sandTile(x, y));
      }
    }
  }
  // Vịnh nhỏ trăng khuyết lõm nhẹ mép Đông giữa 2 đầu cầu cho dáng đảo uyển chuyển
  for (let y = 34; y <= 36; y++) {
    for (let x = 23; x <= 26; x++) {
      if (Math.hypot((x - 25.5) / 2.2, (y - 35.0) / 1.4) <= 1.0) {
        setTile(x, y, TILE.WATER_CORAL);
      }
    }
  }

  // Quảng trường La Bàn Mặt Trời tại (18.0, 35.5) & lối lát đá kem nối cửa cả 4 công trình + 3 bến cầu
  paintDisc(18.0, 35.5, 4.4, 3.0, () => TILE.PLAZA, true);
  paintRibbon(
    [
      [13.0, 30.8],
      [15.5, 32.5],
      [18.0, 35.5],
      [18.5, 29.0],
    ],
    1.45,
    () => TILE.PATH,
    true,
  );
  paintRibbon(
    [
      [9.5, 34.5],
      [13.5, 35.5],
      [18.0, 35.5],
      [22.5, 33.0],
    ],
    1.35,
    () => TILE.PATH,
    true,
  );
  paintRibbon(
    [
      [10.0, 40.3],
      [13.5, 39.2],
      [18.0, 37.5],
      [23.5, 38.0],
    ],
    1.35,
    () => TILE.PATH,
    true,
  );
  paintRibbon(
    [
      [10.0, 40.5],
      [12.5, 44.0],
      [16.5, 44.3],
      [20.2, 43.2],
      [21.0, 38.5],
    ],
    1.3,
    () => TILE.PATH,
    true,
  );
  reserve(7, 26, 23, 45);

  // Bến Phà Bắc quay về Vịnh Thanh Bình (x: 17..20, y: 24..29)
  fill(17, 24, 20, 29, TILE.DOCK);
  reserve(16, 23, 21, 30);

  // Chòi Trà Hoàng Hôn studio (`pavilion` -> w_teahouse) trên mũi cát Đông Nam Bến Gương Vàng (22, 42)
  paintDisc(22.0, 42.0, 2.5, 2.0, () => TILE.PLAZA, true);
  placeLandProp('pavilion', 22, 42, true);
  for (let y = 41; y <= 42; y++) {
    for (let x = 21; x <= 23; x++) {
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: 22 * T + 8, y: 41.2 * T, color: 0xfdba74, radius: 56 });

  // Tiểu cảnh & đèn lồng lụa vàng hồng Bến Gương Vàng
  placeLandProp('bench', 15, 35, true);
  placeLandProp('bench', 20, 36, true);
  placeLandProp('picnic_table', 12, 37, true);
  placeLandProp('barrel', 16, 29, true);
  placeLandProp('crate', 20, 30, true);
  placeLandProp('flower_trellis', 12, 42, true);
  for (const [lx, ly] of [
    [10, 30], [16, 30], [14, 33], [21, 32], [11, 39], [14, 44], [20, 44], [17, 25], [20, 25],
  ]) {
    placeSunsetLantern(lx, ly);
  }
  for (const [cx, cy] of [[6, 31], [7, 41], [19, 45]]) {
    placeLandProp('sunset_crystal', cx, cy, true);
  }

  // ---------------- 3. VÙNG 19: BIỂN GƯƠNG HOÀNG HÔN (Cồn cát & Cầu chữ T Nam Trung Tâm, wp [35, 38]) ----------------
  // Cầu gỗ gương nước nối Bến Gương Vàng (x=22) thẳng Đông tới cồn cát V19 (x=34)
  fill(22, 37, 34, 39, TILE.DOCK);
  // Cồn cát vàng hồng tròn duyên dáng giữa đầm gương (tâm 35.5, 38.0)
  for (let y = 34; y <= 42; y++) {
    for (let x = 31; x <= 40; x++) {
      const d = Math.hypot((x - 35.5) / 4.2, (y - 38.0) / 3.1);
      const wob = Math.sin(x * 0.48 - y * 0.42) * 0.06;
      if (d + wob <= 1.0) setTile(x, y, sandTile(x, y));
    }
  }
  paintDisc(35.5, 38.0, 2.5, 1.9, () => TILE.PLAZA, true);
  // Đôi nhánh sàn câu chữ T vươn Đông (38..42, 37..39) & Nam (34..37, 39..43)
  fill(38, 37, 42, 39, TILE.DOCK);
  fill(34, 39, 37, 43, TILE.DOCK);
  reserve(22, 34, 43, 44);

  placeLandProp('campfire_spot', 36, 36, true);
  placeLandProp('bench', 33, 36, true);
  placeLandProp('net_rack', 41, 37, true);
  placeLandProp('barrel', 34, 42, true);
  placeLandProp('sunset_crystal', 38, 35, true);
  placeSunsetLantern(26, 37);
  placeSunsetLantern(30, 39);
  placeSunsetLantern(37, 42);
  placeSunsetLantern(41, 39);
  placeWaterProp('dock_post', 43, 37, false, false);
  placeWaterProp('dock_post', 35, 44, false, false);

  // ---------------- 4. ĐẠI CẦU GỖ CHÉO XUYÊN BIỂN GƯƠNG + TRẠM NGẮM GƯƠNG TRỜI (36, 26) ----------------
  // Các nhịp sàn gỗ chồng lấn rộng rãi (3 ô), bước chéo cực mượt không kẹt góc!
  const diagSteps: [number, number, number, number][] = [
    [22, 32, 26, 34],
    [25, 30, 29, 32],
    [28, 28, 32, 30],
    [31, 26, 35, 28],
    [33, 24, 39, 28], // Trạm Ngắm Gương Trời trung tâm (36, 26)!
    [38, 23, 42, 25],
    [41, 21, 45, 23],
    [44, 20, 48, 22],
  ];
  for (const [x0, y0, x1, y1] of diagSteps) {
    fill(x0, y0, x1, y1, TILE.DOCK);
    reserve(x0 - 1, y0 - 1, x1 + 1, y1 + 1);
  }
  placeSunsetLantern(26, 32);
  placeSunsetLantern(33, 24);
  placeSunsetLantern(39, 24);
  placeSunsetLantern(33, 28);
  placeSunsetLantern(39, 28);
  placeSunsetLantern(44, 22);
  placeLandProp('bench', 35, 24, true);
  glows.push({ x: 36 * T + 8, y: 26 * T + 8, color: 0xfde68a, radius: 74 });

  // Hoa đăng nổi & sen hồng rải thơ mộng dọc 2 bên cầu chéo và đầm gương
  for (const [rx, ry] of [
    [29, 33], [32, 31], [27, 26], [30, 23], [41, 28], [44, 26],
    [38, 20], [42, 18], [28, 41], [31, 42], [40, 34], [46, 12],
    [57, 13], [49, 10], [55, 10], [22, 22], [15, 22],
  ]) {
    placeWaterProp('river_lantern', rx, ry, false, false);
  }
  for (const [lx, ly] of [
    [25, 41], [27, 35], [42, 35], [43, 41], [47, 14], [55, 15],
  ]) {
    placeWaterProp('lotus', lx, ly, false, false);
  }

  // ---------------- 5. VÙNG 20: ĐẢO VẦNG DƯƠNG & CỔNG MẶT TRỜI CHÌM (Đông Bắc, wp [52, 18.5]) ----------------
  for (let y = 7; y <= 26; y++) {
    for (let x = 44; x <= 66; x++) {
      const dSouthWing = Math.hypot((x - 51.0) / 7.2, (y - 21.5) / 3.8);
      const dEastHorn = Math.hypot((x - 60.0) / 5.4, (y - 16.8) / 6.8);
      const dNorthTip = Math.hypot((x - 58.2) / 4.2, (y - 10.6) / 2.6);
      const wob = Math.sin(x * 0.34 - y * 0.3) * 0.06;
      if (Math.min(dSouthWing, dEastHorn, dNorthTip) + wob <= 1.0) {
        setTile(x, y, sandTile(x, y));
      }
    }
  }
  // Khoét sạch vịnh gương Cổng Mặt Trời Chìm (x: 48..55, y: 8..16) mở về Tây Bắc!
  for (let y = 7; y <= 16; y++) {
    for (let x = 46; x <= 55; x++) {
      if (Math.hypot((x - 51.5) / 4.6, (y - 12.8) / 4.2) <= 1.05) {
        setTile(x, y, TILE.WATER_LOTUS);
      }
    }
  }

  // Lối đi đá ngà uốn cong quanh Đảo Vầng Dương nối Cầu Chéo → Cầu Nghi Lễ V20 → Cổ Tự Mặt Trời (60, 16)
  paintRibbon(
    [
      [47.5, 21.0],
      [52.0, 21.2],
      [57.0, 21.0],
      [60.0, 18.5],
      [59.5, 13.0],
    ],
    1.4,
    () => TILE.PATH,
    true,
  );
  paintDisc(60.0, 16.5, 3.2, 2.6, () => TILE.PLAZA, true);
  // Cầu Nghi Lễ V20 nhìn thẳng lên Cổng Mặt Trời Chìm (x: 50..54, y: 16..21) & nhánh câu Tây (45..47, 16..20)
  fill(50, 16, 54, 21, TILE.DOCK);
  fill(45, 16, 47, 20, TILE.DOCK);
  reserve(44, 15, 63, 24);

  // KỲ QUAN CHÍNH V20: Cổng Mặt Trời Chìm (`sun_gate_arch`) đứng uy nghi giữa mặt nước khảm vàng tại (52, 13)!
  placeWaterProp('sun_gate_arch', 52, 13, true, true);
  for (let x = 50; x <= 54; x++) {
    solid[12][x] = true;
    solid[13][x] = true;
    boatSolid[12][x] = true;
    boatSolid[13][x] = true;
    reserved[12][x] = true;
    reserved[13][x] = true;
  }
  glows.push({ x: 52 * T + 8, y: 12.6 * T, color: 0xfde047, radius: 92 });
  glows.push({ x: 52 * T + 8, y: 14.0 * T, color: 0xf472b6, radius: 68 });

  // Cổ Tự Hoàng Hôn studio (`pagoda_shrine` -> w_pagoda_shrine) trên sườn Đông Đảo Vầng Dương (60, 16)
  placeLandProp('pagoda_shrine', 60, 16, true);
  for (let y = 15; y <= 16; y++) {
    for (let x = 59; x <= 61; x++) {
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: 60 * T + 8, y: 15.2 * T, color: 0xfb923c, radius: 66 });

  placeSunsetLantern(50, 17);
  placeSunsetLantern(54, 17);
  placeSunsetLantern(45, 17);
  placeSunsetLantern(57, 19);
  placeSunsetLantern(62, 19);
  placeSunsetLantern(58, 12);
  placeLandProp('bench', 56, 22, true);
  placeLandProp('campfire_spot', 57, 23, true);
  placeLandProp('net_rack', 54, 16, true);
  placeLandProp('sunset_crystal', 49, 23, true);
  placeLandProp('sunset_crystal', 63, 14, true);
  placeLandProp('sunset_crystal', 57, 10, true);
  placeWaterProp('dock_post', 49, 16, false, false);
  placeWaterProp('dock_post', 55, 16, false, false);

  // ---------------- 6. MỎM ĐÁ NGOÀI KHƠI & CÔNG TRÌNH STUDIO ----------------
  for (const [rx, ry] of [
    [9, 9], [36, 7], [65, 29], [14, 48], [62, 46],
  ]) {
    if (isWaterTile(ground[ry]?.[rx]) && !boatSolid[ry]?.[rx]) {
      placeWaterProp('rock_lake', rx, ry, true, true);
    }
  }

  applyStructuresAndNpcPads(SUNSET_STRUCTURES, SUNSET_NPCS, w, h, ground, solid, boatSolid, props, reserve);

  // ---------------- 7. VIỀN BẢN ĐỒ & THẢM CÂY DỪA + HOA ANH ĐÀO HOÀNG HÔN ----------------
  for (let x = 0; x < w; x++) {
    solid[0][x] = solid[h - 1][x] = true;
    boatSolid[0][x] = boatSolid[h - 1][x] = true;
    reserved[0][x] = reserved[h - 1][x] = true;
  }
  for (let y = 0; y < h; y++) {
    solid[y][0] = solid[y][w - 1] = true;
    boatSolid[y][0] = boatSolid[y][w - 1] = true;
    reserved[y][0] = reserved[y][w - 1] = true;
  }

  placeFoliageCluster(8.5, 27.5, 3.0, 4, (i) => (i % 2 === 0 ? 'palm' : 'sakura'), 2.1);
  placeFoliageCluster(6.5, 35.5, 2.8, 4, (i) => (i % 2 === 0 ? 'sakura' : 'palm'), 2.1);
  placeFoliageCluster(10.5, 43.5, 2.8, 3, (i) => (i % 2 === 0 ? 'palm' : 'sakura'), 2.1);
  placeFoliageCluster(23.5, 44.0, 2.2, 2, () => 'palm', 2.0);
  placeFoliageCluster(63.2, 18.0, 2.8, 4, (i) => (i % 2 === 0 ? 'sakura' : 'palm'), 2.0);
  placeFoliageCluster(60.2, 10.5, 2.4, 3, (i) => (i % 2 === 0 ? 'palm' : 'sakura'), 2.0);
  placeFoliageCluster(47.2, 23.6, 2.2, 2, () => 'sakura', 2.0);

  // Vỏ sò, sao biển & bụi hoa pastel rải nhẹ trên bãi cát vàng hồng
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) continue;
      const t = ground[y][x];
      if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) continue;
      const r = rnd();
      if (r < 0.05) placeLandProp('shell', x, y, false);
      else if (r < 0.085) placeLandProp('starfish', x, y, false);
      else if (r < 0.115) placeLandProp('flower_patch', x, y, false);
    }
  }

  const sunsetWaypoints = WAYPOINTS.filter((wp) => wp.map === 'sunset_mirage');
  const sunsetFerry: FerrySpot = {
    x: 18.5,
    y: 25.2,
    toMap: 'lake',
    toSpawn: [35, 11],
    label: '⛵ Quay về Vịnh Thanh Bình',
  };
  for (const [cx, cy] of [
    SUNSET_INFO.spawn,
    [sunsetFerry.x, sunsetFerry.y] as [number, number],
    ...SUNSET_STRUCTURES.map((s) => s.door),
    ...sunsetWaypoints.map((wp): [number, number] => [wp.x, wp.y]),
    ...SUNSET_NPCS.map((n): [number, number] => [n.x, n.y]),
  ]) {
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) solid[ty][tx] = false;
  }

  const water: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isWaterTile(ground[y][x])) {
        solid[y][x] = true;
        water.push([x, y]);
      }
    }
  }

  return {
    info: SUNSET_INFO,
    ground,
    solid,
    boatSolid,
    props,
    water,
    glows,
    structures: SUNSET_STRUCTURES,
    npcs: SUNSET_NPCS,
    lakeLife: SUNSET_LIFE,
    lamps,
    waypoints: sunsetWaypoints,
    signs: SUNSET_SIGNS,
    districts: DISTRICTS.filter((d) => d.m === 'sunset_mirage').map(({ m: _m, ...rest }) => rest),
    lighthouse: { x: -99, y: -99 },
    hasLighthouse: false,
    waterfall: { x: -99, y: -99 },
    hasWaterfall: false,
    ferry: sunsetFerry,
  };
}

// ============================================================
// MAP #6: ĐẦM TINH VÂN SAO BĂNG (`starfall_abyss` — 72×52 · Thế Giới Khung Giờ)
// QUẦN ĐẢO THIÊN THẠCH OBSIDIAN–PHA LÊ DẠNG CHÒM SAO ĐỐI XỨNG!
// - Nam: Bến Đài Thiên Văn (x: 19..53, y: 36..48, spawn [36, 40]) + bến phà Đông (46.5, 36.2)
// - Trung Tâm (V21): Đảo Thiên Hà Trôi hình tròn (wp [36.0, 27.0]) + Đôi Đảo Sao Rơi Tây (14.5, 25.5) & Đông (57.5, 25.5)
// - Cực Bắc (V22): Vành Miệng Thiên Thạch & Cầu Hố Đen Pha Lê Sao Băng (wp [36.0, 12.5]) nhìn thẳng ra lõi sao băng (36, 7)
// ============================================================

const STARFALL_STRUCTURES: Structure[] = [
  {
    id: 'starfallshop',
    m: 'starfall_abyss',
    tex: 'b_aurora_lodge',
    tx: 22,
    ty: 41.5,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '🌠 Tiệm Mồi Sao Băng Ông Năm',
    panel: 'fishing',
    door: [24.0, 45.6],
    windows: [
      { x: 22.6, y: 43.5, w: 0.55, h: 0.44 },
      { x: 24.85, y: 43.5, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'questboard',
    m: 'starfall_abyss',
    tex: 'b_quest',
    tx: 29.0,
    ty: 42.0,
    tw: 2,
    th: 2.0,
    solidRows: 1,
    label: '📋 Bảng Nhiệm Vụ Sao Băng',
    panel: 'quests',
    door: [30.0, 44.8],
  },
  {
    id: 'starfall_fishmarket',
    m: 'starfall_abyss',
    tex: 'b_market',
    tx: 38.5,
    ty: 41.8,
    tw: 3.8,
    th: 2.8,
    solidRows: 2,
    label: '🐟 Chợ Cá Sao Băng · Thu Mua Cá',
    panel: 'fishmarket',
    door: [40.4, 45.2],
  },
  {
    id: 'starfallboutique',
    m: 'starfall_abyss',
    tex: 'b_ice_boutique',
    tx: 46,
    ty: 41.5,
    tw: 4,
    th: 3.5,
    solidRows: 3,
    label: '💎 Tiệm Lụa Ngân Hà Cô Linh',
    panel: 'wardrobe',
    door: [48.0, 45.6],
    windows: [
      { x: 46.6, y: 43.5, w: 0.55, h: 0.44 },
      { x: 48.85, y: 43.5, w: 0.55, h: 0.44 },
    ],
  },
  {
    id: 'starfallrank',
    m: 'starfall_abyss',
    tex: 'b_onsen_pavilion',
    tx: 32,
    ty: 24.2,
    tw: 4,
    th: 2.8,
    solidRows: 1,
    label: '🏆 Điện Vinh Danh Tinh Tú',
    panel: 'fishrank',
    door: [34.0, 27.6],
  },
];

const STARFALL_NPCS: NpcSpot[] = [
  { id: 'fisher', x: 26.5, y: 45.6 },
  { id: 'questkeeper', x: 31.6, y: 44.8 },
  { id: 'boatman', x: 39.2, y: 38.0 },
  { id: 'fishmonger', x: 42.8, y: 45.2 },
  { id: 'stylist', x: 50.4, y: 45.6 },
  { id: 'rankmaster', x: 36.8, y: 28.5 },
];

const STARFALL_LIFE: LakeLife = {
  moored: [
    { x: 32.8, y: 34.2, flip: true }, // Mặt Tây Cầu Ánh Sao Nam
    { x: 39.4, y: 34.2 }, // Mặt Đông Cầu Ánh Sao Nam
    { x: 49.4, y: 36.2 }, // Sát Bến Phà Đài Thiên Văn
    { x: 11.8, y: 20.8, flip: true }, // Sát Mũi Câu Đảo Sao Rơi Tây (V21)
    { x: 60.4, y: 20.8 }, // Sát Mũi Câu Đảo Sao Rơi Đông (V21)
    { x: 32.6, y: 11.5, flip: true }, // Sát Cầu Hố Đen Sao Băng (V22)
  ],
  routes: [
    // Thuyền nan ánh sao trôi dọc vịnh tinh vân phía Tây
    {
      tex: 'boat_row',
      pts: [
        [20.0, 32.0],
        [25.0, 34.5],
        [16.0, 38.0],
        [10.0, 34.0],
      ],
      loop: true,
      ms: 36000,
    },
    // Thuyền buồm lướt qua vịnh tinh vân phía Đông
    {
      tex: 'boat_sail',
      pts: [
        [49.0, 31.5],
        [60.0, 33.0],
        [64.5, 42.0],
        [56.5, 44.5],
      ],
      loop: true,
      ms: 44000,
    },
    // Chiến thuyền viễn dương tuần tra vành ngoài Hố Đen Sao Băng
    {
      tex: 'ship_galleon',
      pts: [
        [18.0, 10.0],
        [25.0, 5.0],
        [47.0, 5.0],
        [54.0, 10.0],
        [50.0, 17.5],
        [22.0, 17.5],
      ],
      loop: true,
      ms: 62000,
    },
  ],
};

const STARFALL_SIGNS: { x: number; y: number; text: string }[] = [
  {
    x: 33.2,
    y: 38.6,
    text: '🪧 [Bến Đài Thiên Văn · Thế Giới Khung Giờ] Bước qua Cầu Ánh Sao lên Đảo Thiên Hà Trôi (Vùng 21), rẽ sang đôi Đảo Sao Rơi, hoặc tiến thẳng Bắc tới Hố Đen Pha Lê Sao Băng (Vùng 22)!',
  },
  {
    x: 38.5,
    y: 25.5,
    text: '🪧 [Vùng 21: Bến Thiên Hà Trôi] Đảo tròn khảm đá mặt trăng giữa dải tinh vân — Điện Vinh Danh ở trung tâm, Đảo Sao Rơi Tây có Bảng Nhiệm Vụ, Đảo Sao Rơi Đông có Chợ Cá!',
  },
  {
    x: 12.8,
    y: 27.6,
    text: '🪧 [Đảo Sao Rơi Tây · Vùng 21] Mảnh thiên thạch phát sáng xanh lục lam — có Bảng Nhiệm Vụ Cô Mai và mũi cầu ngắm mưa sao băng cực đẹp!',
  },
  {
    x: 34.2,
    y: 13.5,
    text: '🪧 [Vùng 22: Hố Đen Pha Lê Sao Băng] Vành miệng thiên thạch cổ đại bao quanh lõi sao băng · Dễ gặp đột biến 🌌 Tinh Vân (×2.8 giá) & Thần Ngư Vũ Trụ!',
  },
];

function starfallWaterBiomeFor(x: number, y: number): number {
  const craterDist = Math.hypot((x - 36.0) / 1.25, y - 8.5);
  if (craterDist < 9.5) return TILE.WATER_MIST;
  const nebulaBand = Math.sin(x * 0.12 - y * 0.18) * 3.0 + (y - 26.0) * 0.35;
  if (Math.abs(nebulaBand) < 2.2) return TILE.WATER_GLACIER;
  if (y < 20) return TILE.WATER_DEEP;
  return TILE.WATER_MIST;
}

/** Dựng bản đồ Map #6: Đầm Tinh Vân Sao Băng (`starfall_abyss` — 72×52) */
function buildStarfallAbyssMap(): MapData {
  const rnd = mulberry32(20261122);
  const w = MAP_W;
  const h = MAP_H;

  const ground: number[][] = [];
  const solid: boolean[][] = [];
  const boatSolid: boolean[][] = [];
  const reserved: boolean[][] = [];

  for (let y = 0; y < h; y++) {
    ground.push(new Array(w).fill(TILE.WATER_DEEP));
    solid.push(new Array(w).fill(true));
    boatSolid.push(new Array(w).fill(false));
    reserved.push(new Array(w).fill(false));
  }

  const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(h - 1, Math.floor(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(w - 1, Math.floor(x1)); x++) {
        fn(x, y);
      }
    }
  };
  const reserve = (x0: number, y0: number, x1: number, y1: number) =>
    each(x0, y0, x1, y1, (x, y) => {
      reserved[y][x] = true;
    });
  const setTile = (x: number, y: number, tile: number) => {
    if (!ok(x, y)) return;
    ground[y][x] = tile;
    const isW = isWaterTile(tile);
    solid[y][x] = isW;
    boatSolid[y][x] = !isW;
  };
  const fill = (x0: number, y0: number, x1: number, y1: number, tile: number) =>
    each(x0, y0, x1, y1, (x, y) => setTile(x, y, tile));
  const paintDisc = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    tileFn: (x: number, y: number) => number,
    doReserve = false,
  ) => {
    each(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1.0) {
        setTile(x, y, tileFn(x, y));
        if (doReserve) reserved[y][x] = true;
      }
    });
  };
  const paintRibbon = (
    pts: [number, number][],
    radius: number,
    tileFn: (x: number, y: number) => number,
    landOnly = true,
  ) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
      for (let s = 0; s <= steps; s++) {
        const k = s / steps;
        const cx = x0 + (x1 - x0) * k;
        const cy = y0 + (y1 - y0) * k;
        each(cx - radius - 1, cy - radius - 1, cx + radius + 1, cy + radius + 1, (x, y) => {
          if (Math.hypot(x - cx, y - cy) <= radius) {
            if (landOnly && isWaterTile(ground[y][x])) return;
            setTile(x, y, tileFn(x, y));
            reserved[y][x] = true;
          }
        });
      }
    }
  };

  const props: Prop[] = [];
  const glows: MapData['glows'] = [];
  const lamps: [number, number][] = [];
  const treePositions: [number, number][] = [];

  const placeProp = (tex: string, xIn: number, yIn: number, isSolid = true, blockBoat = isSolid) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y)) return;
    props.push({ tex, x: x * T + 8, y: y * T + 16 });
    if (isSolid) solid[y][x] = true;
    if (blockBoat) boatSolid[y][x] = true;
    reserved[y][x] = true;
    const gl = GLOW_COLORS[tex];
    if (gl) glows.push({ x: x * T + 8, y: y * T + 4, color: gl.color, radius: gl.radius });
  };
  const placeLandProp = (tex: string, xIn: number, yIn: number, isSolid = true) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, true);
  };
  const placeWaterProp = (tex: string, xIn: number, yIn: number, isSolid = false, blockBoat = false) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || !isWaterTile(ground[y][x])) return;
    placeProp(tex, x, y, isSolid, blockBoat);
  };
  const placeAstralLantern = (xIn: number, yIn: number, violet = false) => {
    const x = Math.floor(xIn);
    const y = Math.floor(yIn);
    if (!ok(x, y) || isWaterTile(ground[y][x])) return;
    placeProp(violet ? 'wisp_lantern' : 'aurora_lantern', x, y, true, true);
    lamps.push([x, y]);
    glows.push({ x: x * T + 8, y: y * T + 2, color: violet ? 0xc084fc : 0x22d3ee, radius: 48 });
  };
  const placeFoliage = (tex: string, x: number, y: number, minDist = 2.1): boolean => {
    if (!ok(x, y) || reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) return false;
    const t = ground[y][x];
    if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) return false;
    for (const [tx, ty] of treePositions) {
      if (Math.hypot(tx - x, ty - y) < minDist) return false;
    }
    placeLandProp(tex, x, y, true);
    treePositions.push([x, y]);
    return true;
  };
  const placeFoliageCluster = (
    cx: number,
    cy: number,
    radius: number,
    count: number,
    speciesFn: (i: number) => string,
    minDist = 2.1,
  ) => {
    let placed = 0;
    for (let tries = 0; tries < count * 18 && placed < count; tries++) {
      const ang = rnd() * Math.PI * 2;
      const dist = Math.pow(rnd(), 0.65) * radius;
      const tx = Math.round(cx + Math.cos(ang) * dist);
      const ty = Math.round(cy + Math.sin(ang) * dist);
      if (tx <= 2 || ty <= 2 || tx >= w - 3 || ty >= h - 3) continue;
      if (placeFoliage(speciesFn(placed), tx, ty, minDist)) placed++;
    }
  };

  const obsidianTile = (nearEdge: boolean) => {
    const r = rnd();
    if (nearEdge) return r < 0.45 ? TILE.ICE : r < 0.78 ? TILE.STONE : TILE.ROCK;
    return r < 0.46 ? TILE.ROCK : r < 0.78 ? TILE.STONE : TILE.STONE2;
  };

  // ---------------- 1. ĐẦM TINH VÂN VŨ TRỤ MỞ RỘNG 360° ----------------
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      setTile(x, y, starfallWaterBiomeFor(x, y));
    }
  }

  // ---------------- 2. BẾN ĐÀI THIÊN VĂN BỜ NAM (x: 19..53, y: 36..48, spawn [36, 40]) ----------------
  for (let y = 36; y <= 48; y++) {
    for (let x = 18; x <= 54; x++) {
      const d = Math.hypot((x - 36.0) / 16.8, (y - 42.6) / 5.8);
      const wob = Math.sin(x * 0.28 + y * 0.34) * 0.05;
      if (d + wob <= 1.0) {
        setTile(x, y, obsidianTile(d > 0.8));
      }
    }
  }
  // Quảng trường La Bàn Đá Mặt Trăng (36.0, 40.5) & lối đi nối 4 công trình + bến phà
  paintDisc(36.0, 40.5, 5.4, 2.8, () => TILE.PLAZA, true);
  paintRibbon(
    [
      [22.5, 44.2],
      [28.0, 45.6],
      [36.0, 47.4],
      [44.0, 45.6],
      [49.0, 43.0],
      [46.5, 38.5],
    ],
    1.45,
    () => TILE.PATH,
    true,
  );
  paintRibbon(
    [
      [22.5, 40.2],
      [36.0, 39.2],
      [47.5, 39.2],
    ],
    1.4,
    () => TILE.PATH,
    true,
  );
  fill(30, 39, 33, 46, TILE.PATH);
  fill(39, 39, 42, 46, TILE.PATH);
  fill(23, 39, 25, 44, TILE.PATH);
  fill(46, 38, 48, 44, TILE.PATH);
  paintDisc(36.0, 47.2, 3.0, 1.4, () => TILE.PLAZA, true);
  reserve(20, 37, 51, 48);

  // Bến phà Đông Đài Thiên Văn quay về Vịnh Thanh Bình (x: 45..48, y: 35..38)
  fill(45, 35, 48, 38, TILE.DOCK);
  reserve(44, 34, 49, 39);

  placeLandProp('bench', 31, 39, true);
  placeLandProp('bench', 41, 39, true);
  placeLandProp('picnic_table', 21, 39, true);
  placeLandProp('barrel', 25, 43, true);
  placeLandProp('crate', 47, 42, true);
  for (const [lx, ly, v] of [
    [24, 38, true], [30, 38, false], [34, 37, true], [38, 37, false], [43, 38, true],
    [48, 38, false], [26, 46, false], [33, 47, true], [39, 47, true], [46, 46, false],
  ] as [number, number, boolean][]) {
    placeAstralLantern(lx, ly, v);
  }
  for (const [cx, cy] of [[19, 42], [20, 44], [52, 42], [51, 45]]) {
    placeLandProp('star_crystal', cx, cy, true);
  }

  // ---------------- 3. VÙNG 21: ĐẢO THIÊN HÀ TRÔI (TRUNG TÂM) + ĐÔI ĐẢO SAO RƠI TÂY–ĐÔNG ----------------
  // Cầu Ánh Sao Nam nối Bến Đài Thiên Văn (y=37) → Đảo Thiên Hà Trôi (y=31)
  fill(34, 31, 38, 37, TILE.DOCK);
  reserve(33, 31, 39, 37);

  // Đảo Thiên Hà Trôi hình tròn trung tâm (cx=36.0, cy=27.0, rx=7.4, ry=4.7)
  for (let y = 21; y <= 33; y++) {
    for (let x = 28; x <= 44; x++) {
      const d = Math.hypot((x - 36.0) / 7.4, (y - 27.0) / 4.7);
      const wob = Math.sin(x * 0.42 - y * 0.36) * 0.05;
      if (d + wob <= 1.0) {
        setTile(x, y, obsidianTile(d > 0.76));
      }
    }
  }
  paintDisc(36.0, 27.0, 4.6, 2.9, () => TILE.PLAZA, true);
  // 2 ban công câu nhỏ nhô Tây-Nam & Đông-Nam của Đảo Thiên Hà
  fill(30, 30, 32, 32, TILE.DOCK);
  fill(40, 30, 42, 32, TILE.DOCK);
  reserve(28, 22, 44, 32);

  placeAstralLantern(33, 24, false);
  placeAstralLantern(39, 24, true);
  placeAstralLantern(33, 30, true);
  placeAstralLantern(39, 30, false);
  placeLandProp('bench', 31, 28, true);
  placeLandProp('bench', 41, 28, true);
  placeLandProp('star_crystal', 30, 24, true);
  placeLandProp('star_crystal', 42, 24, true);
  placeLandProp('net_rack', 42, 31, true);
  glows.push({ x: 36 * T + 8, y: 27 * T + 8, color: 0x38bdf8, radius: 74 });

  // Cầu Ánh Sao Tây nối Đảo Thiên Hà (x=29) → Đảo Sao Rơi Tây (x=19)
  fill(19, 25, 29, 27, TILE.DOCK);
  reserve(19, 24, 29, 28);
  placeAstralLantern(24, 25, true);

  // Đảo Sao Rơi Tây (cx=14.5, cy=25.5, rx=5.4, ry=3.8) + mũi câu hướng Bắc
  for (let y = 21; y <= 30; y++) {
    for (let x = 8; x <= 21; x++) {
      const d = Math.hypot((x - 14.5) / 5.4, (y - 25.5) / 3.8);
      const wob = Math.sin(x * 0.45 + y * 0.4) * 0.07;
      if (d + wob <= 1.0) setTile(x, y, obsidianTile(d > 0.72));
    }
  }
  paintDisc(14.8, 25.8, 2.8, 2.0, () => TILE.PLAZA, true);
  fill(13, 20, 16, 23, TILE.DOCK);
  reserve(9, 20, 20, 29);

  placeLandProp('astral_spire', 12, 25, true);
  placeLandProp('campfire_spot', 16, 27, true);
  placeLandProp('bench', 14, 28, true);
  placeLandProp('star_crystal', 10, 26, true);
  placeLandProp('star_crystal', 18, 23, true);
  placeAstralLantern(13, 21, false);
  placeAstralLantern(16, 21, true);
  placeWaterProp('dock_post', 12, 20, false, false);

  // Cầu Ánh Sao Đông nối Đảo Thiên Hà (x=43) → Đảo Sao Rơi Đông (x=53)
  fill(43, 25, 53, 27, TILE.DOCK);
  reserve(43, 24, 53, 28);
  placeAstralLantern(48, 25, false);

  // Đảo Sao Rơi Đông (cx=57.5, cy=25.5, rx=5.4, ry=3.8) + mũi câu hướng Bắc
  for (let y = 21; y <= 30; y++) {
    for (let x = 51; x <= 64; x++) {
      const d = Math.hypot((x - 57.5) / 5.4, (y - 25.5) / 3.8);
      const wob = Math.cos(x * 0.44 - y * 0.39) * 0.07;
      if (d + wob <= 1.0) setTile(x, y, obsidianTile(d > 0.72));
    }
  }
  paintDisc(57.2, 25.8, 2.8, 2.0, () => TILE.PLAZA, true);
  fill(56, 20, 59, 23, TILE.DOCK);
  reserve(52, 20, 63, 29);

  // Điện Ngọc Trai Ánh Trăng studio (`pearl_shrine` -> w_pearlshrine) trên Đảo Sao Rơi Đông (60, 25)
  placeLandProp('pearl_shrine', 60, 25, true);
  for (let y = 24; y <= 25; y++) {
    for (let x = 59; x <= 61; x++) {
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: 60 * T + 8, y: 24.4 * T, color: 0xc084fc, radius: 66 });
  placeLandProp('bench', 56, 28, true);
  placeLandProp('star_crystal', 54, 23, true);
  placeLandProp('star_crystal', 62, 27, true);
  placeAstralLantern(56, 21, true);
  placeAstralLantern(59, 21, false);
  placeWaterProp('dock_post', 60, 20, false, false);

  // ---------------- 4. VÙNG 22: HỐ ĐEN PHA LÊ SAO BĂNG (Cực Bắc, wp [36, 12.5]) ----------------
  // Cầu Ánh Sao Bắc nối Đảo Thiên Hà (y=22) → Vành Miệng Thiên Thạch (y=15)
  fill(34, 15, 38, 23, TILE.DOCK);
  reserve(33, 15, 39, 23);
  placeAstralLantern(34, 19, true);
  placeAstralLantern(38, 19, false);

  // Vành cung đá obsidian ôm nửa Nam Hố Đen Pha Lê Sao Băng (x: 24..48, y: 12..17)
  for (let y = 11; y <= 18; y++) {
    for (let x = 23; x <= 49; x++) {
      const outer = Math.hypot((x - 36.0) / 12.5, (y - 12.0) / 5.4);
      const inner = Math.hypot((x - 36.0) / 8.8, (y - 9.8) / 4.2);
      const wob = Math.sin(x * 0.4 + y * 0.35) * 0.05;
      if (y >= 12 && outer + wob <= 1.0 && inner >= 0.92) {
        setTile(x, y, obsidianTile(inner < 1.08 || outer > 0.86));
      }
    }
  }
  // Nối chắc đôi cánh Tây & Đông của vành thiên thạch vào tâm cầu Bắc
  paintDisc(26.5, 13.8, 3.0, 2.2, () => obsidianTile(false), false);
  paintDisc(45.5, 13.8, 3.0, 2.2, () => obsidianTile(false), false);
  paintRibbon(
    [
      [26.5, 13.8],
      [31.0, 15.2],
      [36.0, 15.6],
      [41.0, 15.2],
      [45.5, 13.8],
    ],
    1.35,
    () => TILE.PLAZA,
    true,
  );
  // Cầu Quan Sát Hố Đen Sao Băng vươn thẳng Bắc qua rìa xoáy pha lê (x: 34..38, y: 11..16)
  fill(34, 11, 38, 16, TILE.DOCK);
  reserve(24, 10, 48, 17);

  // Đôi Tháp Thiên Thạch Pha Lê gác hai sừng vành miệng & Lõi Sao Băng giữa hố đen (36, 7)!
  placeLandProp('astral_spire', 26, 13, true);
  placeLandProp('astral_spire', 46, 13, true);
  placeWaterProp('astral_spire', 36, 7, true, true);
  for (let y = 6; y <= 7; y++) {
    for (let x = 35; x <= 37; x++) {
      solid[y][x] = true;
      boatSolid[y][x] = true;
      reserved[y][x] = true;
    }
  }
  glows.push({ x: 36 * T + 8, y: 7.5 * T, color: 0x22d3ee, radius: 98 });
  glows.push({ x: 36 * T + 8, y: 8.5 * T, color: 0xe879f9, radius: 76 });

  placeAstralLantern(34, 12, false);
  placeAstralLantern(38, 12, true);
  placeAstralLantern(29, 15, true);
  placeAstralLantern(43, 15, false);
  placeLandProp('star_crystal', 24, 14, true);
  placeLandProp('star_crystal', 48, 14, true);
  placeLandProp('ice_crystal', 31, 16, true);
  placeLandProp('ice_crystal', 41, 16, true);
  placeLandProp('campfire_spot', 44, 14, true);
  placeLandProp('bench', 28, 14, true);
  placeLandProp('net_rack', 38, 11, true);
  placeWaterProp('dock_post', 33, 11, false, false);
  placeWaterProp('dock_post', 39, 11, false, false);

  // ---------------- 5. MỎM ĐÁ THIÊN THẠCH NGOÀI KHƠI & CÔNG TRÌNH STUDIO ----------------
  for (const [rx, ry] of [
    [9, 11], [63, 11], [7, 40], [65, 38], [15, 47], [58, 48],
  ]) {
    if (isWaterTile(ground[ry]?.[rx]) && !boatSolid[ry]?.[rx]) {
      placeWaterProp('rock_lake', rx, ry, true, true);
    }
  }

  applyStructuresAndNpcPads(STARFALL_STRUCTURES, STARFALL_NPCS, w, h, ground, solid, boatSolid, props, reserve);

  // ---------------- 6. VIỀN BẢN ĐỒ & THÔNG BĂNG / ANH ĐÀO DẠ QUANG / NẤM PHÁT SÁNG ----------------
  for (let x = 0; x < w; x++) {
    solid[0][x] = solid[h - 1][x] = true;
    boatSolid[0][x] = boatSolid[h - 1][x] = true;
    reserved[0][x] = reserved[h - 1][x] = true;
  }
  for (let y = 0; y < h; y++) {
    solid[y][0] = solid[y][w - 1] = true;
    boatSolid[y][0] = boatSolid[y][w - 1] = true;
    reserved[y][0] = reserved[y][w - 1] = true;
  }

  placeFoliageCluster(21.0, 46.2, 2.5, 3, (i) => (i % 2 === 0 ? 'snow_pine' : 'sakura'), 2.0);
  placeFoliageCluster(51.0, 46.2, 2.5, 3, (i) => (i % 2 === 0 ? 'snow_pine' : 'sakura'), 2.0);
  placeFoliageCluster(10.5, 24.0, 2.0, 2, () => 'snow_pine', 1.9);
  placeFoliageCluster(61.5, 24.0, 2.0, 2, () => 'snow_pine', 1.9);

  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      if (reserved[y][x] || solid[y][x] || isWaterTile(ground[y][x])) continue;
      const t = ground[y][x];
      if (t === TILE.DOCK || t === TILE.DOCK_EDGE || t === TILE.PLAZA || t === TILE.PATH) continue;
      const r = rnd();
      if (r < 0.08) placeLandProp('glow_shroom', x, y, false);
      else if (r < 0.13) placeLandProp('rock_snow', x, y, true);
    }
  }

  const starfallWaypoints = WAYPOINTS.filter((wp) => wp.map === 'starfall_abyss');
  const starfallFerry: FerrySpot = {
    x: 46.5,
    y: 36.2,
    toMap: 'lake',
    toSpawn: [35, 11],
    label: '⛵ Quay về Vịnh Thanh Bình',
  };
  for (const [cx, cy] of [
    STARFALL_INFO.spawn,
    [starfallFerry.x, starfallFerry.y] as [number, number],
    ...STARFALL_STRUCTURES.map((s) => s.door),
    ...starfallWaypoints.map((wp): [number, number] => [wp.x, wp.y]),
    ...STARFALL_NPCS.map((n): [number, number] => [n.x, n.y]),
  ]) {
    const tx = Math.floor(cx);
    const ty = Math.floor(cy);
    if (ok(tx, ty) && !isWaterTile(ground[ty][tx])) solid[ty][tx] = false;
  }

  const water: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isWaterTile(ground[y][x])) {
        solid[y][x] = true;
        water.push([x, y]);
      }
    }
  }

  return {
    info: STARFALL_INFO,
    ground,
    solid,
    boatSolid,
    props,
    water,
    glows,
    structures: STARFALL_STRUCTURES,
    npcs: STARFALL_NPCS,
    lakeLife: STARFALL_LIFE,
    lamps,
    waypoints: starfallWaypoints,
    signs: STARFALL_SIGNS,
    districts: DISTRICTS.filter((d) => d.m === 'starfall_abyss').map(({ m: _m, ...rest }) => rest),
    lighthouse: { x: -99, y: -99 },
    hasLighthouse: false,
    waterfall: { x: -99, y: -99 },
    hasWaterfall: false,
    ferry: starfallFerry,
  };
}

const MAP_CACHE: Partial<Record<TownMapId, MapData>> = {};

/** Tải & lưu đệm bản đồ theo mã vùng ('lake', 'coral_island', 'lantern_town', 'aurora_fjord', 'sunset_mirage' hoặc 'starfall_abyss') */
export function loadMap(id: TownMapId = 'lake'): MapData {
  const key: TownMapId = isMapId(id) ? id : 'lake';
  let cached = MAP_CACHE[key];
  if (!cached) {
    cached =
      key === 'coral_island'
        ? buildCoralIslandMap()
        : key === 'lantern_town'
          ? buildLanternTownMap()
          : key === 'aurora_fjord'
            ? buildAuroraFjordMap()
            : key === 'sunset_mirage'
              ? buildSunsetMirageMap()
              : key === 'starfall_abyss'
                ? buildStarfallAbyssMap()
                : buildLakeMap();
    MAP_CACHE[key] = cached;
  }
  return cached;
}
