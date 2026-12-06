// =========================================================================
// 🌦️ HỆ THỐNG THỜI TIẾT, GIÓ & KHÍ HẬU THEO VÙNG (6 THẾ GIỚI × 4 MÙA)
// =========================================================================

import type { FishingMapId, WeatherId, WeatherTotemId } from '../types';
import { seededRand } from '../utils';
import { getCurrentSeason, type SeasonId } from './seasons';

export type { WeatherId };

/** Mỗi đợt thời tiết kéo dài 4 phút thời gian thực (đồng bộ cho mọi người chơi) */
export const WEATHER_SLOT_MS = 4 * 60_000;

export const WEATHER_ORDER: WeatherId[] = ['clear', 'windy', 'fog', 'rain', 'storm'];

export interface WeatherDef {
  id: WeatherId;
  name: string;
  shortName: string;
  nightName?: string;
  auroraName?: string;
  emoji: string;
  nightEmoji?: string;
  auroraEmoji?: string;
  color: string;
  bg: string;
  /** Hệ số thời gian chờ cá cắn (< 1 là cắn nhanh hơn) */
  biteMult: number;
  /** Hệ số tăng tỉ lệ cá Hiếm / Sử Thi / Huyền Thoại */
  rareMult: number;
  /** Cộng thêm hệ số kích thước cá */
  sizeBonus: number;
  /** Hệ số nhân tỉ lệ Đột Biến */
  mutationMult: number;
  /** Độ khó kéo cá cộng thêm (sóng gió / sương mù / bão) */
  diffBonus: number;
  /** Tóm tắt ngắn gọn hiển thị trên HUD & thẻ thời tiết */
  summary: string;
  /** Nhóm cá hưởng lợi */
  fishHint: string;
  /** Mô tả chi tiết trong Hướng Dẫn */
  guideDesc: string;
}

export const WEATHERS: Record<WeatherId, WeatherDef> = {
  clear: {
    id: 'clear',
    name: 'Trời Quang',
    shortName: 'Quang',
    nightName: 'Đêm Quang Trăng',
    auroraName: 'Quang Lạnh',
    emoji: '☀️',
    nightEmoji: '🌙',
    auroraEmoji: '✨',
    color: '#fbbf24',
    bg: 'rgba(251, 191, 36, 0.16)',
    biteMult: 1.0,
    rareMult: 1.0,
    sizeBonus: 0,
    mutationMult: 1.0,
    diffBonus: 0,
    summary: 'Ổn định · Cá ưa Nắng tăng ×2.0',
    fishHint: 'Cá San Hô, Cá Vẹt, Cá Mặt Trời, Cá Hoàng Hôn, Cá Koi',
    guideDesc:
      'Mặt nước êm ả, tầm nhìn trong vắt và độ khó kéo chuẩn mực. Ban ngày trời quang mở khóa cá chỉ xuất hiện ban ngày (Cá Mặt Trời, Cá Thần Tiên Hạ Chí...) và tăng ×2.0 tỉ lệ loài ưa nắng.',
  },
  windy: {
    id: 'windy',
    name: 'Gió Mạnh',
    shortName: 'Gió Mạnh',
    auroraName: 'Gió Băng',
    emoji: '🍃',
    auroraEmoji: '🌬️',
    color: '#34d399',
    bg: 'rgba(52, 211, 153, 0.16)',
    biteMult: 0.92,
    rareMult: 1.08,
    sizeBonus: 0.05,
    mutationMult: 1.04,
    diffBonus: 0.03,
    summary: 'Cắn nhanh -8% · +8% Hiếm · +5% Cỡ · Mở cá Gió',
    fishHint: 'Cá Buồm, Cá Kiếm Xanh, Cá Đầu Búa Tuyết, Cá Hồi Chiến Binh, Cá Cờ Lửa',
    guideDesc:
      'Gió lớn khuấy động tầng nước giàu oxy khiến cá săn mồi bơi nhanh đổ ra săn mồi sát bờ. Mở khóa toàn bộ loài cá Độc Quyền Gió Mạnh & tăng ×2.0 cho cá bơi tốc độ cao (+3% độ khó kéo).',
  },
  fog: {
    id: 'fog',
    name: 'Sương Mù',
    shortName: 'Sương Mù',
    auroraName: 'Sương Băng',
    emoji: '🌫️',
    color: '#a78bfa',
    bg: 'rgba(167, 139, 250, 0.18)',
    biteMult: 1.04,
    rareMult: 1.12,
    sizeBonus: 0.03,
    mutationMult: 1.12,
    diffBonus: 0.04,
    summary: '+12% Hiếm · ×1.12 Đột Biến · Mở cá Sương Mù & gọi cá Đêm',
    fishHint: 'Cá Kiếm Sương Mù, Cá Vược Sương Mù, Cá Tuyết Pha Lê, Cá Chép Tuyết Liên, Sứa Trăng',
    guideDesc:
      'Màn sương dày đặc phủ kín mặt hồ đánh thức những loài sinh vật cổ quái và dạ quang. Đặc biệt, trời Sương Mù cho phép một số loài cá Ban Đêm vẫn xuất hiện được ngay cả ban ngày!',
  },
  rain: {
    id: 'rain',
    name: 'Mưa Rào',
    shortName: 'Mưa Rào',
    auroraName: 'Tuyết Rơi',
    emoji: '🌧️',
    auroraEmoji: '🌨️',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.18)',
    biteMult: 0.9,
    rareMult: 1.14,
    sizeBonus: 0.04,
    mutationMult: 1.08,
    diffBonus: 0.04,
    summary: 'Cắn nhanh -10% · +14% Hiếm · Mở toàn bộ cá Mưa',
    fishHint: 'Cá Hồi Mưa Xuân, Cá Tra Dầu, Cá Trê Đuôi Đỏ, Cá Bơn Bắc Âu, Hàn Băng Linh Kình',
    guideDesc:
      'Tiếng mưa rơi (hoặc Tuyết Rơi ở Vịnh Cực Quang) rửa trôi côn trùng xuống nước khiến cá đói kéo đàn đi ăn. Mở khóa toàn bộ cá Độc Quyền Mưa Rào và tăng ×2.0 tỉ lệ cá nước sâu/cá da trơn.',
  },
  storm: {
    id: 'storm',
    name: 'Giông Bão',
    shortName: 'Giông Bão',
    auroraName: 'Bão Tuyết',
    emoji: '⛈️',
    auroraEmoji: '❄️',
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.2)',
    biteMult: 0.86,
    rareMult: 1.26,
    sizeBonus: 0.12,
    mutationMult: 1.25,
    diffBonus: 0.09,
    summary: '+26% Hiếm · +12% Cỡ · ×1.25 Đột Biến · Mở cá Bão, Mưa & Gió!',
    fishHint: 'Cá Chình Điện, Cá Đuối Quỷ, Cá Mập Đầu Búa, Cá Mái Chèo Vực Thẳm, Cá Mập Sông Băng',
    guideDesc:
      'Cơn giông sấm chớp (hoặc Bão Tuyết Bắc Cực) là thời điểm săn cá khủng đỉnh cao nhất! Mở khóa ĐỒNG THỜI cả cá Giông Bão, cá Mưa Rào và cá Gió Mạnh — đổi lại cá quẫy mạnh hơn (+9% độ khó kéo).',
  },
};

export interface MapClimateProfile {
  label: string;
  desc: string;
  weights: Record<WeatherId, number>;
}

/** Khí hậu đặc trưng từng bản đồ (trọng số tổng = 100) */
export const MAP_CLIMATE_PROFILES: Record<FishingMapId, MapClimateProfile> = {
  lake: {
    label: 'Ôn Hòa 4 Mùa',
    desc: 'Khí hậu hài hòa, thay đổi đều giữa nắng quang, gió mát, sương mù Đầm Sương và mưa rào.',
    weights: { clear: 34, windy: 20, fog: 16, rain: 20, storm: 10 },
  },
  coral_island: {
    label: 'Biển Nhiệt Đới',
    desc: 'Nắng gió biển nhiều và thường xuất hiện Giông Bão Nhiệt Đới gọi các loài cá biển khơi hung dữ.',
    weights: { clear: 36, windy: 24, fog: 6, rain: 18, storm: 16 },
  },
  lantern_town: {
    label: 'Sông Cổ Sương Mưa',
    desc: 'Khí hậu ven sông ẩm ướt: Sương Mù Rừng Trúc và Mưa Phùn xuất hiện rất thường xuyên.',
    weights: { clear: 26, windy: 16, fog: 26, rain: 24, storm: 8 },
  },
  aurora_fjord: {
    label: 'Bắc Cực Băng Gió',
    desc: 'Gió Băng, Tuyết Rơi và Bão Tuyết dày đặc — thiên đường săn cá băng hà và thủy quái vùng cực.',
    weights: { clear: 24, windy: 26, fog: 12, rain: 22, storm: 16 },
  },
  sunset_mirage: {
    label: 'Biển Gương Hoàng Hôn',
    desc: 'Trời quang ráng chiều và gió biển lộng áp đảo, thỉnh thoảng có sương ảo ảnh & mưa bóng mây.',
    weights: { clear: 46, windy: 26, fog: 14, rain: 9, storm: 5 },
  },
  starfall_abyss: {
    label: 'Tinh Vân Vũ Trụ',
    desc: 'Trời sao quang hòa cùng Sương Tinh Vân, Gió Vũ Trụ và Bão Từ Sao Băng cực giàu năng lượng đột biến.',
    weights: { clear: 34, windy: 20, fog: 26, rain: 6, storm: 14 },
  },
};

/** Dịch chuyển xác suất thời tiết nhẹ theo 4 Mùa thực tế */
const SEASON_WEATHER_MULT: Record<SeasonId, Record<WeatherId, number>> = {
  spring: { clear: 1.0, windy: 0.95, fog: 1.2, rain: 1.28, storm: 0.85 },
  summer: { clear: 1.18, windy: 1.05, fog: 0.72, rain: 0.95, storm: 1.35 },
  autumn: { clear: 0.92, windy: 1.28, fog: 1.26, rain: 1.02, storm: 0.9 },
  winter: { clear: 0.88, windy: 1.22, fog: 1.12, rain: 1.2, storm: 1.22 },
};

function formatCountdownMMSS(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function weatherLabelForMap(
  weatherId: WeatherId,
  mapId: FishingMapId,
  nightNow = false,
): { name: string; emoji: string } {
  const def = WEATHERS[weatherId];
  if (mapId === 'aurora_fjord' && def.auroraName) {
    return { name: def.auroraName, emoji: def.auroraEmoji ?? def.emoji };
  }
  if (weatherId === 'clear' && nightNow && def.nightName) {
    return { name: def.nightName, emoji: def.nightEmoji ?? def.emoji };
  }
  return { name: def.name, emoji: def.emoji };
}

function rollWeatherForSlot(mapId: FishingMapId, slotIndex: number, seasonId: SeasonId): WeatherId {
  const profile = MAP_CLIMATE_PROFILES[mapId] ?? MAP_CLIMATE_PROFILES.lake;
  const sMult = SEASON_WEATHER_MULT[seasonId] ?? SEASON_WEATHER_MULT.spring;
  const entries = WEATHER_ORDER.map((id) => ({
    id,
    w: (profile.weights[id] ?? 10) * (sMult[id] ?? 1),
  }));
  const total = entries.reduce((sum, e) => sum + e.w, 0);
  let r = seededRand(`weather:${mapId}:${slotIndex}`) * total;
  for (const e of entries) {
    r -= e.w;
    if (r <= 0) return e.id;
  }
  return 'clear';
}

export interface NaturalWeatherState {
  id: WeatherId;
  def: WeatherDef;
  displayName: string;
  displayEmoji: string;
  slotIndex: number;
  remainingMs: number;
  remainingText: string;
  nextWeatherId: WeatherId;
  nextWeatherDef: WeatherDef;
  nextDisplayName: string;
  nextDisplayEmoji: string;
}

/** Lấy thời tiết tự nhiên hiện tại & dự báo đợt tiếp theo cho từng bản đồ */
export function getNaturalMapWeather(
  mapId: FishingMapId = 'lake',
  now: number = Date.now(),
  nightNow = false,
): NaturalWeatherState {
  const slotIndex = Math.floor(now / WEATHER_SLOT_MS);
  const seasonId = getCurrentSeason(now).id;
  const id = rollWeatherForSlot(mapId, slotIndex, seasonId);
  const nextSeasonId = getCurrentSeason((slotIndex + 1) * WEATHER_SLOT_MS).id;
  const nextWeatherId = rollWeatherForSlot(mapId, slotIndex + 1, nextSeasonId);
  const remainingMs = Math.max(0, (slotIndex + 1) * WEATHER_SLOT_MS - now);
  const curDisp = weatherLabelForMap(id, mapId, nightNow);
  const nextDisp = weatherLabelForMap(nextWeatherId, mapId, nightNow);
  return {
    id,
    def: WEATHERS[id],
    displayName: curDisp.name,
    displayEmoji: curDisp.emoji,
    slotIndex,
    remainingMs,
    remainingText: formatCountdownMMSS(remainingMs),
    nextWeatherId,
    nextWeatherDef: WEATHERS[nextWeatherId],
    nextDisplayName: nextDisp.name,
    nextDisplayEmoji: nextDisp.emoji,
  };
}

export interface EffectiveWeatherState extends NaturalWeatherState {
  isNightNow: boolean;
  isRainNow: boolean;
  isStormNow: boolean;
  isWindyNow: boolean;
  isFogNow: boolean;
  fromTotem: WeatherTotemId | null;
}

/** Thời tiết tự nhiên đồng bộ ngẫu nhiên toàn thế giới theo bản đồ + Ngày/Đêm (đã bỏ ghi đè Vật Tổ) */
export function getEffectiveWeather(
  mapId: FishingMapId = 'lake',
  now: number = Date.now(),
  baseNight = false,
  _totemId?: WeatherTotemId | null,
): EffectiveWeatherState {
  const isNightNow = baseNight;
  const nat = getNaturalMapWeather(mapId, now, isNightNow);
  const effId: WeatherId = nat.id;
  const disp = weatherLabelForMap(effId, mapId, isNightNow);
  return {
    ...nat,
    id: effId,
    def: WEATHERS[effId],
    displayName: disp.name,
    displayEmoji: disp.emoji,
    isNightNow,
    isRainNow: effId === 'rain' || effId === 'storm',
    isStormNow: effId === 'storm',
    isWindyNow: effId === 'windy' || effId === 'storm',
    isFogNow: effId === 'fog',
    fromTotem: null,
  };
}

/** Kiểm tra thời tiết hiện tại có thỏa mãn 1 điều kiện thời tiết yêu cầu không (Giông Bão bao gồm cả Mưa & Gió!) */
export function weatherMatches(
  current: WeatherId,
  target: WeatherId,
  _totemId?: WeatherTotemId | null,
): boolean {
  if (current === target) return true;
  if (current === 'storm' && (target === 'rain' || target === 'windy')) return true;
  return false;
}

export interface WeatherFishCriteria {
  rainOnly?: boolean;
  nightOnly?: boolean;
  dayOnly?: boolean;
  requiredWeathers?: WeatherId[];
  preferredWeathers?: WeatherId[];
  zoneId?: number;
}

export interface SpeciesWeatherEval {
  canSpawn: boolean;
  weightMult: number;
  status: 'exclusive_match' | 'exclusive_miss' | 'preferred_match' | 'preferred_normal' | 'neutral';
  /** Nhãn điều kiện ngắn gọn hiển thị trong Cẩm Nang & Hải Đồ */
  badges: { text: string; kind: 'req' | 'pref' | 'night' | 'day' }[];
  /** Câu tóm tắt điều kiện xuất hiện */
  hint: string;
}

const WEATHER_SHORT_TAG: Record<WeatherId, string> = {
  clear: '☀️ Quang',
  windy: '🍃 Gió Mạnh',
  fog: '🌫️ Sương Mù',
  rain: '🌧️ Mưa Rào',
  storm: '⛈️ Giông Bão',
};

/**
 * Đánh giá thống nhất điều kiện thời tiết & ngày/đêm cho 1 loài cá.
 * Dùng chung cho CẢ engine `rollFish()` lẫn giao diện Cẩm Nang / Hải Đồ để 100% khớp thực tế!
 */
export function evaluateSpeciesWeather(
  sp: WeatherFishCriteria,
  weatherId: WeatherId,
  isNightNow: boolean,
  totemId?: WeatherTotemId | null,
): SpeciesWeatherEval {
  const reqWeathers: WeatherId[] = sp.requiredWeathers?.length
    ? sp.requiredWeathers
    : sp.rainOnly
      ? ['rain', 'storm']
      : [];
  const prefWeathers: WeatherId[] = sp.preferredWeathers ?? [];

  const badges: { text: string; kind: 'req' | 'pref' | 'night' | 'day' }[] = [];
  if (sp.nightOnly) badges.push({ text: '🌙 Chỉ Ban Đêm', kind: 'night' });
  if (sp.dayOnly) badges.push({ text: '☀️ Ban Ngày', kind: 'day' });
  if (reqWeathers.length > 0) {
    const label = reqWeathers.map((w) => WEATHER_SHORT_TAG[w]).join(' / ');
    badges.push({ text: `Chỉ ${label}`, kind: 'req' });
  }
  if (prefWeathers.length > 0) {
    const label = prefWeathers.map((w) => WEATHER_SHORT_TAG[w]).join(' / ');
    badges.push({ text: `Ưa ${label} (×2)`, kind: 'pref' });
  }

  let canSpawn = true;
  let weightMult = 1.0;
  let hasExclusive = false;

  // 1. Điều kiện Ban Đêm (Sương Mù dày cũng cho phép cá đêm ló dạng ở tỉ lệ thấp hơn!)
  if (sp.nightOnly) {
    hasExclusive = true;
    if (isNightNow) {
      weightMult *= 2.35;
    } else if (weatherMatches(weatherId, 'fog', totemId)) {
      weightMult *= 0.9;
    } else {
      canSpawn = false;
      weightMult = 0;
    }
  }

  // 2. Điều kiện Ban Ngày (ưa nắng ấm ban ngày, ban đêm rất hiếm)
  if (sp.dayOnly && canSpawn) {
    if (!isNightNow) {
      weightMult *= 1.65;
    } else {
      weightMult *= 0.16;
    }
  }

  // 3. Điều kiện Thời Tiết Độc Quyền (requiredWeathers / rainOnly)
  if (reqWeathers.length > 0 && canSpawn) {
    hasExclusive = true;
    const matched = reqWeathers.some((w) => weatherMatches(weatherId, w, totemId));
    if (matched) {
      weightMult *= 2.4;
    } else {
      canSpawn = false;
      weightMult = 0;
    }
  }

  // 4. Điều kiện Thời Tiết Ưa Thích (tăng ×2.0 khi đúng, giảm nhẹ ×0.78 khi lệch)
  let prefMatched = false;
  if (prefWeathers.length > 0 && canSpawn) {
    prefMatched = prefWeathers.some((w) => weatherMatches(weatherId, w, totemId));
    weightMult *= prefMatched ? 2.0 : 0.78;
    // Đặc thù vi khí hậu V4 Đầm Sương Đom Đóm: luôn có sương nhẹ hỗ trợ cá ưa Sương Mù
    if (!prefMatched && sp.zoneId === 4 && prefWeathers.includes('fog')) {
      weightMult *= 1.35;
    }
  }

  const status: SpeciesWeatherEval['status'] = !canSpawn
    ? 'exclusive_miss'
    : hasExclusive
      ? 'exclusive_match'
      : prefMatched
        ? 'preferred_match'
        : prefWeathers.length > 0
          ? 'preferred_normal'
          : 'neutral';

  const parts: string[] = [];
  if (sp.nightOnly) parts.push('chỉ xuất hiện Ban Đêm (hoặc khi có Sương Mù)');
  if (sp.dayOnly) parts.push('hoạt động mạnh Ban Ngày');
  if (reqWeathers.length > 0) {
    parts.push(`chỉ xuất hiện khi ${reqWeathers.map((w) => WEATHER_SHORT_TAG[w]).join(' hoặc ')}`);
  }
  if (prefWeathers.length > 0) {
    parts.push(`tăng tỉ lệ ×2.0 khi ${prefWeathers.map((w) => WEATHER_SHORT_TAG[w]).join(' / ')}`);
  }
  const hint = parts.length > 0 ? parts.join(' · ') : 'Xuất hiện ổn định mọi thời tiết';

  return { canSpawn, weightMult, status, badges, hint };
}
