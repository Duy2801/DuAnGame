import { create } from 'zustand';
import { tickGame } from './game/logic/meta';
import { syncTopTitles, weekStatsRollover } from './game/logic/ranks';
import { refillOrders } from './game/logic/orders';
import { trackOnline } from './game/logic/rewards';
import { STARTER_COSMETICS } from './game/config/tackle';
import { BOARD_BY_ID, TITLE_BY_ID } from './game/config/titles';
import { SAVE_VERSION, createInitialState } from './game/state';
import type { GameState } from './game/types';
import { GameError } from './game/utils';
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

/** kiểm tra + nâng cấp 1 bản save (từ máy hoặc từ máy chủ); không hợp lệ → null */
function normalizeSave(data: any): GameState | null {
  try {
    // save cũ (v2, v3) nâng cấp được: chỉ thêm trường mới; vị trí cũ không còn hợp lệ vì bản đồ đổi
    if (typeof data?.version !== 'number' || data.version < 2 || data.version > SAVE_VERSION) return null;
    const init = createInitialState(Date.now());
    const moved = data.version < SAVE_VERSION;
    // danh hiệu: bỏ mọi id không còn trong danh mục (danh hiệu Giftcode đã xoá, id giả mạo…)
    const owned: string[] = Array.isArray(data.titles?.owned)
      ? [...new Set<string>(data.titles.owned.filter((id: unknown) => typeof id === 'string' && TITLE_BY_ID[id]))]
      : [];
    const active: string | null = owned.includes(data.titles?.active) ? data.titles.active : null;
    // kiểm tra tính toàn vẹn chữ ký chống hack save
    if (!verifySaveIntegrity(data)) {
      console.warn('[Security] Phát hiện save bị can thiệp bộ nhớ! Kích hoạt chế độ khử trùng dữ liệu...');
    }
    const prevMap = data.player?.map;
    const stayOnLake = !moved && prevMap === 'lake' && typeof data.player?.x === 'number' && data.player.x >= 0;
    const mergedOwnedCos = [...new Set<string>([...STARTER_COSMETICS, ...(Array.isArray(data.cosmetics?.owned) ? data.cosmetics.owned : [])])];
    const mergedReels = [...new Set<string>(['reel_wood', ...(Array.isArray(data.fishingGear?.reels) ? data.fishingGear.reels : [])])];
    const mergedBobbers = [...new Set<string>(['bobber_classic', 'bobber_gourd', ...(Array.isArray(data.fishingGear?.bobbers) ? data.fishingGear.bobbers : [])])];
    const rawSlots: (string | null)[] = Array.isArray(data.hotbar?.slots)
      ? data.hotbar.slots.map((s: string | null) => (s && s.startsWith('rod_') ? s : null))
      : [data.fishingGear?.rod ?? 'rod_bamboo', ...new Array(9).fill(null)];
    const activeRod = data.fishingGear?.rod ?? 'rod_bamboo';
    if (!rawSlots.includes(activeRod)) {
      const empty = rawSlots.indexOf(null);
      rawSlots[empty >= 0 ? empty : 0] = activeRod;
    }
    const selSlot = rawSlots[data.hotbar?.sel ?? 0] ? (data.hotbar?.sel ?? 0) : Math.max(0, rawSlots.indexOf(activeRod));
    const state: GameState = {
      ...init,
      ...data,
      version: SAVE_VERSION,
      // Chỉ giữ duy nhất bản đồ câu cá 'lake': mọi bản đồ cũ tự động đưa về bến hồ câu
      player: {
        ...init.player,
        ...data.player,
        ...(stayOnLake ? {} : { map: 'lake', x: -1, y: -1 }),
      },
      stats: { ...init.stats, ...data.stats },
      profile: { ...init.profile, ...data.profile },
      cosmetics: {
        ...init.cosmetics,
        ...data.cosmetics,
        owned: mergedOwnedCos,
        back: data.cosmetics?.back ?? init.cosmetics.back ?? null,
        presets: Array.isArray(data.cosmetics?.presets) ? data.cosmetics.presets : [],
      },
      fishingGear: {
        ...init.fishingGear,
        ...data.fishingGear,
        rods: [...new Set<string>(['rod_bamboo', ...(Array.isArray(data.fishingGear?.rods) ? data.fishingGear.rods : [])])],
        rod: activeRod,
        reels: mergedReels,
        reel: data.fishingGear?.reel ?? 'reel_wood',
        bobbers: mergedBobbers,
        bobber: data.fishingGear?.bobber ?? 'bobber_classic',
      },
      titles: { owned, active },
      // chỉ giữ id mã quà của DB (gift_*); mã offline cũ đã bị xoá
      redeemed: Array.isArray(data.redeemed) ? data.redeemed.filter((c: unknown) => typeof c === 'string' && c.startsWith('gift_')) : [],
      inventory: moved ? { ...init.inventory, ...data.inventory } : data.inventory,
      story: moved ? init.story : data.story,
      hotbar: { slots: rawSlots.slice(0, 10), sel: selSlot },
    };
    if (state.player?.equip?.armor) {
      state.player.equip.armor = null;
    }
    if (Array.isArray(state.player?.owned)) {
      state.player.owned = state.player.owned.filter((id: unknown) => id !== 'cloth');
    }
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
    const clean = sanitizeGameState(g);
    localStorage.setItem(SAVE_KEY, JSON.stringify(clean));
    const owner = localStorage.getItem('nong-trai-mao-hiem:owner');
    if (owner) {
      localStorage.setItem(`nong-trai-mao-hiem:save:${owner}`, JSON.stringify(clean));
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
const startedAt = Date.now();
const booted = boot(startedAt);

export const useGame = create<Store>()((set, get) => ({
  game: booted.game,
  now: startedAt,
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
    const draft = structuredClone(get().game);
    const now = Date.now();
    try {
      const result = fn(draft, now);
      draft.lastTick = Math.max(draft.lastTick || 0, now);
      set({ game: draft, now });
      return result;
    } catch (e) {
      if (e instanceof GameError) {
        get().toast(e.message, 'err');
        return undefined;
      }
      throw e;
    }
  },

  setPlayer: (patch) => set((s) => ({ game: { ...s.game, player: { ...s.game.player, ...patch } } })),

  tick: () => {
    const draft = structuredClone(get().game);
    const now = Date.now();
    const dt = now - get().now;
    tickGame(draft, now);
    weekStatsRollover(draft, now);
    refillOrders(draft, now);
    if (document.visibilityState === 'visible') trackOnline(draft, now, dt);
    const gained = syncTopTitles(draft, now);
    set({ game: draft, now });
    for (const id of gained) {
      const t = TITLE_BY_ID[id];
      get().toast(`${t.rank === 1 ? '👑' : '🏅'} Top ${t.rank} ${BOARD_BY_ID[t.board!].name}: danh hiệu « ${t.name} »!`);
    }
  },

  toast: (text, kind = 'ok') => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 2800);
  },

  dismissWelcome: () => set({ welcome: null }),

  exportSave: () => btoa(unescape(encodeURIComponent(JSON.stringify(get().game)))),

  importSave: (code) => {
    try {
      // Ở chế độ Online (tài khoản đã liên kết đám mây), không cho dán mã save thô đè lên tiến trình đám mây
      if (localStorage.getItem('nong-trai-mao-hiem:owner')) return false;
      const trimmed = code.trim();
      if (!trimmed || trimmed.length > 700_000) return false;
      const data = JSON.parse(decodeURIComponent(escape(atob(trimmed))));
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
    set({ game, now, welcome });
    return true;
  },

  resetGame: () => {
    const now = Date.now();
    const game = createInitialState(now);
    tickGame(game, now);
    writeSave(game);
    set({ game, now, welcome: null });
  },

  saveNow: () => {
    const now = Date.now();
    const g = get().game;
    g.lastTick = Math.max(g.lastTick || 0, now);
    writeSave(g);
  },
}));

// Chặn phơi bày store nội bộ ra global window chống can thiệp Console
if (typeof window !== 'undefined') {
  delete (window as any).__store;
}

// Lưu tối đa mỗi 2 giây, và ngay khi ẩn app / đóng tab
let saveTimer: number | undefined;
useGame.subscribe((s, prev) => {
  if (s.game === prev.game || saveTimer !== undefined) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    writeSave(useGame.getState().game);
  }, 2000);
});
const flush = () => writeSave(useGame.getState().game);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});
window.addEventListener('pagehide', flush);
