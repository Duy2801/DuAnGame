import { CROP_BY_ID, ITEMS } from '../config/farm';
import { TIMED_MAPS_CONFIG, WARP_PASS_COST, WARP_PASS_DURATION_MS } from '../config/events';
import { COSMETICS, COSMETIC_BY_ID, COS_BOX_BY_ID, COS_DUP_GOLD, COS_SHOP_KINDS, fitsGender, type CosmeticDef, type CosmeticKind, type Gender, type RodRarity } from '../config/shops';
import { pickWeightedByVipTier } from '../config/shellShop';
import {
  FASHION_BOXES,
  FASHION_BOX_BY_ID,
  FASHION_DUP_REFUND,
  FASHION_PITY_MAX,
  STARTER_COSMETICS,
  cosmeticDirectPrice,
  type FashionBoxDef,
} from '../config/tackle';
import type { GameState, TimedMapId } from '../types';
import { DAY_MS, fail, fmt, fmtTime } from '../utils';
import { addItem, earnGold, spendGems, spendGold, spendShells } from './core';

// ---------------- Hệ thống Hạn Sử Dụng (1 / 3 / 7 Ngày · Vĩnh Viễn 0.0001%) cho mọi Khu Buôn Bán
// Khớp với server (docs/fishing-api.md): 1d 60% · 3d 30% · 7d ~10% · perm 0.0001% (1e-6)

export type DurationRoll = '1d' | '3d' | '7d' | 'perm';
export type DurationStatus = 'new' | 'upgraded_perm' | 'extended' | 'dup_perm';

/** Tỉ lệ ra hạn sử dụng khi mua / mở hộp: 60% 1 Ngày · 30% 3 Ngày · ~10% 7 Ngày · 0.0001% Vĩnh Viễn */
export const DURATION_ODDS: Record<DurationRoll, number> = {
  '1d': 0.6,
  '3d': 0.3,
  '7d': 0.099999,
  perm: 0.000001,
};

export const DURATION_DAYS: Record<Exclude<DurationRoll, 'perm'>, number> = { '1d': 1, '3d': 3, '7d': 7 };

/** nhãn ngắn của từng hạn (dùng chung cho kết quả mở hộp online/offline) */
export const DURATION_TEXT: Record<DurationRoll, string> = {
  '1d': '1 Ngày',
  '3d': '3 Ngày',
  '7d': '7 Ngày',
  perm: '♾️ VĨNH VIỄN (0.0001%)',
};

/** dòng mô tả tỉ lệ hạn sử dụng hiển thị ở các tiệm */
export const DURATION_ODDS_TEXT = '⏳ 1 Ngày (60%) · 3 Ngày (30%) · 7 Ngày (~10%) · ♾️ Vĩnh Viễn (0.0001%)';

const STARTER_PERM_IDS = new Set(['rod_bamboo', 'reel_wood', 'bobber_classic', 'bobber_gourd', ...STARTER_COSMETICS]);

/** Quay ngẫu nhiên hạn sử dụng theo DURATION_ODDS */
export function rollItemDuration(): DurationRoll {
  const r = Math.random();
  if (r < DURATION_ODDS.perm) return 'perm';
  if (r < DURATION_ODDS.perm + DURATION_ODDS['7d']) return '7d';
  if (r < DURATION_ODDS.perm + DURATION_ODDS['7d'] + DURATION_ODDS['3d']) return '3d';
  return '1d';
}

export function durationLabel(dur: DurationRoll, status?: DurationStatus): string {
  if (dur === 'perm') return status === 'upgraded_perm' ? '♾️ LÊN VĨNH VIỄN (0.0001%)' : DURATION_TEXT.perm;
  const days = DURATION_DAYS[dur];
  return status === 'extended' ? `⏳ Cộng dồn +${days} Ngày` : `⏳ ${DURATION_TEXT[dur]}`;
}

/** Kiểm tra món đã sở hữu có phải Vĩnh Viễn không */
export function isPermanent(g: GameState, id: string): boolean {
  if (STARTER_PERM_IDS.has(id)) return true;
  const exp = g.itemExpiry?.[id];
  return !exp || exp <= 0;
}

/** Số ms còn lại của món có hạn sử dụng (null nếu Vĩnh Viễn) */
export function expiryLeftMs(g: GameState, id: string, now = Date.now()): number | null {
  if (STARTER_PERM_IDS.has(id)) return null;
  const exp = g.itemExpiry?.[id];
  if (!exp || exp <= 0) return null;
  return Math.max(0, exp - now);
}

/** Nhãn hiển thị thời hạn của món đang sở hữu */
export function expiryBadgeText(g: GameState, id: string, now = Date.now()): string {
  const left = expiryLeftMs(g, id, now);
  if (left === null) return '♾️ Vĩnh viễn';
  if (left <= 0) return '⌛ Hết hạn';
  return `⏳ Còn ${fmtTime(left)}`;
}

/**
 * Áp dụng hạn sử dụng vừa quay được cho một vật phẩm/trang bị:
 * - Nếu đã sở hữu Vĩnh Viễn (`wasOwned && isPermanent`) → trả về `'dup_perm'` để quy đổi vàng.
 * - Nếu quay trúng `'perm'` (0.0001%) → xóa hạn sử dụng, trở thành Vĩnh Viễn trọn đời!
 * - Nếu quay ra `'1d'`, `'3d'` hoặc `'7d'` → gán hạn mới hoặc cộng dồn thêm ngày nếu đang còn hạn.
 */
export function applyItemDuration(
  g: GameState,
  id: string,
  dur: DurationRoll,
  wasOwned: boolean,
  now = Date.now(),
): DurationStatus {
  if (!g.itemExpiry) g.itemExpiry = {};
  if (STARTER_PERM_IDS.has(id)) {
    delete g.itemExpiry[id];
    return wasOwned ? 'dup_perm' : 'new';
  }
  if (wasOwned && isPermanent(g, id)) {
    return 'dup_perm';
  }
  if (dur === 'perm') {
    delete g.itemExpiry[id];
    return wasOwned ? 'upgraded_perm' : 'new';
  }
  const addMs = DURATION_DAYS[dur] * DAY_MS;
  if (wasOwned && g.itemExpiry[id] && g.itemExpiry[id] > now) {
    g.itemExpiry[id] += addMs;
    return 'extended';
  }
  g.itemExpiry[id] = now + addMs;
  return 'new';
}

/** Thu hồi các món đã hết hạn sử dụng (chạy định kỳ trong tickGame) */
export function purgeExpiredItems(g: GameState, now: number) {
  if (!g.itemExpiry) return;
  for (const [id, exp] of Object.entries(g.itemExpiry)) {
    if (!exp || now < exp) continue;
    delete g.itemExpiry[id];
    if (STARTER_PERM_IDS.has(id)) continue;

    // 1. Trang bị cũ
    if (g.player.owned.includes(id)) {
      g.player.owned = g.player.owned.filter((x) => x !== id);
      if (g.player.equip.weapon === id) g.player.equip.weapon = null;
      if (g.player.equip.armor === id) g.player.equip.armor = null;
      if (g.player.equip.accessory === id) g.player.equip.accessory = null;
    }
    // 2. Cần câu
    if (g.fishingGear.rods.includes(id)) {
      g.fishingGear.rods = g.fishingGear.rods.filter((x) => x !== id);
      if (g.fishingGear.rod === id) g.fishingGear.rod = 'rod_bamboo';
    }
    // 3. Diều
    if (g.kites.owned.includes(id)) {
      g.kites.owned = g.kites.owned.filter((x) => x !== id);
      if (g.kites.equipped === id) g.kites.equipped = g.kites.owned[0] ?? null;
    }
    // 4. Thời trang / Cánh / Thú cưng / Mũ / Trang sức / Ba-lô
    if (g.cosmetics.owned.includes(id)) {
      g.cosmetics.owned = g.cosmetics.owned.filter((x) => x !== id);
      for (const s of WORN_SLOTS) {
        if (g.cosmetics[s] === id) g.cosmetics[s] = null;
      }
    }
    // 5. Thanh nhanh 10 ô
    g.hotbar.slots = g.hotbar.slots.map((s, idx) => (s === id ? (idx === 0 ? 'rod_bamboo' : null) : s));
  }
}

// ---------------- Khu Mua Sắm: cánh, thú cưng, thời trang — mở hộp quà ngẫu nhiên kèm Hạn Sử Dụng

export type WornSlot = 'wings' | 'hat' | 'pet' | 'top' | 'bottom' | 'shoes' | 'neck' | 'ear' | 'face' | 'back';
const SLOT: Record<CosmeticKind, WornSlot> = {
  wings: 'wings',
  hat: 'hat',
  pet: 'pet',
  top: 'top',
  bottom: 'bottom',
  shoes: 'shoes',
  neck: 'neck',
  ear: 'ear',
  face: 'face',
  back: 'back',
};
export const WORN_SLOTS = Object.values(SLOT);

const RARITY_ORDER: RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR'];
export const rarityRank = (r: RodRarity) => RARITY_ORDER.indexOf(r);

export interface CosBoxResult {
  item: CosmeticDef;
  dup: boolean;
  gold: number;
  duration: DurationRoll;
  status: DurationStatus;
}

/** bốc 1 món thuần ngẫu nhiên theo tỉ lệ của hộp (vật phẩm càng VIP tỉ lệ càng thấp) */
function rollCos(boxId: string, gender: Gender): CosmeticDef {
  const box = COS_BOX_BY_ID[boxId];
  const shopKinds = COS_SHOP_KINDS[box.shop];
  const fits = (c: CosmeticDef) => shopKinds.includes(c.kind) && fitsGender(c.id, gender);
  const kinds = shopKinds;
  const odds = Object.entries(box.odds) as [RodRarity, number][];
  const total = odds.reduce((s, [, p]) => s + p, 0);
  let roll = Math.random() * total;
  let rarity = odds[odds.length - 1][0];
  for (const [r, p] of odds) {
    roll -= p;
    if (roll <= 0) {
      rarity = r;
      break;
    }
  }
  for (let k = rarityRank(rarity); k >= 0; k--) {
    const pool = COSMETICS.filter((c) => fits(c) && c.rarity === RARITY_ORDER[k]);
    if (pool.length) return pickWeightedByVipTier(pool);
  }
  return COSMETICS.find(fits) ?? COSMETICS.find((c) => kinds.includes(c.kind))!;
}

function grantCos(g: GameState, item: CosmeticDef): CosBoxResult {
  const wasOwned = g.cosmetics.owned.includes(item.id);
  const duration = rollItemDuration();
  const status = applyItemDuration(g, item.id, duration, wasOwned);
  if (status === 'dup_perm') {
    const gold = COS_DUP_GOLD[item.rarity];
    earnGold(g, gold);
    return { item, dup: true, gold, duration, status };
  }
  if (!wasOwned) {
    g.cosmetics.owned.push(item.id);
  }
  // ô đang trống thì mặc/đeo luôn
  const slot = SLOT[item.kind];
  if (!g.cosmetics[slot] && fitsGender(item.id, g.profile.gender)) g.cosmetics[slot] = item.id;
  return { item, dup: false, gold: 0, duration, status };
}

/** Mở n hộp (1 hoặc 10) thuần ngẫu nhiên — không bảo hiểm SR+. */
export function openCosBox(g: GameState, boxId: string, n: number): CosBoxResult[] {
  const box = COS_BOX_BY_ID[boxId];
  if (!box) fail('Không có hộp này');
  if (box.gems) spendGems(g, box.gems * n);
  else spendGold(g, box.price * n);
  const gender = g.profile.gender;
  const items = Array.from({ length: n }, () => rollCos(boxId, gender));
  return items.map((it) => grantCos(g, it));
}

/** Bấm lần nữa vào món đang đeo để tháo ra */
export function toggleCosmetic(g: GameState, id: string): string {
  const c = COSMETIC_BY_ID[id];
  if (!c || !g.cosmetics.owned.includes(id)) fail('Bạn chưa sở hữu trang phục này');
  const slot = SLOT[c.kind];
  if (g.cosmetics[slot] === id) {
    g.cosmetics[slot] = null;
    return `Đã tháo ${c.name}`;
  }
  if (!fitsGender(id, g.profile.gender)) fail(c.gender === 'f' ? 'Trang phục này dành cho nhân vật nữ' : 'Trang phục này dành cho nhân vật nam');
  g.cosmetics[slot] = id;
  return `👗 Đã mặc ${c.name}`;
}

/** Mua trực tiếp 1 món trang phục vĩnh viễn trong Tiệm Thời Trang và mặc ngay */
export function buyCosmeticDirect(g: GameState, id: string): string {
  const c = COSMETIC_BY_ID[id];
  if (!c) fail('Không có món trang phục này');
  if (!fitsGender(id, g.profile.gender)) fail(c.gender === 'f' ? 'Trang phục này dành cho nhân vật nữ' : 'Trang phục này dành cho nhân vật nam');
  if (g.cosmetics.owned.includes(id) && isPermanent(g, id)) {
    const slot = SLOT[c.kind];
    g.cosmetics[slot] = id;
    return `👗 Đã mặc ${c.name}`;
  }
  if (c.boxOnly) {
    fail(`« ${c.name} » là Độc Quyền Hộp Thời Trang — không bán thẳng, hãy mở hộp để săn!`);
  }
  if (c.craftOnly) {
    fail(`« ${c.name} » là Độc Quyền Lò Rèn Huyền Thoại — hãy qua Lò Rèn để chế tác!`);
  }
  const price = cosmeticDirectPrice(c);
  if (price.gems && price.gems > 0) spendGems(g, price.gems);
  else if (price.gold && price.gold > 0) spendGold(g, price.gold);
  if (!g.cosmetics.owned.includes(id)) g.cosmetics.owned.push(id);
  if (g.itemExpiry) delete g.itemExpiry[id];
  const slot = SLOT[c.kind];
  g.cosmetics[slot] = id;
  return `✨ Đã mua vĩnh viễn & mặc ${c.name}!`;
}

export interface CosmeticBatchResult {
  ok: boolean;
  boughtCount: number;
  totalGold: number;
  totalGems: number;
  reason?: string;
}

export interface CosmeticBatchQuote {
  ok: boolean;
  items: CosmeticDef[];
  toBuy: CosmeticDef[];
  lockedBox: CosmeticDef[];
  lockedForge: CosmeticDef[];
  totalGold: number;
  totalGems: number;
  canAfford: boolean;
  reason?: string;
}

/** Tính tổng giá Vàng & Kim Cương cho danh sách món trang phục (bỏ qua món đã sở hữu, tách riêng món Độc Quyền Hộp / Lò Rèn) */
export function quoteCosmeticsBatch(g: GameState, ids: readonly string[]): CosmeticBatchQuote {
  const uniqueIds: string[] = [];
  const seen = new Set<string>();
  for (const rawId of ids) {
    if (typeof rawId !== 'string' || !rawId || seen.has(rawId)) continue;
    seen.add(rawId);
    uniqueIds.push(rawId);
  }
  if (uniqueIds.length === 0) {
    return {
      ok: false,
      items: [],
      toBuy: [],
      lockedBox: [],
      lockedForge: [],
      totalGold: 0,
      totalGems: 0,
      canAfford: false,
      reason: 'Chưa chọn trang phục nào',
    };
  }

  const items: CosmeticDef[] = [];
  const toBuy: CosmeticDef[] = [];
  const lockedBox: CosmeticDef[] = [];
  const lockedForge: CosmeticDef[] = [];
  const ownedSet = new Set(g.cosmetics.owned);
  let totalGold = 0;
  let totalGems = 0;

  for (const id of uniqueIds) {
    const def = COSMETIC_BY_ID[id];
    if (!def) {
      return {
        ok: false,
        items: [],
        toBuy: [],
        lockedBox: [],
        lockedForge: [],
        totalGold: 0,
        totalGems: 0,
        canAfford: false,
        reason: 'Có món trang phục không tồn tại',
      };
    }
    if (!fitsGender(id, g.profile.gender)) {
      const reason =
        def.gender === 'f'
          ? `« ${def.name} » chỉ dành cho nhân vật nữ`
          : `« ${def.name} » chỉ dành cho nhân vật nam`;
      return {
        ok: false,
        items: [],
        toBuy: [],
        lockedBox: [],
        lockedForge: [],
        totalGold: 0,
        totalGems: 0,
        canAfford: false,
        reason,
      };
    }
    items.push(def);
    if (!ownedSet.has(id)) {
      if (def.boxOnly) {
        lockedBox.push(def);
      } else if (def.craftOnly) {
        lockedForge.push(def);
      } else {
        toBuy.push(def);
        const price = cosmeticDirectPrice(def);
        if (price.gold && price.gold > 0) totalGold += Math.floor(price.gold);
        if (price.gems && price.gems > 0) totalGems += Math.floor(price.gems);
      }
    }
  }

  const canAfford = g.gold >= totalGold && g.gems >= totalGems && lockedBox.length === 0 && lockedForge.length === 0;
  return { ok: true, items, toBuy, lockedBox, lockedForge, totalGold, totalGems, canAfford };
}

/**
 * Mua hàng loạt (atomic) mọi món chưa sở hữu trong `ids` và mặc toàn bộ `ids` vào đúng ô trang phục.
 * - Chặn nếu có món Độc Quyền Hộp (`boxOnly`) hoặc Lò Rèn (`craftOnly`) chưa sở hữu.
 * - Kiểm tra hợp giới tính & khử trùng lặp món đã sở hữu.
 * - Chỉ trừ Vàng/Kim Cương khi đủ cả 2 loại tiền.
 * - KHÔNG BAO GIỜ thay đổi `profile.chibiId` hoặc `profile.hairStyle`.
 */
export function buyAndEquipCosmeticsBatch(g: GameState, ids: string[]): CosmeticBatchResult {
  const q = quoteCosmeticsBatch(g, ids);
  if (!q.ok) {
    return { ok: false, boughtCount: 0, totalGold: 0, totalGems: 0, reason: q.reason };
  }
  if (q.lockedBox.length > 0) {
    const names = q.lockedBox.slice(0, 2).map((x) => x.name).join(', ');
    return {
      ok: false,
      boughtCount: 0,
      totalGold: q.totalGold,
      totalGems: q.totalGems,
      reason: `Bộ đang chọn có ${q.lockedBox.length} món Độc Quyền Hộp (${names}) — chỉ nhận khi mở Hộp Thời Trang!`,
    };
  }
  if (q.lockedForge.length > 0) {
    const names = q.lockedForge.slice(0, 2).map((x) => x.name).join(', ');
    return {
      ok: false,
      boughtCount: 0,
      totalGold: q.totalGold,
      totalGems: q.totalGems,
      reason: `Bộ đang chọn có ${q.lockedForge.length} món Độc Quyền Lò Rèn (${names}) — hãy qua Lò Rèn chế tác!`,
    };
  }
  if (!q.canAfford) {
    let reason: string;
    if (g.gold < q.totalGold && g.gems < q.totalGems) {
      reason = `Không đủ vàng và kim cương (cần 🪙 ${fmt(q.totalGold)} & 💎 ${fmt(q.totalGems)})`;
    } else if (g.gold < q.totalGold) {
      reason = `Không đủ vàng (cần 🪙 ${fmt(q.totalGold)})`;
    } else {
      reason = `Không đủ kim cương (cần 💎 ${fmt(q.totalGems)})`;
    }
    return { ok: false, boughtCount: 0, totalGold: q.totalGold, totalGems: q.totalGems, reason };
  }

  if (q.totalGold > 0) spendGold(g, q.totalGold);
  if (q.totalGems > 0) spendGems(g, q.totalGems);

  for (const def of q.toBuy) {
    if (!g.cosmetics.owned.includes(def.id)) g.cosmetics.owned.push(def.id);
    if (g.itemExpiry) delete g.itemExpiry[def.id];
  }
  for (const def of q.items) {
    const slot = SLOT[def.kind];
    g.cosmetics[slot] = def.id;
  }

  return {
    ok: true,
    boughtCount: q.toBuy.length,
    totalGold: q.totalGold,
    totalGems: q.totalGems,
  };
}

// ---------------- 🎁 Hộp Thời Trang Phân Loại (100% Vĩnh Viễn + Khí Vận Độc Quyền 0→100)

const FASHION_STARTER_SET = new Set(STARTER_COSMETICS);
const FULL_FASHION_RARITY_DESC: readonly RodRarity[] = ['MYTHIC', 'UR', 'SSR', 'SR', 'R', 'N'];

export interface FashionBoxPool {
  box: FashionBoxDef;
  all: CosmeticDef[];
  exclusive: CosmeticDef[];
  regular: CosmeticDef[];
}

/** Trả về danh sách chính xác các món trang phục có thể rơi từ 1 Hộp Thời Trang (không gồm đồ tân thủ hay Lò Rèn) */
export function getFashionBoxPool(boxId: string, gender?: Gender): FashionBoxPool {
  const box = FASHION_BOX_BY_ID[boxId] ?? FASHION_BOXES[0];
  const all = COSMETICS.filter((c) => {
    if (!box.kinds.includes(c.kind)) return false;
    if (c.craftOnly) return false;
    if (FASHION_STARTER_SET.has(c.id)) return false;
    if ((box.odds[c.rarity] ?? 0) <= 0) return false;
    if (gender && !fitsGender(c.id, gender)) return false;
    return true;
  });
  return {
    box,
    all,
    exclusive: all.filter((c) => Boolean(c.boxOnly)),
    regular: all.filter((c) => !c.boxOnly),
  };
}

export function getFashionBoxPity(g: GameState, boxId: string): number {
  const raw = g.cosmetics.fashionBoxPity?.[boxId] ?? 0;
  return Math.max(0, Math.min(FASHION_PITY_MAX, Math.floor(raw)));
}

export interface FashionBoxPullResult {
  item: CosmeticDef;
  dup: boolean;
  refundGold: number;
  refundGems: number;
  fromPity: boolean;
  isExclusive: boolean;
  pityAfter: number;
}

function rollFashionRarity(odds: Partial<Record<RodRarity, number>>): RodRarity {
  const entries = Object.entries(odds).filter(([, p]) => (p ?? 0) > 0) as [RodRarity, number][];
  const total = entries.reduce((s, [, p]) => s + p, 0) || 1;
  let r = Math.random() * total;
  for (const [rar, p] of entries) {
    r -= p;
    if (r <= 0) return rar;
  }
  return entries[entries.length - 1]?.[0] ?? 'SR';
}

function pickRandomOne<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Mở 1 hoặc nhiều Hộp Thời Trang (100% Vĩnh Viễn, tích Khí Vận 0→100 đảm bảo nổ món Độc Quyền Hộp chưa sở hữu!).
 */
export function openFashionBoxMany(g: GameState, boxId: string, count: number): FashionBoxPullResult[] {
  const box = FASHION_BOX_BY_ID[boxId];
  if (!box) fail('Không tìm thấy hộp thời trang này');
  const n = Math.max(1, Math.min(10, Math.floor(count)));

  const isGemBox = Boolean(box.priceGems && box.priceGems > 0);
  if (isGemBox) {
    spendGems(g, box.priceGems! * n);
  } else if (box.priceGold && box.priceGold > 0) {
    spendGold(g, box.priceGold * n);
  }

  if (!g.cosmetics.fashionBoxPity) g.cosmetics.fashionBoxPity = {};
  const pool = getFashionBoxPool(box.id, g.profile.gender);
  if (pool.all.length === 0) fail('Hộp này hiện chưa có vật phẩm khả dụng');

  const results: FashionBoxPullResult[] = [];

  for (let i = 0; i < n; i++) {
    const curPity = getFashionBoxPity(g, box.id);
    const ownedSet = new Set(g.cosmetics.owned);
    const fromPity = curPity >= FASHION_PITY_MAX;

    let chosen: CosmeticDef;
    let nextPity: number;

    if (fromPity) {
      // Đầy 100 Khí Vận: Ưu tiên chắc chắn nổ 1 món ĐỘC QUYỀN HỘP chưa sở hữu (ưu tiên bậc cao trước!)
      const unownedExcl = pool.exclusive.filter((c) => !ownedSet.has(c.id));
      if (unownedExcl.length > 0) {
        const topRar = FULL_FASHION_RARITY_DESC.find((r) => unownedExcl.some((c) => c.rarity === r));
        const topCandidates = topRar ? unownedExcl.filter((c) => c.rarity === topRar) : unownedExcl;
        chosen = pickRandomOne(topCandidates);
      } else {
        const unownedAny = pool.all.filter((c) => !ownedSet.has(c.id));
        if (unownedAny.length > 0) {
          const topRar = FULL_FASHION_RARITY_DESC.find((r) => unownedAny.some((c) => c.rarity === r));
          chosen = pickRandomOne(topRar ? unownedAny.filter((c) => c.rarity === topRar) : unownedAny);
        } else {
          chosen = pickRandomOne(pool.exclusive.length > 0 ? pool.exclusive : pool.all);
        }
      }
      nextPity = 0;
    } else {
      const rar = rollFashionRarity(box.odds);
      const rarPool = pool.all.filter((c) => c.rarity === rar);
      const activePool = rarPool.length > 0 ? rarPool : pool.all;
      const exclInRar = activePool.filter((c) => Boolean(c.boxOnly));
      const regInRar = activePool.filter((c) => !c.boxOnly);

      if (exclInRar.length > 0 && (regInRar.length === 0 || Math.random() < box.exclusiveWeightBoost)) {
        const unownedEx = exclInRar.filter((c) => !ownedSet.has(c.id));
        chosen = unownedEx.length > 0 && Math.random() < 0.72 ? pickRandomOne(unownedEx) : pickRandomOne(exclInRar);
      } else if (regInRar.length > 0) {
        const unownedReg = regInRar.filter((c) => !ownedSet.has(c.id));
        chosen = unownedReg.length > 0 && Math.random() < 0.6 ? pickRandomOne(unownedReg) : pickRandomOne(regInRar);
      } else {
        chosen = pickRandomOne(activePool);
      }
      nextPity = Math.min(FASHION_PITY_MAX, curPity + box.pityGain);
    }

    g.cosmetics.fashionBoxPity[box.id] = nextPity;
    const alreadyPerm = ownedSet.has(chosen.id) && isPermanent(g, chosen.id);

    if (alreadyPerm) {
      const ref = FASHION_DUP_REFUND[chosen.rarity] ?? FASHION_DUP_REFUND.SR;
      const refundGold = ref.gold;
      const refundGems = isGemBox ? ref.vipGems : 0;
      if (refundGold > 0) earnGold(g, refundGold);
      if (refundGems > 0) g.gems = (g.gems || 0) + refundGems;
      results.push({
        item: chosen,
        dup: true,
        refundGold,
        refundGems,
        fromPity,
        isExclusive: Boolean(chosen.boxOnly),
        pityAfter: nextPity,
      });
    } else {
      if (!ownedSet.has(chosen.id)) g.cosmetics.owned.push(chosen.id);
      if (g.itemExpiry) delete g.itemExpiry[chosen.id];
      results.push({
        item: chosen,
        dup: false,
        refundGold: 0,
        refundGems: 0,
        fromPity,
        isExclusive: Boolean(chosen.boxOnly),
        pityAfter: nextPity,
      });
    }
  }

  return results;
}

/** Mặc hoặc tháo 1 ô trang phục cụ thể (không bao giờ làm thay đổi `profile.chibiId` hay `profile.hairStyle`) */
export function equipCosmeticSlot(g: GameState, kind: CosmeticKind, id: string | null): string {
  const slot = SLOT[kind];
  if (!id) {
    g.cosmetics[slot] = null;
    return 'Đã tháo trang phục ô này';
  }
  const c = COSMETIC_BY_ID[id];
  if (!c || !g.cosmetics.owned.includes(id)) fail('Bạn chưa sở hữu món này');
  if (c.kind !== kind) fail('Trang phục không khớp ô này');
  if (!fitsGender(id, g.profile.gender)) fail('Không phù hợp giới tính hiện tại');
  g.cosmetics[slot] = id;
  return `👗 Đã mặc ${c.name}`;
}

/** Áp dụng nhanh 1 bộ phối đồ (preset) — chỉ đổi các ô trang phục, tuyệt đối giữ nguyên `profile.chibiId` & `profile.hairStyle` */
export function applyOutfitPreset(g: GameState, slots: Partial<Record<CosmeticKind, string | null>>, presetName?: string): string {
  for (const [k, id] of Object.entries(slots) as [CosmeticKind, string | null][]) {
    const slot = SLOT[k];
    if (!slot) continue;
    if (!id) {
      g.cosmetics[slot] = null;
    } else if (g.cosmetics.owned.includes(id) && fitsGender(id, g.profile.gender)) {
      g.cosmetics[slot] = id;
    }
  }
  return presetName ? `✨ Đã thay bộ « ${presetName} »!` : '✨ Đã thay bộ trang phục!';
}

/** Lưu bộ phối đồ hiện tại vào tủ preset cá nhân (tối đa 4 bộ) */
export function saveOutfitPreset(g: GameState, slotIdx: number, name: string): string {
  if (slotIdx < 0 || slotIdx >= 4) fail('Ô lưu không hợp lệ');
  if (!g.cosmetics.presets) g.cosmetics.presets = [];
  const snap: Record<string, string | null> = {};
  for (const s of WORN_SLOTS) snap[s] = g.cosmetics[s] ?? null;
  const label = name.trim().slice(0, 18) || `Bộ phối #${slotIdx + 1}`;
  g.cosmetics.presets[slotIdx] = { name: label, slots: snap };
  return `💾 Đã lưu bộ phối « ${label} »!`;
}

/** Đổi ngoại hình (giới tính, kiểu tóc, màu tóc, màu da, màu mắt, màu đồ cơ bản) — giữ nguyên `chibiId` đã khóa */
export function updateAppearance(
  g: GameState,
  patch: Partial<Pick<GameState['profile'], 'gender' | 'hair' | 'hairStyle' | 'skin' | 'eyes' | 'cloth'>>,
): string {
  const lockedChibiId = g.profile.chibiId;
  g.profile = { ...g.profile, ...patch, chibiId: lockedChibiId };
  for (const k of WORN_SLOTS) {
    const id = g.cosmetics[k];
    if (id && !fitsGender(id, g.profile.gender)) g.cosmetics[k] = null;
  }
  return '💇 Đã cập nhật diện mạo nhân vật!';
}

export function cosmeticBonus(g: GameState) {
  // món không hợp giới tính (save cũ / đổi giới tính) không tính chỉ số
  const ids = WORN_SLOTS.map((k) => g.cosmetics[k]).filter((x): x is string => !!x && fitsGender(x, g.profile.gender));
  const list = ids.map((id) => COSMETIC_BY_ID[id]).filter(Boolean);
  const sum = (k: 'speed' | 'def' | 'goldBonus' | 'xpBonus') => list.reduce((s, c) => s + (c[k] ?? 0), 0);
  return { speed: sum('speed'), def: sum('def'), gold: sum('goldBonus'), xp: sum('xpBonus') };
}

// ---------------- Tiệm hạt giống

export const seedPrice = (cropId: string, qty: number) => {
  const c = CROP_BY_ID[cropId];
  return Math.round((c.seedCost ?? 0) * qty * (qty >= 10 ? 0.85 : 1));
};

export function buySeeds(g: GameState, cropId: string, qty: number): string {
  const c = CROP_BY_ID[cropId];
  if (!c || c.seedCost === null) fail('Tiệm không bán hạt này');
  spendGold(g, seedPrice(cropId, qty));
  addItem(g, `seed_${cropId}`, qty);
  return `🌱 Đã mua ${ITEMS[`seed_${cropId}`].name} ×${qty} (🪙${fmt(seedPrice(cropId, qty))})`;
}

// ---------------- 🎟️ Vé Mở Cổng Bản Đồ Khung Giờ (15 phút)

export interface WarpPassResult {
  ok: boolean;
  mapId: TimedMapId;
  expiresAt: number;
  cost: number;
  currency: 'free' | 'gold' | 'shells';
  msg: string;
}

/** Đã tắt Vé Mở Cổng miễn phí hằng ngày — đợi khung giờ mở tự nhiên hoặc mua bằng Vàng / Sò Biển */
export function canClaimFreeDailyWarpPass(_g: GameState, _now: number = Date.now()): boolean {
  return false;
}

/** Vé miễn phí hằng ngày đã ngừng phát để giữ giá trị bản đồ khung giờ hiếm */
export function claimFreeDailyWarpPass(
  g: GameState,
  mapId: TimedMapId,
  _now: number = Date.now(),
): WarpPassResult {
  return {
    ok: false,
    mapId,
    expiresAt: g.mapPasses?.[mapId] ?? 0,
    cost: 0,
    currency: 'free',
    msg: 'Vé miễn phí hằng ngày đã ngừng phát — hãy đợi khung giờ mở cửa hoặc mua Vé bằng Vàng / Sò Biển!',
  };
}

/** Mua Vé Mở Cổng 15 phút (cộng dồn thời gian nếu đang có vé) bằng Vàng 🪙 hoặc Sò Biển 🐚 */
export function buyTimedMapPass(
  g: GameState,
  mapId: TimedMapId,
  currency: 'gold' | 'shells',
  now: number = Date.now(),
): WarpPassResult {
  const cfg = TIMED_MAPS_CONFIG[mapId];
  const pricing = WARP_PASS_COST[mapId];
  if (!cfg || !pricing) {
    return { ok: false, mapId, expiresAt: 0, cost: 0, currency, msg: 'Bản đồ khung giờ không hợp lệ' };
  }
  const cost = currency === 'shells' ? pricing.shells : pricing.gold;
  if (currency === 'shells') {
    const have = Math.floor(Number(g.shells) || 0);
    if (have < cost) {
      return {
        ok: false,
        mapId,
        expiresAt: g.mapPasses?.[mapId] ?? 0,
        cost,
        currency,
        msg: `Không đủ 🐚 Sò Biển (cần 🐚 ${fmt(cost)}, hiện có 🐚 ${fmt(have)})`,
      };
    }
    spendShells(g, cost);
  } else {
    if (g.gold < cost) {
      return {
        ok: false,
        mapId,
        expiresAt: g.mapPasses?.[mapId] ?? 0,
        cost,
        currency,
        msg: `Không đủ vàng (cần 🪙 ${fmt(cost)})`,
      };
    }
    spendGold(g, cost);
  }

  if (!g.mapPasses || typeof g.mapPasses !== 'object') g.mapPasses = {};
  const base = Math.max(now, Number(g.mapPasses[mapId] ?? 0));
  const expiresAt = base + WARP_PASS_DURATION_MS;
  g.mapPasses[mapId] = expiresAt;
  const priceTag = currency === 'shells' ? `🐚 ${fmt(cost)}` : `🪙 ${fmt(cost)}`;
  return {
    ok: true,
    mapId,
    expiresAt,
    cost,
    currency,
    msg: `🎟️ Đã mở cổng ${cfg.emoji} ${cfg.name} thêm 15 phút (-${priceTag})!`,
  };
}
