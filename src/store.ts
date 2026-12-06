import { create } from 'zustand';
import { tickGame } from './game/logic/meta';
import { syncTopTitles, weekStatsRollover } from './game/logic/ranks';
import { refillOrders } from './game/logic/orders';
import { trackOnline } from './game/logic/rewards';
import { ROD_BY_ID } from './game/config/shops';
import { STARTER_COSMETICS } from './game/config/tackle';
import { BOARD_BY_ID, TITLE_BY_ID } from './game/config/titles';
import {
  SAVE_VERSION,
  createInitialState,
  migratePhase3State,
  migratePhase4State,
  migratePhase7State,
  migratePhase8State,
} from './game/state';
import type { GameState } from './game/types';
import { GameError, dayKey, weekKey } from './game/utils';
import { freezeGameConfigs, initConsoleSecurityWarning, sanitizeGameState, verifySaveIntegrity } from './services/security';

freezeGameConfigs();
initConsoleSecurityWarning();

// Bản offline: lưu tạm trên máy (localStorage). Bản online sẽ thay bằng API server.
const SAVE_KEY = 'nong-trai-mao-hiem:save';

export interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'err';
}

export interface Welcome {
  away: number;
  gold: number;
  crops: number;
  missions: number;
}

type Action = (g: GameState, now: number) => string | void;

interface Store {
  game: GameState;
  now: number;
  /** Bộ đếm phiên bản đột biến state thực sự (tăng khi act/apply, KHÔNG tăng khi tick 1s) */
  mutationRev: number;
  welcome: Welcome | null;
  toasts: Toast[];
  /** Chạy một hành động trên bản sao state; lỗi GameError → toast và không lưu */
  act: (fn: Action) => boolean;
  /** Như act nhưng trả về kết quả của fn và không tự hiện toast thành công */
  apply: <T>(fn: (g: GameState, now: number) => T) => T | undefined;
  /** Cập nhật nhanh HP / vị trí nhân vật (gọi thường xuyên từ game loop) */
  setPlayer: (patch: Partial<GameState['player']>) => void;
  tick: () => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  dismissWelcome: () => void;
  resetGame: () => void;
  /** mã dự phòng của save hiện tại (để chép sang máy khác) */
  exportSave: () => string;
  /** nạp save từ mã — đúng thì tải lại trang, sai trả về false */
  importSave: (code: string) => boolean;
  /** thay tiến trình đang chơi bằng save tải từ máy chủ (bản online); sai định dạng trả về false */
  loadGame: (data: unknown) => boolean;
  /** lưu ngay lập tức vào bộ nhớ cục bộ */
  saveNow: () => void;
}

function readSave(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? normalizeSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function cloneState<T>(obj: T): T {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(obj);
    } catch {
      // fallback JSON nếu gặp WebView cũ
    }
  }
  return JSON.parse(JSON.stringify(obj)) as T;
}

/** kiểm tra + nâng cấp 1 bản save (từ máy hoặc từ máy chủ); không hợp lệ → null */
function normalizeSave(data: any): GameState | null {
  try {
    // save cũ (v2, v3) nâng cấp được: chỉ thêm trường mới; vị trí cũ không còn hợp lệ vì bản đồ đổi
    if (typeof data?.version !== 'number' || data.version < 2 || data.version > SAVE_VERSION) return null;
    const init = createInitialState(Date.now());
    const moved = data.version < SAVE_VERSION;
    // danh hiệu: bỏ mọi id không còn trong danh mục (danh hiệu Giftcode đã xoá, id giả mạo…)
    const owned: string[] = Array.isArray(data.titles?.owned)
      ? [...new Set<string>(data.titles.owned.filter((id: unknown) => typeof id === 'string' && Boolean(TITLE_BY_ID[id])))]
      : [];
    const active: string | null = owned.includes(data.titles?.active) ? data.titles.active : null;
    // kiểm tra tính toàn vẹn chữ ký chống hack save
    if (!verifySaveIntegrity(data)) {
      if (import.meta.env.DEV) console.warn('[Security] Save integrity check failed; sanitizing...');
    }
    const prevMap = data.player?.map;
    const stayOnLake = !moved && prevMap === 'lake' && typeof data.player?.x === 'number' && data.player.x >= 0;
    const mergedOwnedCos = [
      ...new Set<string>([
        ...STARTER_COSMETICS,
        ...(Array.isArray(data.cosmetics?.owned) ? data.cosmetics.owned.filter((x: unknown): x is string => typeof x === 'string') : []),
      ]),
    ];
    const mergedReels = [
      ...new Set<string>([
        'reel_wood',
        ...(Array.isArray(data.fishingGear?.reels) ? data.fishingGear.reels.filter((x: unknown): x is string => typeof x === 'string') : []),
      ]),
    ];
    const mergedBobbers = [
      ...new Set<string>([
        'bobber_classic',
        'bobber_gourd',
        ...(Array.isArray(data.fishingGear?.bobbers) ? data.fishingGear.bobbers.filter((x: unknown): x is string => typeof x === 'string') : []),
      ]),
    ];
    const validRods = [
      ...new Set<string>([
        'rod_bamboo',
        ...(Array.isArray(data.fishingGear?.rods)
          ? data.fishingGear.rods.filter((id: unknown): id is string => typeof id === 'string' && Boolean(ROD_BY_ID[id]))
          : []),
      ]),
    ];
    const rawActiveRod = typeof data.fishingGear?.rod === 'string' ? data.fishingGear.rod : '';
    const activeRod =
      rawActiveRod && ROD_BY_ID[rawActiveRod] && validRods.includes(rawActiveRod)
        ? rawActiveRod
        : validRods[0] ?? 'rod_bamboo';
    const rawSlots: (string | null)[] = Array.isArray(data.hotbar?.slots)
      ? data.hotbar.slots.map((s: unknown) => (typeof s === 'string' && s.startsWith('rod_') && validRods.includes(s) ? s : null))
      : [activeRod, ...new Array(9).fill(null)];
    while (rawSlots.length < 10) rawSlots.push(null);
    if (!rawSlots.includes(activeRod)) {
      const empty = rawSlots.indexOf(null);
      rawSlots[empty >= 0 ? empty : 0] = activeRod;
    }
    const rawSel = typeof data.hotbar?.sel === 'number' ? data.hotbar.sel : 0;
    const selSlot = rawSlots[rawSel] ? rawSel : Math.max(0, rawSlots.indexOf(activeRod));
    const safeObj = <T extends object>(fallback: T, raw: unknown): T =>
      raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...fallback, ...(raw as Partial<T>) } : { ...fallback };
    const safePlayer = safeObj(init.player, data.player);
    const state: GameState = {
      ...init,
      ...data,
      version: SAVE_VERSION,
      // Chỉ giữ duy nhất bản đồ câu cá 'lake': mọi bản đồ cũ tự động đưa về bến hồ câu
      player: {
        ...safePlayer,
        equip: safeObj(init.player.equip, data.player?.equip),
        gear: safeObj(init.player.gear, data.player?.gear),
        ...(stayOnLake ? {} : { map: 'lake', x: -1, y: -1 }),
      },
      stats: safeObj(init.stats, data.stats),
      profile: safeObj(init.profile, data.profile),
      fishing: {
        ...safeObj(init.fishing, data.fishing),
        best: safeObj(init.fishing.best, data.fishing?.best),
        fishBag: Array.isArray(data.fishing?.fishBag) ? data.fishing.fishBag : [],
        week: safeObj(init.fishing.week, data.fishing?.week),
      },
      daily: {
        ...safeObj(init.daily, data.daily),
        quests: Array.isArray(data.daily?.quests) ? data.daily.quests : [],
        chests: Array.isArray(data.daily?.chests) ? data.daily.chests : [],
      },
      bounties: {
        ...safeObj(init.bounties, data.bounties),
        list: Array.isArray(data.bounties?.list) ? data.bounties.list : [],
      },
      week: safeObj(init.week, data.week),
      weekStats: {
        ...safeObj(init.weekStats, data.weekStats),
        last: safeObj(init.weekStats.last, data.weekStats?.last),
      },
      buildings: safeObj(init.buildings, data.buildings),
      online: safeObj(init.online, data.online),
      kites: safeObj(init.kites, data.kites),
      buffs: data.buffs && typeof data.buffs === 'object' && !Array.isArray(data.buffs) ? data.buffs : {},
      orders: Array.isArray(data.orders) ? data.orders : [],
      plots: Array.isArray(data.plots) ? data.plots : init.plots,
      animals: Array.isArray(data.animals) ? data.animals : [],
      missions: Array.isArray(data.missions) ? data.missions : [],
      houses: Array.isArray(data.houses) ? data.houses : init.houses,
      cosmetics: {
        ...safeObj(init.cosmetics, data.cosmetics),
        owned: mergedOwnedCos,
        back: data.cosmetics?.back ?? init.cosmetics.back ?? null,
        presets: Array.isArray(data.cosmetics?.presets) ? data.cosmetics.presets : [],
      },
      fishingGear: {
        ...safeObj(init.fishingGear, data.fishingGear),
        rods: validRods,
        rod: activeRod,
        reels: mergedReels,
        reel: typeof data.fishingGear?.reel === 'string' ? data.fishingGear.reel : 'reel_wood',
        bobbers: mergedBobbers,
        bobber: typeof data.fishingGear?.bobber === 'string' ? data.fishingGear.bobber : 'bobber_classic',
      },
      titles: { owned, active },
      // chỉ giữ id mã quà của DB (gift_*); mã offline cũ đã bị xoá
      redeemed: Array.isArray(data.redeemed) ? data.redeemed.filter((c: unknown) => typeof c === 'string' && c.startsWith('gift_')) : [],
      inventory: safeObj(init.inventory, data.inventory),
      story: moved ? init.story : safeObj(init.story, data.story),
      hotbar: { slots: rawSlots.slice(0, 10), sel: selSlot },
    };
    if (state.player?.equip?.armor) {
      state.player.equip.armor = null;
    }
    if (Array.isArray(state.player?.owned)) {
      state.player.owned = state.player.owned.filter((id: unknown) => id !== 'cloth');
    }
    migratePhase3State(state);
    migratePhase4State(state);
    migratePhase7State(state);
    migratePhase8State(state);
    return sanitizeGameState(state);
  } catch {
    return null;
  }
}

/** bật khi đang nạp save khác, để lần lưu lúc đóng trang không ghi đè lên */
let saveBlocked = false;

function writeSave(g: GameState) {
  if (saveBlocked) return;
  try {
    // Luôn clone trước khi sanitize để KHÔNG mutate live React state và giữ nguyên chữ ký _sig hợp lệ
    const clean = sanitizeGameState(cloneState(g));
    const json = JSON.stringify(clean);
    const owner = localStorage.getItem('nong-trai-mao-hiem:owner');
    try {
      localStorage.setItem(SAVE_KEY, json);
      if (owner) {
        localStorage.setItem(`nong-trai-mao-hiem:save:${owner}`, json);
      }
    } catch {
      // Nếu chạm giới hạn 5MB localStorage (do ảnh Photo Mode base64): lược bớt ảnh cũ chưa ghim để đảm bảo luôn lưu được tiến trình
      if (Array.isArray(clean.memories) && clean.memories.length > 0) {
        let trimmed = false;
        clean.memories = clean.memories.map((m, idx, arr) => {
          if (m?.photoDataUrl && !m.pinned && idx < arr.length - 6) {
            trimmed = true;
            const { photoDataUrl: _drop, ...rest } = m;
            return rest;
          }
          return m;
        });
        if (trimmed) {
          const compact = JSON.stringify(sanitizeGameState(clean));
          try {
            localStorage.setItem(SAVE_KEY, compact);
            if (owner) localStorage.setItem(`nong-trai-mao-hiem:save:${owner}`, compact);
          } catch {
            try {
              localStorage.setItem(owner ? `nong-trai-mao-hiem:save:${owner}` : SAVE_KEY, compact);
            } catch {}
          }
        }
      }
    }
  } catch {
    // webview chặn storage thì vẫn chơi được, chỉ không giữ tiến trình
  }
}

function boot(now: number, saved = readSave()) {
  const game = saved ?? createInitialState(now);
  const away = now - game.lastTick;
  const gold = tickGame(game, now);
  const welcome: Welcome | null =
    saved && away > 60_000
      ? {
          away,
          gold,
          crops: game.plots.filter((p) => p.cropId && p.readyAt <= now).length,
          missions: game.missions.filter((m) => m.endAt <= now).length,
        }
      : null;
  return { game, welcome };
}

let toastSeq = 0;
let lastMaintenanceTickAt = 0;
const MAINTENANCE_TICK_MS = 10_000;
const startedAt = Date.now();
const booted = boot(startedAt);

export const useGame = create<Store>()((set, get) => ({
  game: booted.game,
  now: startedAt,
  mutationRev: 0,
  welcome: booted.welcome,
  toasts: [],

  act: (fn) => {
    const out: { msg: string | void } = { msg: undefined };
    const ok = get().apply((g, now) => {
      out.msg = fn(g, now);
      return true;
    });
    if (out.msg) get().toast(out.msg);
    return ok === true;
  },

  apply: (fn) => {
    const now = Date.now();
    try {
      const draft = cloneState(get().game);
      const result = fn(draft, now);
      draft.lastTick = Math.max(draft.lastTick || 0, now);
      set((s) => ({ game: draft, now, mutationRev: s.mutationRev + 1 }));
      return result;
    } catch (e) {
      if (e instanceof GameError) {
        get().toast(e.message, 'err');
        return undefined;
      }
      if (import.meta.env.DEV) console.error('[useGame.apply] Lỗi thực thi thao tác:', e);
      get().toast('Thao tác vừa gặp lỗi nhỏ, vui lòng thử lại!', 'err');
      return undefined;
    }
  },

  setPlayer: (patch) => set((s) => ({ game: { ...s.game, player: { ...s.game.player, ...patch } } })),

  tick: () => {
    const now = Date.now();
    const cur = get().game;

    const today = dayKey(now);
    const wk = weekKey(now);
    const hasExpiredItem = Boolean(
      cur.itemExpiry && Object.values(cur.itemExpiry).some((exp) => typeof exp === 'number' && exp > 0 && exp <= now),
    );
    const needsMaintenance =
      now - lastMaintenanceTickAt >= MAINTENANCE_TICK_MS ||
      cur.daily?.dayKey !== today ||
      cur.bounties?.dayKey !== today ||
      cur.week?.key !== wk ||
      cur.fishing?.week?.key !== wk ||
      cur.weekStats?.key !== wk ||
      hasExpiredItem;

    if (!needsMaintenance) {
      // Chỉ cập nhật đồng hồ `now` — KHÔNG clone toàn bộ GameState mỗi giây!
      set({ now });
      return;
    }

    const dt = lastMaintenanceTickAt > 0 ? Math.min(60_000, Math.max(0, now - lastMaintenanceTickAt)) : 1000;
    lastMaintenanceTickAt = now;
    try {
      const draft = cloneState(cur);
      const goldBefore = draft.gold;
      tickGame(draft, now);
      weekStatsRollover(draft, now);
      refillOrders(draft, now);
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        trackOnline(draft, now, dt);
      }
      const gained = syncTopTitles(draft, now);
      const significantChange =
        Math.floor(draft.gold) !== Math.floor(goldBefore) ||
        gained.length > 0 ||
        hasExpiredItem ||
        cur.daily?.dayKey !== draft.daily?.dayKey;
      set((s) => ({
        game: draft,
        now,
        mutationRev: significantChange ? s.mutationRev + 1 : s.mutationRev,
      }));
      for (const id of gained) {
        const t = TITLE_BY_ID[id];
        if (!t) continue;
        const boardName = t.board ? BOARD_BY_ID[t.board]?.name ?? '' : '';
        get().toast(`${t.rank === 1 ? '👑' : '🏅'} Top ${t.rank}${boardName ? ` ${boardName}` : ''}: danh hiệu « ${t.name} »!`);
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[useGame.tick] Bỏ qua lỗi chu kỳ:', e);
      set({ now });
    }
  },

  toast: (text, kind = 'ok') => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 2800);
  },

  dismissWelcome: () => set({ welcome: null }),

  exportSave: () => {
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(get().game));
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    } catch {
      return '';
    }
  },

  importSave: (code) => {
    try {
      // Ở chế độ Online (tài khoản đã liên kết đám mây), không cho dán mã save thô đè lên tiến trình đám mây
      if (localStorage.getItem('nong-trai-mao-hiem:owner')) return false;
      const trimmed = code.trim();
      if (!trimmed || trimmed.length > 700_000) return false;
      const bin = atob(trimmed);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (typeof data?.version !== 'number' || data.version > SAVE_VERSION || !data.player || !data.profile) return false;
      if (!verifySaveIntegrity(data)) return false;
      const clean = normalizeSave(data);
      if (!clean) return false;
      localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
      saveBlocked = true;
      location.reload();
      return true;
    } catch {
      return false;
    }
  },

  loadGame: (data) => {
    const saved = normalizeSave(data);
    if (!saved) return false;
    const now = Date.now();
    const { game, welcome } = boot(now, saved);
    writeSave(game);
    set((s) => ({ game, now, welcome, mutationRev: s.mutationRev + 1 }));
    return true;
  },

  resetGame: () => {
    const now = Date.now();
    const game = createInitialState(now);
    tickGame(game, now);
    writeSave(game);
    set((s) => ({ game, now, welcome: null, mutationRev: s.mutationRev + 1 }));
  },

  saveNow: () => {
    const now = Date.now();
    const g = get().game;
    writeSave({ ...g, lastTick: Math.max(g.lastTick || 0, now) });
  },
}));

// Chặn phơi bày store nội bộ ra global window chống can thiệp Console
if (typeof window !== 'undefined') {
  delete (window as any).__store;
}

// Lưu tối đa mỗi 4 giây khi có thay đổi thực tế (mutationRev), và ngay khi ẩn app / đóng tab
let saveTimer: number | undefined;
useGame.subscribe((s, prev) => {
  if (s.mutationRev === prev.mutationRev || saveTimer !== undefined) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    writeSave(useGame.getState().game);
  }, 4000);
});
const flush = () => writeSave(useGame.getState().game);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});
window.addEventListener('pagehide', flush);
