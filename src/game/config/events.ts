import type { FishMutationId, FishingMapId, Reward, TimedMapId } from '../types';
import { FISHING_ZONES, PERMANENT_FISHING_ZONES, ZONE_BY_ID } from './fishingZones';

/**
 * Chu kỳ sự kiện Sốt Đàn Cá Vàng cố định theo thời gian thực (đồng bộ 100% mọi nơi):
 * - 2.5 phút ĐANG DIỄN RA (+28% tỉ lệ cá hiếm, +20% vàng bán cá)
 * - 3.5 phút ĐẾM NGƯỢC chuyển sang vùng câu kế tiếp (xoay vòng 18 vùng thường trực V1 → V18)
 * - 2 Thế Giới Khung Giờ (V19–V20 `sunset_mirage` & V21–V22 `starfall_abyss`) có sự kiện độc quyền riêng!
 */
export const EVENT_ACTIVE_MS = 2.5 * 60_000;
export const EVENT_COOLDOWN_MS = 3.5 * 60_000;
export const EVENT_CYCLE_MS = EVENT_ACTIVE_MS + EVENT_COOLDOWN_MS;

export type EventMapId = FishingMapId;

export const MAP_DISPLAY_NAME: Record<EventMapId, string> = {
  lake: 'Vịnh Thanh Bình',
  coral_island: 'Quần Đảo San Hô',
  lantern_town: 'Cổ Trấn Hoa Đăng',
  aurora_fjord: 'Vịnh Cực Quang',
  sunset_mirage: 'Đảo Ảo Ảnh Hoàng Hôn',
  starfall_abyss: 'Đầm Tinh Vân Sao Băng',
};

export interface ActiveLakeEvent {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  zoneId: number;       // 1..18
  zoneName: string;
  mapId: EventMapId;
  mapName: string;
  active: boolean;      // true during 3-minute frenzy window, false during 2-minute countdown
  remainingMs: number;  // ms until current window ends
  rareMult: number;     // 2.0 when active, 1.0 otherwise
  goldMult: number;     // 1.5 when active, 1.0 otherwise
  color: string;
}

export interface UpcomingLakeEvent {
  cycleIndex: number;
  zoneId: number;
  zoneName: string;
  zoneSub: string;
  mapId: EventMapId;
  mapName: string;
  emoji: string;
  color: string;
  startsInMs: number;
  startsAtMs: number;
  flavor: string;
}

const ZONE_FRENZY_FLAVOR: Record<number, { title: string; activeNote: string; previewNote: string }> = {
  1: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Đàn cá vàng rẽ sóng quanh Cầu Gỗ Bình Minh — cơ hội vàng săn Cá Thia & Kim Giáp Long Điệp Ngư!',
    previewNote: 'Sóng nước Bờ Hồ Bình Minh đang gợn ánh vàng, đàn cá quý chuẩn bị kéo về bến gỗ.',
  },
  2: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Linh khí sen hồng lan tỏa khắp Đầm Sen Cổ Thụ — Cá Koi Hoàng Kim đang nổi kín mặt hồ!',
    previewNote: 'Cánh hoa sen rung nhẹ trên mặt đầm — đàn Cá Koi Hoàng Kim sắp tụ hội.',
  },
  3: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Dòng nước ấm dâng lên từ Vực Thẳm Lòng Hồ — thủy quái cổ đại và cá khổng lồ đang săn mồi!',
    previewNote: 'Mặt nước quanh Đảo Ngọc bắt đầu cuộn xoáy — cá lớn từ đáy vực sắp ngoi lên.',
  },
  4: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Đom đóm dạ minh bừng sáng rực rỡ khắp Đầm Sương — đàn cá phát quang hội tụ dày đặc!',
    previewNote: 'Ánh sáng tím lam lập lòe dưới hàng liễu rủ — đàn cá dạ quang sắp đổ về.',
  },
  5: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Thủy triều nhiệt đới tràn vào Vịnh San Hô — cá biển quý hiếm và cá buồm đua nhau cắn câu!',
    previewNote: 'Triều cường cát vàng đang dâng quanh Hải Đăng — đàn cá san hô sắp tràn vào vịnh.',
  },
  6: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Cực quang phản chiếu trên Thác Băng Cực Phong — Cá Tuyết Pha Lê và Băng Long đang xuất hiện!',
    previewNote: 'Làn sương tuyết lấp lánh dưới chân thác băng — đàn cá băng giá sắp trỗi dậy.',
  },
  7: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Hoàng hôn dát vàng rực rỡ khắp Bãi Biển Hải Đường — Cá Vẹt Cầu Vồng & Cá Đuối Hoàng Kim đang đổ về bến Tiki!',
    previewNote: 'Đầm phá pha lê quanh Bãi Biển Hải Đường bắt đầu gợn ánh vàng — đàn cá rạn san hô sắp tụ hội.',
  },
  8: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Rạn san hô kho báu quanh Xác Tàu Hải Tặc Cổ bừng sáng — cơ hội săn Cá Mập Đầu Búa & Hải Tặc Bạch Tuộc Đế Vương!',
    previewNote: 'Sóng biển quanh Xác Tàu Hải Tặc Cổ đang cuộn xoáy — đàn thủy quái giữ vàng chuẩn bị xuất hiện.',
  },
  9: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Ánh xà cừ dạ quang tỏa rạng quanh Đền Ngọc Trai Huyền Ảo — Ốc Anh Vũ Pha Lê & Nữ Hoàng Ngọc Trai Biển Đông đang hiện hình!',
    previewNote: 'Mặt biển quanh Đền Ngọc Trai Huyền Ảo phát sáng lấp lánh — đàn sinh vật dạ quang sắp kéo về.',
  },
  10: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Khe nhiệt thủy tại Hố Sâu Núi Lửa Biển rực cháy — Cá Mái Chèo Vực Thẳm & Cự Long Núi Lửa Đại Dương đang trỗi dậy!',
    previewNote: 'Làn nước ấm dâng cao từ Hố Sâu Núi Lửa Biển — những gã khổng lồ biển sâu sắp ngoi lên săn mồi.',
  },
  11: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Ngàn ngọn đèn lồng vàng soi rực Bến Hoa Đăng Phố Cổ — Cá Koi Gấm Phố Hội & Kim Long Hoàng Triều đang tụ hội quanh bến gỗ!',
    previewNote: 'Dòng sông ánh vàng quanh Bến Hoa Đăng Phố Cổ đang gợn sóng lấp lánh — đàn cá quý Phố Hội sắp kéo về.',
  },
  12: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Làn sương ngọc bích lan tỏa khắp Rừng Trúc Sương Mù — Cá Sấu Hỏa Tiễn Lục Bảo & Thanh Long Trúc Lâm đang xuất hiện quanh Vịnh Trúc Ngọc & Cầu Đỏ Tây!',
    previewNote: 'Vịnh Trúc Ngọc Tây Bắc khẽ xào xạc trong sương lam — đàn linh ngư ngọc bích sắp kéo về.',
  },
  13: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Ánh đèn lụa đỏ chu sa tỏa rạng quanh Đảo Hoa Sen Cổ Trấn & Cổ Tự Chùa Son — Cá Koi Tancho Nhật Nguyệt & Phượng Hoàng Ngư Hoa Đăng đang hiện hình!',
    previewNote: 'Mặt sông quanh Đảo Hoa Sen Cổ Trấn rực ánh hoa đăng — đàn cá quý tộc thánh địa sắp nổi lên.',
  },
  14: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Ánh trăng bạc đổ xuống Sông Ngân Hà Hoa Đăng — Linh Quy Ngọc Tuyền & Nguyệt Quang Kỳ Lân Thủy Thần đang trỗi dậy!',
    previewNote: 'Vịnh hoa đăng phía Đông & Bến Liễu Nguyệt Quang đang phát sáng lân tinh — những thủy thần ánh trăng sắp xuất hiện.',
  },
  15: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Dải Cực Quang lục bảo–tím quét rực qua Bến Cảng Cực Quang — Cá Hồi Vân Cực Quang & Kỳ Lân Biển Cực Quang đang tụ hội quanh đôi cầu gỗ băng!',
    previewNote: 'Bầu trời đêm Bến Cảng Cực Quang bừng sáng dải lục bảo — đàn cá vịnh băng chuẩn bị kéo về làng cảng bờ Nam.',
  },
  16: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Sóng băng quanh Vịnh Chiến Thuyền Viking cuộn sáng — cơ hội săn Cá Sói Răng Băng, Cá Mập Sông Băng & Bạch Tuộc Băng Giá Cổ Đại!',
    previewNote: 'Mặt nước quanh xác chiến thuyền Viking cổ bắt đầu cuộn xoáy — những thợ săn phương Bắc sắp ngoi lên.',
  },
  17: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Làn khói ấm ngọc bích bốc cao khắp Đảo Suối Nóng Onsen Tuyết — Cá Koi Nhiệt Tuyền & Linh Ngư Suối Nóng Tuyết Sơn đang xuất hiện!',
    previewNote: 'Đầm nhiệt Onsen Tuyết nghi ngút khói ấm dưới cánh hoa tuyết liên — đàn cá quý ưa ấm sắp tụ hội.',
  },
  18: {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: 'Hố sâu pha lê tại Vực Thẳm Sông Băng Vĩnh Cửu rực sáng ngân hà — Cá Mái Chèo Băng Hà & Cá Voi Tinh Tú Bắc Cực Quang đang trỗi dậy!',
    previewNote: 'Ánh sao tinh tú phản chiếu sâu dưới Vực Thẳm Sông Băng Vĩnh Cửu — cự kình Bắc Cực chuẩn bị hiện hình.',
  },
  19: {
    title: '🌅 Nhật Thực Hoàng Kim',
    activeNote: 'Mặt Biển Gương Hoàng Hôn phản chiếu ánh vàng hồng rực rỡ — tỉ lệ cá đột biến Nhật Thực (×2.5) tăng vọt!',
    previewNote: 'Ráng chiều vàng hồng chuẩn bị phủ lên Biển Gương Hoàng Hôn.',
  },
  20: {
    title: '☀️ Nhật Thực Hoàng Kim',
    activeNote: 'Cổng Mặt Trời Chìm bừng sáng tia nắng xuyên đáy — cơ hội vàng săn Thái Dương Nhật Thực Thần Long!',
    previewNote: 'Cổng Mặt Trời Chìm sắp mở khóa ảo ảnh hoàng hôn.',
  },
  21: {
    title: '🌠 Mưa Sao Băng',
    activeNote: 'Bụi sao phủ kín Bến Thiên Hà Trôi — cơ hội săn Cửu Vĩ Tinh Hà Thần Koi & cá đột biến Tinh Vân (×2.8)!',
    previewNote: 'Ánh sao băng sắp thắp sáng Bến Thiên Hà Trôi.',
  },
  22: {
    title: '🌌 Mưa Sao Băng',
    activeNote: 'Vòng tinh vân tại Hố Đen Pha Lê Sao Băng xoáy rực — Tinh Vân Hư Không Cự Long đang thức giấc!',
    previewNote: 'Hố Đen Pha Lê Sao Băng chuẩn bị khai mở cánh cổng vũ trụ.',
  },
};

function resolveZoneMapId(zoneId: number): EventMapId {
  const zMap = ZONE_BY_ID[zoneId]?.mapId as EventMapId | undefined;
  if (
    zMap === 'lake' ||
    zMap === 'coral_island' ||
    zMap === 'lantern_town' ||
    zMap === 'aurora_fjord' ||
    zMap === 'sunset_mirage' ||
    zMap === 'starfall_abyss'
  ) {
    return zMap;
  }
  if (zoneId >= 21) return 'starfall_abyss';
  if (zoneId >= 19) return 'sunset_mirage';
  return zoneId >= 15 ? 'aurora_fjord' : zoneId >= 11 ? 'lantern_town' : zoneId >= 7 ? 'coral_island' : 'lake';
}

/** Tọa độ dịch chuyển dự phòng theo bản đồ 72×52 cho cả 6 thế giới (V1–V22) */
const FALLBACK_ZONE_TELEPORT: Record<number, { map: EventMapId; x: number; y: number }> = {
  1: { map: 'lake', x: 35, y: 19.0 },
  2: { map: 'lake', x: 13.5, y: 20.8 },
  3: { map: 'lake', x: 35, y: 29.8 },
  4: { map: 'lake', x: 14.5, y: 37.0 },
  5: { map: 'lake', x: 54.5, y: 38.5 },
  6: { map: 'lake', x: 60.5, y: 17.0 },
  7: { map: 'coral_island', x: 23.0, y: 25.0 },
  8: { map: 'coral_island', x: 35.0, y: 16.5 },
  9: { map: 'coral_island', x: 56.5, y: 25.0 },
  10: { map: 'coral_island', x: 39.0, y: 41.0 },
  11: { map: 'lantern_town', x: 26.0, y: 33.0 },
  12: { map: 'lantern_town', x: 14.0, y: 14.0 },
  13: { map: 'lantern_town', x: 36.0, y: 25.0 },
  14: { map: 'lantern_town', x: 56.0, y: 26.0 },
  15: { map: 'aurora_fjord', x: 36.0, y: 33.5 },
  16: { map: 'aurora_fjord', x: 17.0, y: 25.0 },
  17: { map: 'aurora_fjord', x: 52.5, y: 25.0 },
  18: { map: 'aurora_fjord', x: 36.0, y: 12.0 },
  19: { map: 'sunset_mirage', x: 35.0, y: 38.0 },
  20: { map: 'sunset_mirage', x: 52.0, y: 18.5 },
  21: { map: 'starfall_abyss', x: 36.0, y: 27.0 },
  22: { map: 'starfall_abyss', x: 36.0, y: 12.5 },
};

export function EVENT_ZONE_TELEPORT(zoneId: number): { map: EventMapId; x: number; y: number } {
  const mapId = resolveZoneMapId(zoneId);
  const pt = FALLBACK_ZONE_TELEPORT[zoneId];
  if (pt) return { map: mapId, x: pt.x, y: pt.y };
  const zone = ZONE_BY_ID[zoneId] ?? FISHING_ZONES[0];
  return {
    map: mapId,
    x: Number(((zone.bounds.x0 + zone.bounds.x1) / 2).toFixed(1)),
    y: Number(((zone.bounds.y0 + zone.bounds.y1) / 2).toFixed(1)),
  };
}

/** Tính toán sự kiện hồ & biển câu đang hoạt động / đếm ngược hoàn toàn xác định theo mốc thời gian `nowMs` */
export function getActiveLakeEvent(nowMs: number = Date.now()): ActiveLakeEvent {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const cycleIdx = Math.floor(safeNow / EVENT_CYCLE_MS);
  const offsetMs = ((safeNow % EVENT_CYCLE_MS) + EVENT_CYCLE_MS) % EVENT_CYCLE_MS;
  const active = offsetMs < EVENT_ACTIVE_MS;

  // Khi đang diễn ra: dùng vùng của chu kỳ hiện tại; khi đang đếm ngược 2 phút: trỏ sẵn sang vùng kế tiếp
  // Chỉ xoay vòng trên 18 vùng thường trực (V1–V18) để mọi người chơi luôn tiếp cận được miễn phí
  const pool = PERMANENT_FISHING_ZONES.length > 0 ? PERMANENT_FISHING_ZONES : FISHING_ZONES;
  const targetCycle = active ? cycleIdx : cycleIdx + 1;
  const zoneIdx = ((targetCycle % pool.length) + pool.length) % pool.length;
  const zone = pool[zoneIdx] ?? FISHING_ZONES[0];
  const mapId = resolveZoneMapId(zone.id);
  const mapName = MAP_DISPLAY_NAME[mapId];
  const flavor = ZONE_FRENZY_FLAVOR[zone.id] ?? {
    title: '⚡ Cơn Sốt Đàn Cá Vàng',
    activeNote: `Đàn cá quý đang hội tụ dày đặc tại ${zone.name} (${mapName}) — cơ hội vàng thả câu ngay!`,
    previewNote: `Sóng nước tại ${zone.name} (${mapName}) đang gợn ánh vàng — đàn cá quý sắp đổ về.`,
  };
  const remainingMs = active ? EVENT_ACTIVE_MS - offsetMs : EVENT_CYCLE_MS - offsetMs;

  return {
    id: `frenzy_c${targetCycle}_z${zone.id}`,
    title: active ? flavor.title : '⏳ Sắp Bùng Nổ Sốt Cá Vàng',
    subtitle: active ? flavor.activeNote : flavor.previewNote,
    emoji: active ? '⚡' : zone.emoji,
    zoneId: zone.id,
    zoneName: zone.name,
    mapId,
    mapName,
    active,
    remainingMs: Math.max(0, remainingMs),
    rareMult: active ? 1.28 : 1.0,
    goldMult: active ? 1.2 : 1.0,
    color: zone.color,
  };
}

/** Lấy lịch trình 3 đợt Sốt Cá Vàng kế tiếp trên cả 4 thế giới để người chơi lên kế hoạch di chuyển */
export function getUpcomingLakeEvents(nowMs: number = Date.now(), count = 3): UpcomingLakeEvent[] {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const cycleIdx = Math.floor(safeNow / EVENT_CYCLE_MS);
  const offsetMs = ((safeNow % EVENT_CYCLE_MS) + EVENT_CYCLE_MS) % EVENT_CYCLE_MS;
  const active = offsetMs < EVENT_ACTIVE_MS;

  // Nếu đang diễn ra cycleIdx → đợt kế tiếp là cycleIdx + 1, +2, +3
  // Nếu đang đếm ngược sang cycleIdx + 1 → 3 đợt tiếp theo sau đợt đang đếm ngược là +2, +3, +4
  const startOffset = active ? 1 : 2;
  const list: UpcomingLakeEvent[] = [];

  const pool = PERMANENT_FISHING_ZONES.length > 0 ? PERMANENT_FISHING_ZONES : FISHING_ZONES;
  for (let i = 0; i < count; i++) {
    const cIdx = cycleIdx + startOffset + i;
    const zIdx = ((cIdx % pool.length) + pool.length) % pool.length;
    const zone = pool[zIdx] ?? FISHING_ZONES[0];
    const mapId = resolveZoneMapId(zone.id);
    const mapName = MAP_DISPLAY_NAME[mapId];
    const startsAtMs = cIdx * EVENT_CYCLE_MS;
    const startsInMs = Math.max(0, startsAtMs - safeNow);
    const flavor = ZONE_FRENZY_FLAVOR[zone.id]?.activeNote ?? zone.desc;

    list.push({
      cycleIndex: cIdx,
      zoneId: zone.id,
      zoneName: zone.name,
      zoneSub: zone.sub,
      mapId,
      mapName,
      emoji: zone.emoji,
      color: zone.color,
      startsInMs,
      startsAtMs,
      flavor,
    });
  }

  return list;
}

/** Định dạng đếm ngược dạng `mm:ss` sắc nét cho bảng sự kiện */
export function formatEventCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Định dạng thời gian dài hơn (`Xh Yp` nếu >= 1 giờ, ngược lại `mm:ss`) */
export function formatLongCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  if (totalSec >= 3600) {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return `${h}g ${String(m).padStart(2, '0')}p`;
  }
  return formatEventCountdown(ms);
}

// =========================================================================
// ⏳ 2 THẾ GIỚI KHUNG GIỜ ĐẶC BIỆT (TIME-GATED WORLDS)
// =========================================================================

export const WARP_PASS_DURATION_MS = 15 * 60_000;

export const WARP_PASS_COST: Record<TimedMapId, { gold: number; shells: number }> = {
  sunset_mirage: { gold: 12000, shells: 5 },
  starfall_abyss: { gold: 18000, shells: 6 },
};

export interface TimedMapConfig {
  id: TimedMapId;
  name: string;
  shortName: string;
  emoji: string;
  zoneIds: [number, number];
  entryZoneId: number;
  spawn: [number, number];
  eventTitle: string;
  eventEmoji: string;
  eventDesc: string;
  scheduleText: string;
  rareMult: number;
  goldMult: number;
  mutationId: FishMutationId;
  mutationMult: number;
  accent: string;
  accentSecondary: string;
  bannerGradient: string;
  passCost: { gold: number; shells: number };
}

export const TIMED_MAP_IDS: TimedMapId[] = ['sunset_mirage', 'starfall_abyss'];

export const TIMED_MAPS_CONFIG: Record<TimedMapId, TimedMapConfig> = {
  sunset_mirage: {
    id: 'sunset_mirage',
    name: 'Đảo Ảo Ảnh Hoàng Hôn',
    shortName: 'Ảo Ảnh Hoàng Hôn',
    emoji: '🌅',
    zoneIds: [19, 20],
    entryZoneId: 19,
    spawn: [18, 36],
    eventTitle: 'Nhật Thực Hoàng Kim',
    eventEmoji: '🌅',
    eventDesc: 'Mặt biển gương phản chiếu ráng chiều vàng hồng — cá hiếm +32%, đột biến Nhật Thực ×1.38, thưởng +22% vàng!',
    scheduleText: '05:00–08:00 · 16:00–19:00 & mỗi giờ chẵn :00–:20',
    rareMult: 1.32,
    goldMult: 1.22,
    mutationId: 'solar',
    mutationMult: 1.38,
    accent: '#fb923c',
    accentSecondary: '#f472b6',
    bannerGradient: 'linear-gradient(135deg, #431407 0%, #9a3412 38%, #db2777 78%, #fbbf24 100%)',
    passCost: WARP_PASS_COST.sunset_mirage,
  },
  starfall_abyss: {
    id: 'starfall_abyss',
    name: 'Đầm Tinh Vân Sao Băng',
    shortName: 'Đầm Sao Băng',
    emoji: '🌠',
    zoneIds: [21, 22],
    entryZoneId: 21,
    spawn: [36, 40],
    eventTitle: 'Mưa Sao Băng',
    eventEmoji: '🌠',
    eventDesc: 'Đầm tinh vân thiên thạch rực sáng sao băng — cá hiếm +32%, đột biến Tinh Vân ×1.45, thưởng +25% vàng!',
    scheduleText: '19:00–03:00 & mỗi giờ lẻ :30–:50',
    rareMult: 1.32,
    goldMult: 1.25,
    mutationId: 'nebula',
    mutationMult: 1.45,
    accent: '#818cf8',
    accentSecondary: '#22d3ee',
    bannerGradient: 'linear-gradient(135deg, #0f0728 0%, #312e81 42%, #6d28d9 74%, #0891b2 100%)',
    passCost: WARP_PASS_COST.starfall_abyss,
  },
};

export function isTimedMap(mapId: string): mapId is TimedMapId {
  return mapId === 'sunset_mirage' || mapId === 'starfall_abyss';
}

function isNaturallyOpenAtMinute(mapId: TimedMapId, hour: number, minute: number): boolean {
  if (mapId === 'sunset_mirage') {
    if ((hour >= 5 && hour < 8) || (hour >= 16 && hour < 19)) return true;
    return hour % 2 === 0 && minute < 20;
  }
  // starfall_abyss
  if (hour >= 19 || hour < 3) return true;
  return hour % 2 === 1 && minute >= 30 && minute < 50;
}

function fmtHHMM(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export interface TimedMapStatus {
  isTimed: boolean;
  open: boolean;
  accessViaPass: boolean;
  naturalOpen: boolean;
  remainingMs: number;
  passRemainingMs: number;
  naturalRemainingMs: number;
  nextOpenMs: number;
  nextOpenLabel: string;
  scheduleText: string;
  eventTitle: string;
  eventEmoji: string;
  rareMult: number;
  goldMult: number;
  accent: string;
}

/** Kiểm tra trạng thái mở cổng của một thế giới câu cá (theo giờ máy người chơi + Vé Mở Cổng 15 phút) */
export function getTimedMapStatus(
  mapId: string,
  nowMs: number = Date.now(),
  mapPasses?: Record<string, number>,
): TimedMapStatus {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  if (!isTimedMap(mapId)) {
    return {
      isTimed: false,
      open: true,
      accessViaPass: false,
      naturalOpen: true,
      remainingMs: 0,
      passRemainingMs: 0,
      naturalRemainingMs: 0,
      nextOpenMs: 0,
      nextOpenLabel: 'Mở 24/7',
      scheduleText: 'Mở cửa tự do 24/7',
      eventTitle: 'Mở cửa tự do',
      eventEmoji: '⛵',
      rareMult: 1,
      goldMult: 1,
      accent: '#38bdf8',
    };
  }

  const cfg = TIMED_MAPS_CONFIG[mapId];
  const passExp = Number(mapPasses?.[mapId] ?? 0);
  const passRemainingMs = passExp > safeNow ? passExp - safeNow : 0;

  const cur = new Date(safeNow);
  const naturalOpen = isNaturallyOpenAtMinute(mapId, cur.getHours(), cur.getMinutes());
  const curMinStart = Math.floor(safeNow / 60_000) * 60_000;

  let naturalRemainingMs = 0;
  let nextOpenMs = 0;
  let nextOpenLabel = fmtHHMM(cur);

  // Quét từng phút (tối đa 24 giờ = 1440 phút) để tính chính xác mốc đóng/mở kế tiếp (kể cả qua nửa đêm)
  if (naturalOpen) {
    let closeAt = curMinStart + 60_000;
    for (let i = 1; i <= 1440; i++) {
      const probe = curMinStart + i * 60_000;
      const pd = new Date(probe);
      if (!isNaturallyOpenAtMinute(mapId, pd.getHours(), pd.getMinutes())) {
        closeAt = probe;
        break;
      }
      closeAt = probe + 60_000;
    }
    naturalRemainingMs = Math.max(0, closeAt - safeNow);
  } else {
    let openAt = curMinStart + 60_000;
    for (let i = 1; i <= 1440; i++) {
      const probe = curMinStart + i * 60_000;
      const pd = new Date(probe);
      if (isNaturallyOpenAtMinute(mapId, pd.getHours(), pd.getMinutes())) {
        openAt = probe;
        nextOpenLabel = fmtHHMM(pd);
        break;
      }
    }
    nextOpenMs = Math.max(0, openAt - safeNow);
  }

  const accessViaPass = !naturalOpen && passRemainingMs > 0;
  const open = naturalOpen || passRemainingMs > 0;
  const remainingMs = open ? Math.max(naturalRemainingMs, passRemainingMs) : 0;

  return {
    isTimed: true,
    open,
    accessViaPass,
    naturalOpen,
    remainingMs,
    passRemainingMs,
    naturalRemainingMs,
    nextOpenMs,
    nextOpenLabel,
    scheduleText: cfg.scheduleText,
    eventTitle: cfg.eventTitle,
    eventEmoji: cfg.eventEmoji,
    rareMult: cfg.rareMult,
    goldMult: cfg.goldMult,
    accent: cfg.accent,
  };
}

// =========================================================================
// 🏆 GIẢI ĐẤU CÂU CÁ THEO GIỜ (HOURLY FISHING DERBY)
// =========================================================================

export type DerbyObjectiveKind = 'fish_count' | 'total_kg' | 'rare_count';

export interface DerbyTierDef {
  tier: number;
  label: string;
  target: number;
  reward: Reward;
  titleReward?: string;
}

export interface HourlyDerbyInfo {
  hourKey: string;
  active: boolean; // true trong phút :00–:45, false trong 15 phút nghỉ :45–:00
  remainingMs: number;
  startsInMs: number;
  kind: DerbyObjectiveKind;
  title: string;
  emoji: string;
  unit: string;
  desc: string;
  tiers: [DerbyTierDef, DerbyTierDef, DerbyTierDef];
}

const DERBY_TEMPLATES: {
  kind: DerbyObjectiveKind;
  title: string;
  emoji: string;
  unit: string;
  desc: string;
  targets: [number, number, number];
}[] = [
  {
    kind: 'fish_count',
    title: 'Đua Số Lượng Cá',
    emoji: '🎣',
    unit: 'con',
    desc: 'Câu đủ số lượng cá bất kỳ trong khung giờ :00–:45 để mở 3 rương thưởng.',
    targets: [10, 24, 42],
  },
  {
    kind: 'total_kg',
    title: 'Vua Trọng Lượng',
    emoji: '⚖️',
    unit: 'kg',
    desc: 'Tích lũy tổng cân nặng cá câu được trong giờ để rinh Vàng, Kim Cương & Sò Biển.',
    targets: [22, 65, 140],
  },
  {
    kind: 'rare_count',
    title: 'Thợ Săn Cá Hiếm',
    emoji: '💎',
    unit: 'cá hiếm',
    desc: 'Câu cá từ phẩm Hiếm (Rare) trở lên trong giờ để nhận thưởng cao cấp.',
    targets: [4, 11, 22],
  },
];

export function getHourlyDerby(nowMs: number = Date.now()): HourlyDerbyInfo {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const d = new Date(safeNow);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hr = String(d.getHours()).padStart(2, '0');
  const hourKey = `${y}-${mo}-${day}-${hr}`;

  const hourStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), 0, 0, 0).getTime();
  const elapsed = safeNow - hourStart;
  const activeMs = 45 * 60_000;
  const hourMs = 60 * 60_000;
  const active = elapsed < activeMs;
  const remainingMs = active ? Math.max(0, activeMs - elapsed) : Math.max(0, hourMs - elapsed);

  const hashIdx = (d.getDate() * 24 + d.getHours()) % DERBY_TEMPLATES.length;
  const tpl = DERBY_TEMPLATES[hashIdx] ?? DERBY_TEMPLATES[0];

  return {
    hourKey,
    active,
    remainingMs,
    startsInMs: active ? 0 : remainingMs,
    kind: tpl.kind,
    title: tpl.title,
    emoji: tpl.emoji,
    unit: tpl.unit,
    desc: tpl.desc,
    tiers: [
      {
        tier: 0,
        label: 'Rương Đồng',
        target: tpl.targets[0],
        reward: { gold: 350, gems: 1 },
      },
      {
        tier: 1,
        label: 'Rương Bạc',
        target: tpl.targets[1],
        reward: { gold: 900, gems: 3, shells: 1 },
      },
      {
        tier: 2,
        label: 'Rương Vàng',
        target: tpl.targets[2],
        reward: { gold: 2000, gems: 6, shells: 2, titles: ['title_derby_champion'] },
        titleReward: 'title_derby_champion',
      },
    ],
  };
}

// =========================================================================
// 🪙 TRIỀU VÀNG CHỢ NỔI (GOLDEN TIDE MARKET SURGE — +35% VÀNG BÁN CÁ)
// =========================================================================

export interface GoldenTideStatus {
  active: boolean;
  sellMult: number;
  bonusPct: number;
  remainingMs: number;
  nextOpenMs: number;
  nextOpenLabel: string;
  title: string;
  emoji: string;
  scheduleText: string;
}

/** Triều Vàng Chợ Nổi diễn ra phút :20–:30 và :50–:00 mỗi giờ (+18% Vàng bán cá!) */
export function getGoldenTideStatus(nowMs: number = Date.now()): GoldenTideStatus {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const d = new Date(safeNow);
  const hourStart = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), 0, 0, 0).getTime();
  const min = d.getMinutes();

  let active = false;
  let remainingMs = 0;
  let nextOpenMs = 0;
  let nextOpenAt = hourStart + 20 * 60_000;

  if (min >= 20 && min < 30) {
    active = true;
    remainingMs = Math.max(0, hourStart + 30 * 60_000 - safeNow);
    nextOpenAt = hourStart + 50 * 60_000;
  } else if (min >= 50) {
    active = true;
    remainingMs = Math.max(0, hourStart + 60 * 60_000 - safeNow);
    nextOpenAt = hourStart + 80 * 60_000;
  } else if (min < 20) {
    active = false;
    nextOpenAt = hourStart + 20 * 60_000;
    nextOpenMs = Math.max(0, nextOpenAt - safeNow);
  } else {
    active = false;
    nextOpenAt = hourStart + 50 * 60_000;
    nextOpenMs = Math.max(0, nextOpenAt - safeNow);
  }

  return {
    active,
    sellMult: active ? 1.18 : 1.0,
    bonusPct: 18,
    remainingMs,
    nextOpenMs,
    nextOpenLabel: fmtHHMM(new Date(nextOpenAt)),
    title: 'Triều Vàng Chợ Nổi',
    emoji: '🪙',
    scheduleText: 'Phút :20–:30 & :50–:00 mỗi giờ',
  };
}

// =========================================================================
// 🗓️ TỔNG HỢP SỰ KIỆN THẾ GIỚI & LỊCH 24H
// =========================================================================

export type WorldEventKind = 'frenzy' | 'timed_map' | 'golden_tide' | 'derby';

export interface WorldEventSpotlight {
  id: string;
  kind: WorldEventKind;
  title: string;
  subtitle: string;
  emoji: string;
  active: boolean;
  viaPass?: boolean;
  countdownMs: number;
  countdownLabel: string;
  accent: string;
  tags: string[]; // tối đa 3 tag ngắn gọn
  mapId?: EventMapId;
  zoneId?: number;
  ctaLabel: string;
  action: 'teleport' | 'open_fishbag' | 'open_derby' | 'open_timed';
}

export function getActiveWorldEvents(
  nowMs: number = Date.now(),
  mapPasses?: Record<string, number>,
): WorldEventSpotlight[] {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const frenzy = getActiveLakeEvent(safeNow);
  const sunset = getTimedMapStatus('sunset_mirage', safeNow, mapPasses);
  const starfall = getTimedMapStatus('starfall_abyss', safeNow, mapPasses);
  const tide = getGoldenTideStatus(safeNow);
  const derby = getHourlyDerby(safeNow);

  const items: WorldEventSpotlight[] = [
    {
      id: frenzy.id,
      kind: 'frenzy',
      title: frenzy.active ? 'Sốt Đàn Cá Vàng' : 'Sắp Sốt Cá Vàng',
      subtitle: `${frenzy.zoneName} · ${frenzy.mapName}`,
      emoji: frenzy.active ? '⚡' : frenzy.emoji,
      active: frenzy.active,
      countdownMs: frenzy.remainingMs,
      countdownLabel: formatEventCountdown(frenzy.remainingMs),
      accent: '#facc15',
      tags: ['+28% Hiếm', '+20% Vàng', `V${frenzy.zoneId}`],
      mapId: frenzy.mapId,
      zoneId: frenzy.zoneId,
      ctaLabel: 'Tới Ngay',
      action: 'teleport',
    },
    {
      id: 'timed_sunset_mirage',
      kind: 'timed_map',
      title: TIMED_MAPS_CONFIG.sunset_mirage.name,
      subtitle: sunset.open
        ? `${sunset.eventTitle} · V19–V20`
        : `Mở lúc ${sunset.nextOpenLabel} · V19–V20`,
      emoji: '🌅',
      active: sunset.open,
      viaPass: sunset.accessViaPass,
      countdownMs: sunset.open ? sunset.remainingMs : sunset.nextOpenMs,
      countdownLabel: formatLongCountdown(sunset.open ? sunset.remainingMs : sunset.nextOpenMs),
      accent: TIMED_MAPS_CONFIG.sunset_mirage.accent,
      tags: ['+32% Hiếm', '🌅 Đột biến ×1.38', '+22% Vàng'],
      mapId: 'sunset_mirage',
      zoneId: 19,
      ctaLabel: sunset.open ? 'Vào Ngay' : 'Mở Cổng',
      action: sunset.open ? 'teleport' : 'open_timed',
    },
    {
      id: 'timed_starfall_abyss',
      kind: 'timed_map',
      title: TIMED_MAPS_CONFIG.starfall_abyss.name,
      subtitle: starfall.open
        ? `${starfall.eventTitle} · V21–V22`
        : `Mở lúc ${starfall.nextOpenLabel} · V21–V22`,
      emoji: '🌠',
      active: starfall.open,
      viaPass: starfall.accessViaPass,
      countdownMs: starfall.open ? starfall.remainingMs : starfall.nextOpenMs,
      countdownLabel: formatLongCountdown(starfall.open ? starfall.remainingMs : starfall.nextOpenMs),
      accent: TIMED_MAPS_CONFIG.starfall_abyss.accent,
      tags: ['+32% Hiếm', '🌌 Đột biến ×1.45', '+25% Vàng'],
      mapId: 'starfall_abyss',
      zoneId: 21,
      ctaLabel: starfall.open ? 'Vào Ngay' : 'Mở Cổng',
      action: starfall.open ? 'teleport' : 'open_timed',
    },
    {
      id: 'golden_tide',
      kind: 'golden_tide',
      title: tide.title,
      subtitle: tide.active ? 'Thương gia thu mua giá cao!' : `Đợt sau lúc ${tide.nextOpenLabel}`,
      emoji: '🪙',
      active: tide.active,
      countdownMs: tide.active ? tide.remainingMs : tide.nextOpenMs,
      countdownLabel: formatEventCountdown(tide.active ? tide.remainingMs : tide.nextOpenMs),
      accent: '#fbbf24',
      tags: ['+18% Bán cá', '10 phút'],
      ctaLabel: 'Mở Kho Cá',
      action: 'open_fishbag',
    },
    {
      id: `derby_${derby.hourKey}`,
      kind: 'derby',
      title: `Giải Giờ: ${derby.title}`,
      subtitle: derby.active ? 'Đang tính điểm (:00–:45)' : 'Giải lao — sắp mở giờ mới',
      emoji: '🏆',
      active: derby.active,
      countdownMs: derby.remainingMs,
      countdownLabel: formatEventCountdown(derby.remainingMs),
      accent: '#34d399',
      tags: ['3 Rương quà', '🐚 Sò Biển', '💎 KC'],
      ctaLabel: 'Xem Mốc',
      action: 'open_derby',
    },
  ];

  return items.sort((a, b) => Number(b.active) - Number(a.active));
}

export interface DailyTimelineSlot {
  hour: number;
  label: string;
  isCurrent: boolean;
  sunsetNatural: boolean;
  sunsetPortal: boolean;
  starfallNatural: boolean;
  starfallPortal: boolean;
  derbyMinuteRange: string;
  goldenTideRanges: [string, string];
}

export interface DailyEventTimeline {
  currentHour: number;
  currentMinute: number;
  /** 0..1 vị trí vạch "Bây giờ" trên thanh 24 giờ */
  currentDayFraction: number;
  nowLabel: string;
  hours: DailyTimelineSlot[];
}

export function getDailyEventTimeline(nowMs: number = Date.now()): DailyEventTimeline {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const d = new Date(safeNow);
  const curH = d.getHours();
  const curM = d.getMinutes();

  const hours: DailyTimelineSlot[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    isCurrent: hour === curH,
    sunsetNatural: (hour >= 5 && hour < 8) || (hour >= 16 && hour < 19),
    sunsetPortal: hour % 2 === 0 && !((hour >= 5 && hour < 8) || (hour >= 16 && hour < 19)),
    starfallNatural: hour >= 19 || hour < 3,
    starfallPortal: hour % 2 === 1 && !(hour >= 19 || hour < 3),
    derbyMinuteRange: ':00–:45',
    goldenTideRanges: [':20–:30', ':50–:00'],
  }));

  return {
    currentHour: curH,
    currentMinute: curM,
    currentDayFraction: (curH * 60 + curM) / 1440,
    nowLabel: fmtHHMM(d),
    hours,
  };
}

// =========================================================================
// ✨ HỆ THỐNG ĐỘT BIẾN CÁ (FISH MUTATIONS)
// =========================================================================

export interface FishMutationDef {
  id: FishMutationId;
  name: string;
  shortName: string;
  emoji: string;
  color: string;
  glow: string;
  priceMult: number;
  desc: string;
}

/** Thứ tự ưu tiên roll (hiếm nhất trước) để buff chồng nhau không bị đột biến thường nuốt mất */
export const FISH_MUTATION_ORDER: FishMutationId[] = ['nebula', 'solar', 'golden', 'frost', 'crystal'];

export const FISH_MUTATIONS: Record<FishMutationId, FishMutationDef> = {
  nebula: {
    id: 'nebula',
    name: 'Đột Biến Tinh Vân',
    shortName: 'Tinh Vân',
    emoji: '🌌',
    color: '#c084fc',
    glow: '#22d3ee',
    priceMult: 2.8,
    desc: 'Thân cá mang dải ngân hà lấp lánh ánh sao băng · Giá bán ×2.8',
  },
  solar: {
    id: 'solar',
    name: 'Đột Biến Nhật Thực',
    shortName: 'Nhật Thực',
    emoji: '🌅',
    color: '#fb923c',
    glow: '#fde047',
    priceMult: 2.5,
    desc: 'Tỏa hào quang hoàng hôn vàng hồng rực rỡ · Giá bán ×2.5',
  },
  golden: {
    id: 'golden',
    name: 'Đột Biến Ánh Kim',
    shortName: 'Ánh Kim',
    emoji: '✨',
    color: '#facc15',
    glow: '#fef08a',
    priceMult: 2.2,
    desc: 'Toàn thân phủ lớp vảy vàng 24K óng ánh · Giá bán ×2.2',
  },
  frost: {
    id: 'frost',
    name: 'Đột Biến Băng Pha Lê',
    shortName: 'Băng Pha Lê',
    emoji: '❄️',
    color: '#38bdf8',
    glow: '#bae6fd',
    priceMult: 1.9,
    desc: 'Kết tinh sương băng Bắc Cực long lanh · Giá bán ×1.9',
  },
  crystal: {
    id: 'crystal',
    name: 'Đột Biến Pha Lê',
    shortName: 'Pha Lê',
    emoji: '💎',
    color: '#e879f9',
    glow: '#f5d0fe',
    priceMult: 1.8,
    desc: 'Trong suốt tán sắc bảy màu như ngọc quý · Giá bán ×1.8',
  },
};

export const GOLDEN_SPOT_RARE_MULT = 1.32;
export const GOLDEN_SPOT_SUPER_MULT = 1.45;
export const GOLDEN_SPOT_MUTATION_MULT = 1.22;

export interface RollMutationInput {
  zoneId: number;
  mapId?: string;
  nowMs?: number;
  perfectHook?: boolean;
  hotspot?: boolean;
  goldenSpot?: boolean;
  comboStreak?: number;
  luckBonus?: number;
}

/**
 * Quay đột biến cá theo thứ tự ưu tiên nghiêm ngặt: `nebula > solar > golden > frost > crystal`.
 * - Dùng đường cong logarit chống cộng dồn quá đà để cá Đột Biến thật sự quý hiếm & có giá trị sưu tầm!
 */
export function rollFishMutation(opts: RollMutationInput): FishMutationId | undefined {
  const mapId = opts.mapId ?? resolveZoneMapId(opts.zoneId);
  const streak = Math.max(0, Math.floor(opts.comboStreak ?? 0));
  const streakMult = 1 + Math.min(0.24, streak * 0.024);
  const perfectMult = opts.perfectHook ? 1.24 : 1.0;
  const hotspotMult = opts.hotspot ? 1.16 : 1.0;
  const luckMult = 1 + Math.max(0, Math.min(0.5, (opts.luckBonus ?? 0) * 0.45));
  const frenzyEv = opts.nowMs ? getActiveLakeEvent(opts.nowMs) : null;
  const frenzyMult = frenzyEv && frenzyEv.active && frenzyEv.zoneId === opts.zoneId ? 1.15 : 1.0;
  const goldenMult = opts.goldenSpot ? GOLDEN_SPOT_MUTATION_MULT : 1.0;

  const rawBoost = streakMult * perfectMult * hotspotMult * luckMult * frenzyMult * goldenMult;
  const boost = rawBoost <= 1 ? 1 : Math.min(2.3, 1 + Math.log1p(rawBoost - 1) * 0.72);

  const isStarfall = mapId === 'starfall_abyss' || opts.zoneId === 21 || opts.zoneId === 22;
  const isSunset = mapId === 'sunset_mirage' || opts.zoneId === 19 || opts.zoneId === 20;
  const isFrostZone = mapId === 'aurora_fjord' || opts.zoneId === 6;

  const chanceById: Record<FishMutationId, number> = {
    nebula: Math.min(0.045, (isStarfall ? 0.018 : 0.0012) * boost),
    solar: Math.min(0.042, (isSunset ? 0.018 : 0.0015) * boost),
    golden: Math.min(0.038, (frenzyMult > 1 ? 0.011 : 0.0052) * boost),
    frost: Math.min(0.038, (isFrostZone ? 0.016 : 0.0032) * boost),
    crystal: Math.min(0.035, 0.0072 * boost),
  };

  for (const id of FISH_MUTATION_ORDER) {
    if (Math.random() < chanceById[id]) {
      return id;
    }
  }
  return undefined;
}
