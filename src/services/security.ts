import type { GameState } from '../game/types';
import { ITEMS } from '../game/config/farm';
import { RODS, ROD_BY_ID, KITES } from '../game/config/shops';
import { BOBBERS, BOBBER_BOXES, REELS, REEL_BOXES } from '../game/config/tackle';
import { getRodMaxUpgrade } from '../game/config/rodUpgrade';
import { getEnchantSlotCount, sanitizeEnchantLine } from '../game/config/enchants';
import type { RodEnchantLine } from '../game/types';
import { BUFF_INFO } from '../game/config/buffs';
import { MONSTERS } from '../game/config/combat';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';

const SECRET_SALT = 'ntmh_secure_shield_v2_2026_@9k!';
const CONTROL_BIDI_RE = /[\x00-\x1F\x7F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;

/** Lọc sạch ký tự điều khiển, BiDi spoofing & gom khoảng trắng cho văn bản hiển thị / Realtime */
export function sanitizeRealtimeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_BIDI_RE, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/** Kiểm tra số hữu hạn và kẹp trong [min, max] (chống NaN / Infinity / tràn số từ gói Realtime) */
export function clampFinite(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function isValidUuid(raw: unknown): raw is string {
  return typeof raw === 'string' && UUID_RE.test(raw);
}

export function isSafeHexColor(raw: unknown, fallback = '#fde047'): string {
  return typeof raw === 'string' && HEX_COLOR_RE.test(raw) ? raw : fallback;
}

/** Bộ giới hạn tần suất theo (nhóm sự kiện, người gửi) có tự dọn bộ nhớ chống DoS */
export function createRemoteRateLimiter(maxEntries = 600) {
  const hits = new Map<string, number>();
  return {
    allow(bucket: string, senderId: string, minIntervalMs: number): boolean {
      const now = Date.now();
      const key = `${bucket}:${senderId}`;
      const prev = hits.get(key);
      if (prev !== undefined && now - prev < minIntervalMs) return false;
      hits.set(key, now);
      if (hits.size > maxEntries) {
        const cutoff = now - 60_000;
        for (const [k, ts] of hits.entries()) {
          if (ts < cutoff) hits.delete(k);
        }
        if (hits.size > maxEntries) {
          const oldest = hits.keys().next().value;
          if (oldest) hits.delete(oldest);
        }
      }
      return true;
    },
    clear() {
      hits.clear();
    },
  };
}

function deepFreeze<T>(obj: T, seen = new WeakSet<object>()): T {
  if (!obj || typeof obj !== 'object') return obj;
  if (seen.has(obj as object)) return obj;
  seen.add(obj as object);
  try {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      if (val && typeof val === 'object') deepFreeze(val, seen);
    }
  } catch {
    // bỏ qua nếu môi trường strict không cho phép
  }
  return obj;
}

/**
 * Thuật toán băm FNV-1a 64-bit tối ưu để tạo checksum toàn vẹn cho save
 */
function fnv1a64(str: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x5b79;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 16777619);
    h2 = Math.imul(h2 ^ (code + i), 16777619);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

/**
 * Tạo chữ ký xác thực toàn vẹn cho GameState dựa trên các chỉ số cốt lõi:
 * Vàng, Kim Cương, Cấp độ, XP, Thời điểm tick, Profile, Kho đồ
 */
export function generateSaveSignature(g: Partial<GameState>): string {
  if (!g) return '';
  const gold = Math.floor(g.gold || 0);
  const gems = Math.floor(g.gems || 0);
  const shells = Math.floor(g.shells || 0);
  const lvl = Math.floor(g.player?.level || 1);
  const xp = Math.floor(g.player?.xp || 0);
  const tick = Math.floor(g.lastTick || 0);
  const name = g.profile?.name || '';
  const weapon = g.player?.equip?.weapon || '';
  const armor = g.player?.equip?.armor || '';
  const invLen = Object.keys(g.inventory || {}).length;
  const rodCnt = Array.isArray(g.fishingGear?.rods) ? g.fishingGear.rods.length : 1;

  const payload = `${gold}:${gems}:${shells}:${lvl}:${xp}:${tick}:${name}:${weapon}:${armor}:${invLen}:${rodCnt}:${SECRET_SALT}`;
  return fnv1a64(payload);
}

/**
 * Kiểm tra tính toàn vẹn của save. Trả về true nếu hợp lệ, false nếu bị can thiệp bộ nhớ hoặc sửa file
 */
export function verifySaveIntegrity(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  const sig = data._sig;
  if (!sig || typeof sig !== 'string') return true; // Save cũ chưa có signature (cho phép nâng cấp lần đầu)
  const expected = generateSaveSignature(data);
  return sig === expected;
}

/**
 * Đóng băng (Object.freeze) toàn bộ catalog cấu hình game trong bộ nhớ
 * Chặn người dùng mở Console F12 sửa giá vật phẩm, dame vũ khí, tỉ lệ rớt
 */
let frozen = false;
export function freezeGameConfigs() {
  if (frozen) return;
  frozen = true;
  try {
    if (typeof Object.freeze === 'function') {
      deepFreeze(ITEMS);
      deepFreeze(RODS);
      deepFreeze(REELS);
      deepFreeze(BOBBERS);
      deepFreeze(REEL_BOXES);
      deepFreeze(BOBBER_BOXES);
      deepFreeze(KITES);
      deepFreeze(BUFF_INFO);
      deepFreeze(MONSTERS);
      deepFreeze(ALL_FISH_SPECIES);
    }
  } catch {
    // bỏ qua nếu môi trường strict không cho phép
  }
}

/**
 * Lọc và chuẩn hóa nghiêm ngặt GameState chống tràn số và hack giá trị âm
 */
export function sanitizeGameState(g: GameState): GameState {
  if (!g) return g;

  // Giới hạn vàng, kim cương, sò biển và điểm cộng hưởng
  g.gold = Math.min(Math.max(0, Math.floor(Number(g.gold) || 0)), 1_000_000_000_000);
  g.gems = Math.min(Math.max(0, Math.floor(Number(g.gems) || 0)), 10_000_000);
  g.shells = Math.min(Math.max(0, Math.floor(Number(g.shells) || 0)), 10_000_000);
  g.rodBoxResonance = Math.min(Math.max(0, Math.floor(Number(g.rodBoxResonance) || 0)), 100);
  g.reelBoxResonance = Math.min(Math.max(0, Math.floor(Number(g.reelBoxResonance) || 0)), 100);
  g.bobberBoxResonance = Math.min(Math.max(0, Math.floor(Number(g.bobberBoxResonance) || 0)), 100);
  if (typeof g.enchantRelics === 'number') {
    g.enchantRelics = Math.min(Math.max(0, Math.floor(g.enchantRelics || 0)), 99_999);
  }
  if (typeof g.cosmicRelics === 'number') {
    g.cosmicRelics = Math.min(Math.max(0, Math.floor(g.cosmicRelics || 0)), 99_999);
  }
  if (g.profile && typeof g.profile.name === 'string') {
    g.profile.name = sanitizeRealtimeText(g.profile.name, 24);
  }
  if (Array.isArray(g.memories) && g.memories.length > 200) {
    g.memories = g.memories.slice(-200);
  }
  if (g.fishing && Array.isArray(g.fishing.fishBag) && g.fishing.fishBag.length > 500) {
    // Cá mới câu được unshift vào đầu mảng — giữ 500 con mới nhất thay vì xóa nhầm cá mới câu!
    g.fishing.fishBag = g.fishing.fishBag.slice(0, 500);
  }

  // Giới hạn cấp và XP
  if (g.player) {
    g.player.level = Math.min(Math.max(1, Math.floor(Number(g.player.level) || 1)), 100);
    g.player.xp = Math.min(Math.max(0, Math.floor(Number(g.player.xp) || 0)), 500_000);
    g.player.hp = Math.min(Math.max(0, Math.floor(Number(g.player.hp) || 60)), 50_000);
  }

  // Chuẩn hóa kho đồ
  if (g.inventory && typeof g.inventory === 'object') {
    for (const [id, count] of Object.entries(g.inventory)) {
      if (typeof count !== 'number' || isNaN(count) || count <= 0) {
        delete g.inventory[id];
      } else {
        g.inventory[id] = Math.min(Math.floor(count), 99999);
      }
    }
  }

  // Chuẩn hóa hệ thống độ bền, cải tiến (giới hạn theo phẩm +2..+8), số lượt phù phép & kho vật liệu cần câu
  if (g.rodUpgrades && typeof g.rodUpgrades === 'object') {
    for (const [id, lv] of Object.entries(g.rodUpgrades)) {
      if (typeof lv !== 'number' || !Number.isFinite(lv) || lv <= 0) delete g.rodUpgrades[id];
      else g.rodUpgrades[id] = Math.min(getRodMaxUpgrade(id), Math.floor(lv));
    }
  }
  if (g.rodEnchantCount && typeof g.rodEnchantCount === 'object') {
    for (const [id, cnt] of Object.entries(g.rodEnchantCount)) {
      if (typeof cnt !== 'number' || !Number.isFinite(cnt) || cnt <= 0) {
        delete g.rodEnchantCount[id];
      } else {
        g.rodEnchantCount[id] = Math.min(999_999, Math.floor(cnt));
      }
    }
  }
  if (g.rodEnchantLines && typeof g.rodEnchantLines === 'object') {
    for (const [id, rawArr] of Object.entries(g.rodEnchantLines)) {
      const rod = ROD_BY_ID[id];
      if (!rod || !Array.isArray(rawArr)) {
        delete g.rodEnchantLines[id];
        continue;
      }
      const maxSlots = getEnchantSlotCount(rod.rarity);
      const maxLocks = Math.max(0, maxSlots - 1);
      const clean: RodEnchantLine[] = [];
      const seen = new Set<string>();
      let locks = 0;
      for (const item of rawArr) {
        const line = sanitizeEnchantLine(item, rod.rarity);
        if (!line || seen.has(line.stat) || clean.length >= maxSlots) continue;
        seen.add(line.stat);
        if (line.locked) {
          if (locks < maxLocks) locks++;
          else line.locked = false;
        }
        clean.push(line);
      }
      if (clean.length > 0) g.rodEnchantLines[id] = clean;
      else delete g.rodEnchantLines[id];
    }
  }
  if (g.pendingRodEnchant) {
    const p = g.pendingRodEnchant;
    const rod = p && typeof p.rodId === 'string' ? ROD_BY_ID[p.rodId] : undefined;
    if (!rod || !Array.isArray(p.lines)) {
      g.pendingRodEnchant = null;
    } else {
      const maxSlots = getEnchantSlotCount(rod.rarity);
      const maxLocks = Math.max(0, maxSlots - 1);
      const clean: RodEnchantLine[] = [];
      const seen = new Set<string>();
      let locks = 0;
      for (const item of p.lines) {
        const line = sanitizeEnchantLine(item, rod.rarity);
        if (!line || seen.has(line.stat) || clean.length >= maxSlots) continue;
        seen.add(line.stat);
        if (line.locked) {
          if (locks < maxLocks) locks++;
          else line.locked = false;
        }
        clean.push(line);
      }
      g.pendingRodEnchant = clean.length > 0
        ? {
            rodId: rod.id,
            lines: clean,
            cosmic: Boolean(p.cosmic),
            rolledAt: Number.isFinite(p.rolledAt) ? p.rolledAt : Date.now(),
          }
        : null;
    }
  }
  if (g.activeTotem) g.activeTotem = null;
  if (g.rodDurability && typeof g.rodDurability === 'object') {
    for (const [id, dur] of Object.entries(g.rodDurability)) {
      if (typeof dur !== 'number' || !Number.isFinite(dur)) delete g.rodDurability[id];
      else g.rodDurability[id] = Math.min(5000, Math.max(0, Math.round(dur)));
    }
  }
  if (g.reelDurability && typeof g.reelDurability === 'object') {
    for (const [id, dur] of Object.entries(g.reelDurability)) {
      if (typeof dur !== 'number' || !Number.isFinite(dur)) delete g.reelDurability[id];
      else g.reelDurability[id] = Math.min(5000, Math.max(0, Math.round(dur)));
    }
  }
  if (g.bobberDurability && typeof g.bobberDurability === 'object') {
    for (const [id, dur] of Object.entries(g.bobberDurability)) {
      if (typeof dur !== 'number' || !Number.isFinite(dur)) delete g.bobberDurability[id];
      else g.bobberDurability[id] = Math.min(5000, Math.max(0, Math.round(dur)));
    }
  }
  if (g.rodUpgradePity && typeof g.rodUpgradePity === 'object') {
    for (const [id, pct] of Object.entries(g.rodUpgradePity)) {
      if (typeof pct !== 'number' || !Number.isFinite(pct) || pct <= 0) delete g.rodUpgradePity[id];
      else g.rodUpgradePity[id] = Math.min(100, Math.floor(pct));
    }
  }
  if (g.rodMaterials && typeof g.rodMaterials === 'object') {
    for (const [id, count] of Object.entries(g.rodMaterials)) {
      if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) delete g.rodMaterials[id];
      else g.rodMaterials[id] = Math.min(99_999, Math.floor(count));
    }
  }
  if (g.rodShopDaily && typeof g.rodShopDaily === 'object') {
    const day = typeof g.rodShopDaily.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.rodShopDaily.day)
      ? g.rodShopDaily.day
      : '';
    const bought: Record<string, number> = {};
    if (g.rodShopDaily.bought && typeof g.rodShopDaily.bought === 'object') {
      for (const [id, cnt] of Object.entries(g.rodShopDaily.bought)) {
        if (typeof cnt === 'number' && Number.isFinite(cnt) && cnt > 0) {
          bought[id] = Math.min(999, Math.floor(cnt));
        }
      }
    }
    if (!day) delete g.rodShopDaily;
    else g.rodShopDaily = { day, bought };
  }
  if (g.fishCollectionClaims && typeof g.fishCollectionClaims === 'object') {
    for (const [k, v] of Object.entries(g.fishCollectionClaims)) {
      if (typeof v !== 'string' || v.length > 32) delete g.fishCollectionClaims[k];
    }
  }
  if (g.fishTradeDaily && typeof g.fishTradeDaily === 'object') {
    const day = typeof g.fishTradeDaily.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.fishTradeDaily.day)
      ? g.fishTradeDaily.day
      : '';
    const count = typeof g.fishTradeDaily.count === 'number' && Number.isFinite(g.fishTradeDaily.count)
      ? Math.min(50, Math.max(0, Math.floor(g.fishTradeDaily.count)))
      : 0;
    if (!day) delete g.fishTradeDaily;
    else g.fishTradeDaily = { day, count };
  }
  if (Array.isArray(g.processedTradeIds)) {
    g.processedTradeIds = g.processedTradeIds
      .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80)
      .slice(-120);
  }
  if (typeof g.rodBrokenCount === 'number') {
    g.rodBrokenCount = Math.min(999_999, Math.max(0, Math.floor(g.rodBrokenCount || 0)));
  }
  if (typeof g.reelBrokenCount === 'number') {
    g.reelBrokenCount = Math.min(999_999, Math.max(0, Math.floor(g.reelBrokenCount || 0)));
  }
  if (typeof g.bobberBrokenCount === 'number') {
    g.bobberBrokenCount = Math.min(999_999, Math.max(0, Math.floor(g.bobberBrokenCount || 0)));
  }

  // Gắn chữ ký bảo mật mới nhất
  (g as any)._sig = generateSaveSignature(g);

  return g;
}

/**
 * In cảnh báo an ninh lên Browser Console để răn đe
 */
export function initConsoleSecurityWarning() {
  if (typeof window === 'undefined' || !window.console || import.meta.env?.DEV) return;

  const titleStyle = 'color: #f59e0b; font-size: 18px; font-weight: bold;';
  const textStyle = 'color: #94a3b8; font-size: 12px; line-height: 1.5;';

  console.log('%cHồ Thanh Bình', titleStyle);
  console.log(
    '%cKhông dán mã lạ vào đây để bảo vệ tài khoản của bạn.',
    textStyle
  );
}
