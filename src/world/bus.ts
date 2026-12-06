// Cầu nối giữa Phaser (thế giới câu cá) và React (giao diện)
import type { SkillId } from '../game/config/skills';
import type { CaughtFish, DuelOpponentSpec, Rarity, RoomBlessingKind } from '../game/types';
import type { TownMapId } from './map';

export type PanelId =
  | 'fishing'
  | 'fishmarket'
  | 'gachashop'
  | 'enchantshop'
  | 'fishrank'
  | 'friends'
  | 'fishbag'
  | 'wardrobe'
  | 'character'
  | 'map'
  | 'quests'
  | 'events'
  | 'moments'
  | 'traps'
  | 'aquarium'
  | 'giftcode'
  | 'kitchen'
  | 'bottles'
  | 'dredge'
  | 'bosshunt'
  | 'forge'
  | 'shipyard'
  | 'rodshop'
  | 'inventory'
  // legacy aliases (được ánh xạ sang Tủ Đồ / bảng câu cá tương ứng)
  | 'fashion'
  | 'hats'
  | 'jewelry'
  | 'wings'
  | 'pets'
  | 'rank'
  | 'album'
  | 'guild' | 'market' | 'build' | 'home' | 'smith' | 'ranch' | 'weapons' | 'armor' | 'potions' | 'bounty' | 'seeds' | 'kites' | 'bakery' | 'wheel' | 'mine' | 'realty';

export interface FishingRequest {
  privatePond: boolean;
  night: boolean;
  rain: boolean;
  /** Vùng câu cá (1..22 trên 6 thế giới) */
  zoneId?: number;
  /** true nếu phao rơi đúng Điểm Sủi Bọt Cá Hiếm (+22% hiếm & đột biến, cắn nhanh) */
  hotspot?: boolean;
  /** ✨🐟 true nếu dùng thuyền ra câu đúng Vùng Nước Cá Hiếm Ngoài Khơi (+38% hiếm & +12% cỡ cá!) */
  deepHotspot?: boolean;
  /** Bóng cá mục tiêu khi thả câu gần bóng cá lớn / lấp lánh (Sight-Casting!) */
  shadowTier?: 'normal' | 'large' | 'rare' | 'mythic';
  /** ⚔️ Đối thủ cho chế độ Thách Đấu Cần Thủ 1v1 (Phase 7) */
  duel?: DuelOpponentSpec;
  /** 🐉 ID Thủy Quái Đại Dương đang hoạt động tại điểm câu này (Phase 7) */
  seaBossId?: string;
  /** 🏴‍☠️ true nếu đang câu tại Điểm Câu Hoàng Kim / vùng Kho Báu Trôi Dạt (Phase 7) */
  salvageBoost?: boolean;
  /** ⚡ ID trận Thách Đấu 1v1 Trực Tuyến Realtime qua Supabase (Phase 8) */
  liveDuelId?: string;
  /** ⛵ true nếu đang câu trên thuyền ngoài mặt nước (hưởng buff Thuyền Custom Phase 8) */
  onBoat?: boolean;
}

export interface BossLootEvent {
  boss: string;
  gold: number;
  gems: number;
  xp: number;
  items: Record<string, number>;
  gear: string[];
  dupes: string[];
  first: boolean;
  jackpot: boolean;
}

export interface FishFxEvent {
  type: 'cast' | 'nibble' | 'bite' | 'tension' | 'hit' | 'catch' | 'lose' | 'end';
  emoji?: string;
  fishId?: string;
  /** 0..1 sức căng dây hiện tại để uốn cần câu & đổi màu dây */
  tension?: number;
  /** 0..1 lực quăng cần */
  power?: number;
  /** 0..1 tiến độ kéo cá */
  progress?: number;
  rarity?: string;
}

export interface PhotoModeEvent {
  active: boolean;
  zoom?: number;
  pose?: string;
  hideUi?: boolean;
  filter?: string;
}

export interface BusEvents {
  panel: PanelId;
  seed: number;
  planted: number;
  house: string;
  tower: string;
  dialog: string;
  fishing: FishingRequest;
  kite: string;
  kitedone: boolean;
  /** đang đứng gần mặt nước có thể thả câu */
  fishzone: boolean;
  /** React báo diễn biến câu cá để thế giới diễn hoạt cảnh cần cong, máy quay, phao & dây */
  fishfx: FishFxEvent;
  /** đang gõ chữ vào ô nhập — tạm tắt phím điều khiển */
  typing: boolean;
  /** dịch chuyển tới tọa độ tile trên bản đồ câu cá (hỗ trợ đa bản đồ) */
  teleport: { map: TownMapId; x: number; y: number };
  /** tự động tìm đường ngắn nhất (A*) di chuyển tới tọa độ tile trên bản đồ hiện tại */
  walk_to: { tx: number; ty: number; sprint?: boolean };
  prompt: string | null;
  zone: { name: string; level: string };
  boss: { name: string; hp: number; max: number; enraged: boolean; zone: number } | null;
  bossloot: BossLootEvent;
  pause: boolean;
  /** quay lại màn chọn nhân vật (đã đồng bộ DB) */
  switchchar: true;
  /** biểu cảm / chat nhanh nổi trên đầu nhân vật & đồng bộ Realtime */
  emote: { emoji: string; text?: string; skipBroadcast?: boolean };
  /** lên / xuống thuyền 1 chạm (đặc biệt tiện trên di động) */
  boat_toggle: void;
  /** nhóm Lửa Trại ấm cúng ngay cạnh nhân vật (+15% hiếm · cắn nhanh trong 3 phút) */
  campfire_deploy: void;
  /** rải Xô Thính Dụ Cá tạo ngay Điểm Sủi Bọt Cá Hiếm trước mặt người chơi (3 phút) */
  chum_deploy: void;
  /** mở Tiệm Câu Cá thẳng tới 1 tab cụ thể (bait / reels / bobbers / enchants / totems / boat / boxes / shell_exchange) */
  shop_tab: string;
  /** bật/tắt Đàn Kalimba Ven Hồ (Webfishing-style) */
  kalimba_toggle: boolean | undefined;
  /** phát nốt nhạc nổi trên đầu nhân vật trong Phaser */
  kalimba_note: { noteIdx: number; label: string; color: string };
  /** bật/tắt & điều chỉnh Chế Độ Chụp Ảnh Tự Do trực tiếp trong Phaser */
  photomode: PhotoModeEvent;
  /** yêu cầu Phaser chụp khung hình WebGL/Canvas thật trả về dataURL */
  photomode_snap: { callback: (dataUrl: string) => void };
  /** mở thẻ xem hồ sơ / tương tác với một người chơi trực tuyến theo userId (null để đóng) */
  inspect_player: string | null;
  /** hiệu ứng tương tác xã hội (vẫy tay / thả tim / cổ vũ) nổi trên nhân vật trong thế giới */
  social_fx: { targetUserId: string; fromName?: string; kind: 'wave' | 'heart' | 'cheer' };
  /** mở hoặc focus ô Chat Phòng trực tiếp (kèm tiền tố @tên nếu có) */
  open_chat: { prefill?: string; focus?: boolean } | undefined;
  /** mở hoặc bật/tắt bảng danh sách Cần Thủ Online */
  open_online_list: boolean | undefined;
  /** mở Trung Tâm Bạn Bè thẳng tới 1 tab hoặc khung nhắn riêng 1-1 */
  friends_tab: { tab?: 'list' | 'requests' | 'gifts' | 'discover' | 'chat' | 'trade'; dmUserId?: string } | undefined;
  /** tín hiệu thời gian thực cho hệ thống Bạn Bè (lời mời, đồng ý, tặng quà, nhắn riêng, đăng nhập/xuất) */
  social_signal: {
    kind: 'friend_request' | 'friend_accepted' | 'friend_gift' | 'friend_removed' | 'whisper' | 'auth_in' | 'auth_out';
    fromId?: string;
    fromName?: string;
    fromChibiId?: string;
    text?: string;
    giftKind?: string;
    at: number;
  };
  /** lửa trại do người chơi khác trong phòng nhóm lên — chia sẻ buff +15% hiếm cho cả phòng */
  remote_campfire: { userId: string; name: string; x: number; y: number; expiresAt: number };
  /** điểm thính dụ cá do người chơi khác trong phòng rải xuống mặt nước */
  remote_chum: { userId: string; name: string; tx: number; ty: number; zoneId: number; expiresAt: number };
  /** nốt đàn Kalimba từ người chơi khác trong phòng Realtime */
  remote_kalimba: { userId: string; x: number; y: number; noteIdx: number; label: string; color: string; freq: number };
  /** bong bóng ăn mừng cá khủng vừa câu của người chơi khác trong phòng */
  remote_catch_pop: { userId: string; emoji: string; label?: string; rarity?: string };
  /** mở Trung Tâm Sự Kiện thẳng vào 1 tab cụ thể (Sự Kiện 1 Ngày 7 Lễ Hội + Đổi Bộ Cá + Hoạt Động Thế Giới) */
  events_tab: 'overview' | 'collection' | 'calendar' | 'wheel' | 'flip' | 'boss' | 'salvage' | 'pass';
  /** mở Hồ Sơ Cần Thủ thẳng vào 1 tab cụ thể (Tổng quan / Tủ đồ / Đồ câu & Thuyền / Danh hiệu) */
  character_tab: 'overview' | 'wardrobe' | 'gear' | 'titles';
  /** dịch chuyển 1 chạm tới bờ nước an toàn của vùng sự kiện đang diễn ra (Phase 7) */
  world_event_teleport: { map: TownMapId; zoneId?: number; x?: number; y?: number; label?: string };
  /** mở Xưởng Thuyền · Lò Rèn · Tiến Hóa Thú Cưng thẳng vào tab chọn (Phase 8) */
  forge_tab: 'shipyard' | 'forge' | 'pets';
  /** mở Xưởng Cải Tiến & Tiệm Vật Liệu Cần thẳng vào tab / cây cần cụ thể */
  rodshop_tab: { tab?: 'upgrade' | 'tackle' | 'shop' | 'guide'; rodId?: string } | undefined;
  /** sát thương đồng đội vừa gây lên Thủy Quái Đại Dương trong cùng phòng (Phase 8) */
  remote_boss_hit: { bossId: string; fromName: string; damage: number; bossHp: number; bossMaxHp: number };
  /** hiệu ứng Lễ Hội / Phúc Lành Phòng (Pháo Hoa, Đèn Trời, Tiệc Thính) cho toàn phòng (Phase 8) */
  room_blessing_fx: { kind: RoomBlessingKind; hostName: string; mapId: TownMapId; until: number };
  /** cập nhật điểm từng lượt trong trận Thách Đấu 1v1 Trực Tuyến Realtime (Phase 8) */
  live_duel_update: {
    duelId: string;
    fromUserId: string;
    fromName: string;
    round: number;
    fishName: string;
    rarity: CaughtFish['rarity'] | Rarity | string;
    sizeCm: number;
    score: number;
  };
}

type Handler<T> = (payload: T) => void;
const handlers: { [K in keyof BusEvents]?: Set<Handler<BusEvents[K]>> } = {};

export const bus = {
  on<K extends keyof BusEvents>(event: K, fn: Handler<BusEvents[K]>) {
    (handlers[event] ??= new Set() as never).add(fn);
    return () => {
      handlers[event]!.delete(fn);
    };
  },
  emit<K extends keyof BusEvents>(event: K, payload: BusEvents[K]) {
    handlers[event]?.forEach((fn) => fn(payload));
  },
};

/** Trạng thái nút điều khiển ảo (joystick + nút bấm) — React ghi, Phaser đọc */
export const controls = {
  joyX: 0,
  joyY: 0,
  attack: false,
  interact: false,
  eat: false,
  skill: null as SkillId | null,
};

/** Thông tin thế giới cho bản đồ thu nhỏ (Phaser ghi, React đọc) */
export const worldInfo: {
  minimap: string;
  mapW: number;
  mapH: number;
  px: number;
  py: number;
  map: TownMapId;
  /** true nếu vị trí câu hiện tại vừa kích hoạt Điểm Sủi Bọt Cá Hiếm */
  hotspot?: boolean;
  /** true nếu đang câu trúng Vùng Cá Hiếm Ngoài Khơi từ thuyền */
  deepHotspot?: boolean;
  /** true nếu người chơi đang ở trong vùng ấm áp của Lửa Trại (+15% hiếm · cắn nhanh) */
  nearCampfire?: boolean;
  /** Thời điểm kết thúc Lửa Trại hiện tại (ms) để hiện đồng hồ đếm ngược trên HUD */
  campfireUntil?: number;
  /** true nếu người chơi đang lái thuyền trên mặt nước */
  onBoat?: boolean;
  /** true nếu người chơi đang đứng gần mặt nước có thể hạ thủy thuyền ngay bằng [V] hoặc nút Hạ Thủy */
  canBoardBoat?: boolean;
  /** Loại bóng cá lớn/lấp lánh gần phao (Sight-Casting) */
  shadowTier?: 'normal' | 'large' | 'rare' | 'mythic';
  /** Danh sách tọa độ tile Điểm Cá Hiếm trên bản đồ hiện tại (deep=true là vùng nước ngoài khơi dành cho thuyền) */
  hotspots?: { tx: number; ty: number; zoneId: number; deep?: boolean }[];
  /** Tọa độ Xoáy Thủy Quái Đại Dương đang mở trên bản đồ hiện tại (Minimap & WorldMap đọc) */
  apexSpot?: { map: TownMapId; tx: number; ty: number; zoneId: number } | null;
  /** Số người chơi thật đang câu / giao lưu gần quanh bạn (bán kính 8 ô — kích hoạt buff Câu Cùng Bạn Bè!) */
  nearbyPeers?: number;
  /** 🐉 Tọa độ xoáy nước Thủy Quái Đại Dương đang xuất hiện trên bản đồ hiện tại (Phase 7) */
  activeSeaBossSpot?: {
    map: TownMapId;
    zoneId: number;
    tx: number;
    ty: number;
    bossId: string;
    emoji: string;
    name: string;
    color: string;
  } | null;
  /** 🏴‍☠️ Số lượng Rương Chìm / Chai Thư Trôi Dạt đang nổi trên bản đồ hiện tại (Phase 7) */
  driftingSalvageCount?: number;
  /** Chuỗi điểm đường đi ngắn nhất đang kích hoạt (tọa độ tile) để vẽ tuyến dẫn đường trên Minimap */
  walkPath?: { x: number; y: number }[];
  /** true nếu điểm đích nằm trên ô đi được trực tiếp, false nếu tự ép tới bờ/mép gần nhất */
  walkPathExact?: boolean;
} = {
  minimap: '',
  mapW: 1,
  mapH: 1,
  px: 0,
  py: 0,
  map: 'lake',
  hotspot: false,
  nearCampfire: false,
  onBoat: false,
  canBoardBoat: false,
  nearbyPeers: 0,
  activeSeaBossSpot: null,
  driftingSalvageCount: 0,
  walkPath: undefined,
  walkPathExact: true,
};

/** Thời điểm hồi chiêu (giữ tương thích) */
export const skillCd: Partial<Record<SkillId, number>> = {};

if (import.meta.env.DEV) (window as unknown as { __bus: typeof bus }).__bus = bus;
