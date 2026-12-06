import { START_PLOTS } from './config/farm';
import {
  deriveLegacyEnchantIdFromLines,
  getEnchantSlotCount,
  migrateLegacyEnchantToLines,
  sanitizeEnchantLine,
} from './config/enchants';
import { ROD_BY_ID } from './config/shops';
import { STARTER_COSMETICS } from './config/tackle';
import { resolveProfileChibiId } from './logic/player';
import type { GameState, RodEnchantLine } from './types';
import { dayKey, weekKey } from './utils';

/** Tăng khi đổi cấu trúc save không tương thích */
export const SAVE_VERSION = 4;

function monthSeasonKey(now: number): string {
  const d = new Date(Number.isFinite(now) ? now : Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function createInitialState(now: number): GameState {
  return {
    version: SAVE_VERSION,
    // x/y = -1: đặt ở điểm xuất hiện mặc định của bản đồ câu cá
    player: {
      level: 1,
      xp: 0,
      hp: 100,
      gear: { sword: 0, armor: 0 },
      equip: { weapon: null, armor: null, accessory: null },
      owned: [],
      map: 'lake',
      x: -1,
      y: -1,
    },
    houses: [],
    activeHouse: null,
    furniture: [],
    chest: { items: {}, gear: [] },
    animals: [],
    story: { step: 0, accepted: false, progress: 0 },
    kiteBuffUntil: 0,
    kiteBuffMult: 1,
    cosmetics: {
      owned: [...STARTER_COSMETICS],
      wings: null,
      hat: 'hat_bucket_angler',
      pet: null,
      top: 'top_angler_vest',
      bottom: 'bottom_waders',
      shoes: 'shoes_rain_boots',
      neck: null,
      ear: null,
      face: null,
      back: 'back_creel',
      presets: [],
    },
    fishingGear: {
      rods: ['rod_bamboo'],
      rod: 'rod_bamboo',
      reels: ['reel_wood'],
      reel: 'reel_wood',
      bobbers: ['bobber_classic', 'bobber_gourd'],
      bobber: 'bobber_classic',
    },
    fishing: { best: {}, biggest: null, week: { key: weekKey(now), points: 0, lastResult: null }, fishBag: [] },
    memories: [],
    mapPasses: {},
    dailyFreePassDay: '',
    fishingCombo: { streak: 0, best: 0, lastAt: 0 },
    derby: { hourKey: '', progress: 0, claimed: [] },
    rodEnchants: {},
    rodEnchantLines: {},
    pendingRodEnchant: null,
    rodEnchantCount: {},
    enchantRelics: 0,
    cosmicRelics: 0,
    totems: {},
    activeTotem: null,
    crabTraps: [],
    crabTrapTier: 1,
    aquariumMuseum: { tanks: {}, lastCollectAt: now, claimedMilestones: [] },
    duelStats: { wins: 0, losses: 0, streak: 0, bestStreak: 0, trophies: 0, lastPlayedAt: 0 },
    goldenSpotBuff: null,
    eventPass: { seasonKey: monthSeasonKey(now), points: 0, tokens: 0, claimedTiers: [], shopBought: {} },
    boats: { owned: ['boat_bamboo'], equipped: 'boat_bamboo' },
    petLevels: {},
    partyBlessings: {},
    activeRoomBlessing: null,
    forgedItems: [],
    partyChestsClaimed: 0,
    kites: { owned: [], equipped: null },
    waypoints: [],
    bounties: { dayKey: '', list: [] },
    maxZone: 0,
    redeemed: [],
    profile: {
      name: '',
      gender: 'm',
      hair: 0,
      hairStyle: 'short',
      skin: 1,
      eyes: 0,
      eyeStyle: 'sparkle',
      cloth: 0,
      chibiId: 'm_angler',
      created: false,
    },
    hotbar: { slots: ['rod_bamboo', null, null, null, null, null, null, null, null, null], sel: 0 },
    titles: { owned: [], active: null },
    gold: 250,
    gems: 0,
    shells: 0,
    rodBoxResonance: 0,
    reelBoxResonance: 0,
    bobberBoxResonance: 0,
    inventory: { bait_worm: 12 },
    plots: Array.from({ length: START_PLOTS }, (_, id) => ({ id, cropId: null, plantedAt: 0, readyAt: 0 })),
    buildings: { windmill: 0, well: 0, barn: 0, kitchen: 0, tavern: 0 },
    heroes: [],
    missions: [],
    guildXp: 0,
    daily: { dayKey: '', quests: [], points: 0, chests: [] },
    weeklyQuests: { weekKey: weekKey(now), quests: [], chests: [] },
    mythicWheel: { pity: 0, totalSpins: 0, history: [] },
    login: { index: -1, claimedDayKey: '' },
    week: { key: weekKey(now), gold: 0, lastResult: null },
    stats: { harvested: 0, goldEarned: 0, missionsDone: 0, kills: 0, fish: 0, kites: 0, cooked: 0, orders: 0, onlineGifts: 0, ores: 0 },
    mine: { energy: 60, energyAt: now, deepest: 0, pick: 0, run: null },
    orders: [],
    achievements: {},
    online: { dayKey: dayKey(now), ms: 0, claimed: [] },
    wheel: { dayKey: '', spins: 0 },
    buffs: {},
    itemExpiry: {},
    bossKills: {},
    weekStats: { key: weekKey(now), harvest: 0, kills: 0, kites: 0, kiteBest: 0, mineBest: 0, last: {} },
    kiteBest: 0,
    seq: 10,
    lastTick: now,
  };
}

/**
 * Chuẩn hóa hệ thống 🐚 Sò Biển + Khí Vận Thần Ngư và chuyển toàn bộ cần câu có hạn cũ thành Vĩnh Viễn sạch sẽ.
 * Trả về true nếu state có thay đổi.
 */
export function migrateShellRodState(g: GameState): boolean {
  let changed = false;

  const cleanShells = Math.min(10_000_000, Math.max(0, Math.floor(Number(g.shells) || 0)));
  if (g.shells !== cleanShells) {
    g.shells = cleanShells;
    changed = true;
  }

  const cleanRes = Math.min(100, Math.max(0, Math.floor(Number(g.rodBoxResonance) || 0)));
  if (g.rodBoxResonance !== cleanRes) {
    g.rodBoxResonance = cleanRes;
    changed = true;
  }

  const cleanReelRes = Math.min(100, Math.max(0, Math.floor(Number(g.reelBoxResonance) || 0)));
  if (g.reelBoxResonance !== cleanReelRes) {
    g.reelBoxResonance = cleanReelRes;
    changed = true;
  }

  const cleanBobberRes = Math.min(100, Math.max(0, Math.floor(Number(g.bobberBoxResonance) || 0)));
  if (g.bobberBoxResonance !== cleanBobberRes) {
    g.bobberBoxResonance = cleanBobberRes;
    changed = true;
  }

  if (g.itemExpiry && typeof g.itemExpiry === 'object') {
    for (const key of Object.keys(g.itemExpiry)) {
      if (key.startsWith('rod_')) {
        delete g.itemExpiry[key];
        changed = true;
      }
    }
  }

  return changed;
}

/**
 * Đảm bảo hồ sơ nhân vật luôn có `chibiId` cố định hợp lệ (tự suy diễn 1 lần từ `gender` + `hairStyle` cho save cũ).
 * Trả về true nếu state có thay đổi.
 */
export function migrateProfileChibiId(g: GameState): boolean {
  if (!g?.profile) return false;
  let changed = false;
  const gender: 'm' | 'f' = g.profile.gender === 'f' ? 'f' : 'm';
  if (g.profile.gender !== gender) {
    g.profile.gender = gender;
    changed = true;
  }
  const locked = resolveProfileChibiId(g.profile);
  if (g.profile.chibiId !== locked) {
    g.profile.chibiId = locked;
    changed = true;
  }
  return changed;
}

/**
 * Khởi tạo an toàn các trường mới của Phase 3 (`memories`, `mapPasses`, `dailyFreePassDay`, `fishingCombo`, `derby`)
 * cho mọi bản save cũ và dọn vé hết hạn quá 24 giờ.
 */
export function migratePhase3State(g: GameState, now: number = Date.now()): boolean {
  let changed = false;
  if (!Array.isArray(g.memories)) {
    g.memories = [];
    changed = true;
  }
  if (!g.mapPasses || typeof g.mapPasses !== 'object' || Array.isArray(g.mapPasses)) {
    g.mapPasses = {};
    changed = true;
  } else {
    const cutoff = now - 24 * 3_600_000;
    for (const [k, exp] of Object.entries(g.mapPasses)) {
      if (typeof exp !== 'number' || !Number.isFinite(exp) || exp < cutoff) {
        delete g.mapPasses[k];
        changed = true;
      }
    }
  }
  if (typeof g.dailyFreePassDay !== 'string') {
    g.dailyFreePassDay = '';
    changed = true;
  }
  if (!g.fishingCombo || typeof g.fishingCombo !== 'object') {
    g.fishingCombo = { streak: 0, best: 0, lastAt: 0 };
    changed = true;
  } else {
    const streak = Math.max(0, Math.floor(Number(g.fishingCombo.streak) || 0));
    const best = Math.max(streak, Math.floor(Number(g.fishingCombo.best) || 0));
    const lastAt = Math.max(0, Math.floor(Number(g.fishingCombo.lastAt) || 0));
    if (g.fishingCombo.streak !== streak || g.fishingCombo.best !== best || g.fishingCombo.lastAt !== lastAt) {
      g.fishingCombo = { streak, best, lastAt };
      changed = true;
    }
  }
  if (!g.derby || typeof g.derby !== 'object') {
    g.derby = { hourKey: '', progress: 0, claimed: [] };
    changed = true;
  } else {
    if (typeof g.derby.hourKey !== 'string') {
      g.derby.hourKey = '';
      changed = true;
    }
    if (typeof g.derby.progress !== 'number' || !Number.isFinite(g.derby.progress) || g.derby.progress < 0) {
      g.derby.progress = 0;
      changed = true;
    }
    if (!Array.isArray(g.derby.claimed)) {
      g.derby.claimed = [];
      changed = true;
    }
  }
  if (migratePhase4State(g, now)) changed = true;
  return changed;
}

/**
 * Khởi tạo an toàn các trường mới của Phase 4 (Phù phép cần câu, Vật Tổ Thời Tiết, Lồng Bắt Cua, Bảo Tàng Thủy Cung)
 * cho mọi bản save cũ (tặng sẵn 2 Cổ Vật Phù Phép miễn phí để trải nghiệm ngay!).
 */
export function migratePhase4State(g: GameState, now: number = Date.now()): boolean {
  let changed = false;
  if (!g.rodEnchants || typeof g.rodEnchants !== 'object' || Array.isArray(g.rodEnchants)) {
    g.rodEnchants = {};
    changed = true;
  }
  if (!g.rodEnchantLines || typeof g.rodEnchantLines !== 'object' || Array.isArray(g.rodEnchantLines)) {
    g.rodEnchantLines = {};
    changed = true;
  }
  if (g.pendingRodEnchant === undefined) {
    g.pendingRodEnchant = null;
    changed = true;
  }
  if (!g.rodEnchantCount || typeof g.rodEnchantCount !== 'object' || Array.isArray(g.rodEnchantCount)) {
    g.rodEnchantCount = {};
    changed = true;
  }
  // Chuẩn hóa & tự động chuyển đổi phù phép 1 dòng cũ sang hệ thống đa dòng mới (không làm mất chỉ số cũ!)
  for (const rodId of Object.keys(g.rodEnchants)) {
    const encId = g.rodEnchants[rodId];
    if (encId && !(Number(g.rodEnchantCount[rodId]) > 0)) {
      g.rodEnchantCount[rodId] = 1;
      changed = true;
    }
    if (encId && (!Array.isArray(g.rodEnchantLines[rodId]) || g.rodEnchantLines[rodId].length === 0)) {
      const rodRarity = ROD_BY_ID[rodId]?.rarity ?? 'N';
      const migrated = migrateLegacyEnchantToLines(encId, rodRarity);
      if (migrated.length > 0) {
        g.rodEnchantLines[rodId] = migrated;
        changed = true;
      }
    }
  }
  for (const rodId of Object.keys(g.rodEnchantLines)) {
    const rawArr = g.rodEnchantLines[rodId];
    const rodRarity = ROD_BY_ID[rodId]?.rarity ?? 'N';
    const maxSlots = getEnchantSlotCount(rodRarity);
    if (!Array.isArray(rawArr)) {
      delete g.rodEnchantLines[rodId];
      changed = true;
      continue;
    }
    const clean: RodEnchantLine[] = [];
    const seen = new Set<string>();
    for (const item of rawArr) {
      const line = sanitizeEnchantLine(item, rodRarity);
      if (line && !seen.has(line.stat) && clean.length < maxSlots) {
        seen.add(line.stat);
        clean.push(line);
      }
    }
    if (clean.length !== rawArr.length) {
      if (clean.length > 0) g.rodEnchantLines[rodId] = clean;
      else delete g.rodEnchantLines[rodId];
      changed = true;
    }
    if (clean.length > 0 && !g.rodEnchants[rodId]) {
      const rep = deriveLegacyEnchantIdFromLines(clean);
      if (rep) {
        g.rodEnchants[rodId] = rep;
        changed = true;
      }
    }
  }
  if (typeof g.enchantRelics !== 'number' || !Number.isFinite(g.enchantRelics) || g.enchantRelics < 0) {
    g.enchantRelics = 0;
    changed = true;
  }
  if (typeof g.cosmicRelics !== 'number' || !Number.isFinite(g.cosmicRelics) || g.cosmicRelics < 0) {
    g.cosmicRelics = 0;
    changed = true;
  }
  // Bỏ hệ thống Vật Tổ Thời Tiết (thời tiết nay tự động ngẫu nhiên toàn thế giới): quy đổi Vật Tổ tồn kho sang Cổ Vật Phù Phép!
  if (!g.totems || typeof g.totems !== 'object' || Array.isArray(g.totems)) {
    g.totems = {};
    changed = true;
  } else {
    let leftoverTotems = 0;
    for (const qty of Object.values(g.totems)) {
      if (typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
        leftoverTotems += Math.floor(qty);
      }
    }
    if (leftoverTotems > 0) {
      g.enchantRelics = (g.enchantRelics ?? 0) + leftoverTotems * 2;
      g.totems = {};
      changed = true;
    }
  }
  if (g.activeTotem !== null) {
    g.activeTotem = null;
    changed = true;
  }
  if (!Array.isArray(g.crabTraps)) {
    g.crabTraps = [];
    changed = true;
  }
  if (typeof g.crabTrapTier !== 'number' || !Number.isFinite(g.crabTrapTier) || g.crabTrapTier < 1 || g.crabTrapTier > 3) {
    g.crabTrapTier = 1;
    changed = true;
  }
  if (!g.aquariumMuseum || typeof g.aquariumMuseum !== 'object') {
    g.aquariumMuseum = { tanks: {}, lastCollectAt: now, claimedMilestones: [] };
    changed = true;
  } else {
    if (!g.aquariumMuseum.tanks || typeof g.aquariumMuseum.tanks !== 'object' || Array.isArray(g.aquariumMuseum.tanks)) {
      g.aquariumMuseum.tanks = {};
      changed = true;
    }
    if (typeof g.aquariumMuseum.lastCollectAt !== 'number' || !Number.isFinite(g.aquariumMuseum.lastCollectAt) || g.aquariumMuseum.lastCollectAt <= 0) {
      g.aquariumMuseum.lastCollectAt = now;
      changed = true;
    }
    if (!Array.isArray(g.aquariumMuseum.claimedMilestones)) {
      g.aquariumMuseum.claimedMilestones = [];
      changed = true;
    }
  }
  if (migratePhase7State(g, now)) changed = true;
  if (migratePhase8State(g, now)) changed = true;
  return changed;
}

/**
 * Khởi tạo an toàn các trường Phase 7 (`seaBoss`, `duelStats`, `goldenSpotBuff`, `eventPass`)
 * cho mọi save cũ (giữ nguyên `SAVE_VERSION = 4`).
 */
export function migratePhase7State(g: GameState, now: number = Date.now()): boolean {
  let changed = false;
  if (!g.duelStats || typeof g.duelStats !== 'object') {
    g.duelStats = { wins: 0, losses: 0, streak: 0, bestStreak: 0, trophies: 0, lastPlayedAt: 0 };
    changed = true;
  } else {
    const wins = Math.max(0, Math.floor(Number(g.duelStats.wins) || 0));
    const losses = Math.max(0, Math.floor(Number(g.duelStats.losses) || 0));
    const streak = Math.max(0, Math.floor(Number(g.duelStats.streak) || 0));
    const bestStreak = Math.max(streak, Math.floor(Number(g.duelStats.bestStreak) || 0));
    const trophies = Math.max(0, Math.floor(Number(g.duelStats.trophies) || 0));
    const lastPlayedAt = Math.max(0, Math.floor(Number(g.duelStats.lastPlayedAt) || 0));
    if (
      g.duelStats.wins !== wins ||
      g.duelStats.losses !== losses ||
      g.duelStats.streak !== streak ||
      g.duelStats.bestStreak !== bestStreak ||
      g.duelStats.trophies !== trophies ||
      g.duelStats.lastPlayedAt !== lastPlayedAt
    ) {
      g.duelStats = { wins, losses, streak, bestStreak, trophies, lastPlayedAt };
      changed = true;
    }
  }

  if (g.goldenSpotBuff === undefined) {
    g.goldenSpotBuff = null;
    changed = true;
  } else if (g.goldenSpotBuff && (!Number.isFinite(g.goldenSpotBuff.until) || g.goldenSpotBuff.until <= now)) {
    g.goldenSpotBuff = null;
    changed = true;
  }

  const seasonKey = monthSeasonKey(now);
  if (!g.eventPass || typeof g.eventPass !== 'object') {
    g.eventPass = { seasonKey, points: 0, tokens: 0, claimedTiers: [], shopBought: {} };
    changed = true;
  } else {
    if (typeof g.eventPass.seasonKey !== 'string' || !g.eventPass.seasonKey) {
      g.eventPass.seasonKey = seasonKey;
      changed = true;
    }
    if (typeof g.eventPass.points !== 'number' || !Number.isFinite(g.eventPass.points) || g.eventPass.points < 0) {
      g.eventPass.points = 0;
      changed = true;
    }
    if (typeof g.eventPass.tokens !== 'number' || !Number.isFinite(g.eventPass.tokens) || g.eventPass.tokens < 0) {
      g.eventPass.tokens = 0;
      changed = true;
    }
    if (!Array.isArray(g.eventPass.claimedTiers)) {
      g.eventPass.claimedTiers = [];
      changed = true;
    }
    if (!g.eventPass.shopBought || typeof g.eventPass.shopBought !== 'object' || Array.isArray(g.eventPass.shopBought)) {
      g.eventPass.shopBought = {};
      changed = true;
    }
  }

  return changed;
}

/**
 * Khởi tạo an toàn các trường Phase 8 (Xưởng 6 Thuyền, Tiến Hóa Thú Cưng, Lễ Hội Phòng & Lò Rèn Huyền Thoại)
 * cho mọi save cũ (giữ `SAVE_VERSION = 4`), tặng sẵn 1 Pháo Hoa + 1 Đèn Trời để trải nghiệm ngay!
 */
export function migratePhase8State(g: GameState, now: number = Date.now()): boolean {
  let changed = false;
  if (!g.boats || typeof g.boats !== 'object') {
    g.boats = { owned: ['boat_bamboo'], equipped: 'boat_bamboo' };
    changed = true;
  } else {
    if (!Array.isArray(g.boats.owned) || g.boats.owned.length === 0) {
      g.boats.owned = ['boat_bamboo'];
      changed = true;
    } else if (!g.boats.owned.includes('boat_bamboo')) {
      g.boats.owned.unshift('boat_bamboo');
      changed = true;
    }
    if (!g.boats.equipped || !g.boats.owned.includes(g.boats.equipped)) {
      g.boats.equipped = g.boats.owned[0] ?? 'boat_bamboo';
      changed = true;
    }
  }

  if (!g.petLevels || typeof g.petLevels !== 'object' || Array.isArray(g.petLevels)) {
    g.petLevels = {};
    changed = true;
  }

  if (!g.partyBlessings || typeof g.partyBlessings !== 'object' || Array.isArray(g.partyBlessings)) {
    g.partyBlessings = {};
    changed = true;
  }

  if (g.activeRoomBlessing === undefined) {
    g.activeRoomBlessing = null;
    changed = true;
  } else if (
    g.activeRoomBlessing &&
    (!Number.isFinite(g.activeRoomBlessing.until) || g.activeRoomBlessing.until <= now)
  ) {
    g.activeRoomBlessing = null;
    changed = true;
  }

  if (!Array.isArray(g.forgedItems)) {
    g.forgedItems = [];
    changed = true;
  }

  if (typeof g.partyChestsClaimed !== 'number' || !Number.isFinite(g.partyChestsClaimed) || g.partyChestsClaimed < 0) {
    g.partyChestsClaimed = 0;
    changed = true;
  }

  return changed;
}
