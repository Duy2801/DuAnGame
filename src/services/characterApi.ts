import { create } from 'zustand';
import type { CosmeticKind } from '../game/config/shops';
import { createInitialState, migratePhase3State } from '../game/state';
import { applyOutfitPreset } from '../game/logic/shop';
import {
  createProfile,
  inferDefaultChibiId,
  isPlayableChibiIdForGender,
  resolveProfileChibiId,
} from '../game/logic/player';
import type { GameState, PlayableChibiId } from '../game/types';
import { useGame } from '../store';
import { ONLINE } from './config';
import { db, getActiveUser, lockSessionChibiId, pushAll, useOnline } from './online';
import { devWarn } from './safeError';

export const MAX_CHAR_SLOTS = 1;

const LOCKED_CREATE_ERROR =
  'Tài khoản này đã tạo nhân vật cố định và không thể tạo hoặc đổi nhân vật khác!';
const LOCKED_DELETE_ERROR =
  'Nhân vật đã được khóa cố định với tài khoản và không thể xóa.';

export function normalizeCharName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/**
 * Kiểm tra tên nhân vật đã có người sử dụng hay chưa (không phân biệt hoa/thường & khoảng trắng).
 * - Khi online: gọi RPC `check_character_name_available` kiểm tra trên TOÀN BỘ bảng `public.characters` trong Supabase DB.
 * - Khi offline: kiểm tra tất cả nhân vật đã lưu cục bộ trên trình duyệt.
 */
export async function checkCharacterNameAvailable(
  name: string,
  excludeId?: string | null,
): Promise<{ available: boolean; reason?: string }> {
  const norm = normalizeCharName(name);
  if (norm.length < 2 || norm.length > 16) {
    return { available: false, reason: 'Tên nhân vật phải dài từ 2 đến 16 ký tự.' };
  }
  const lower = norm.toLowerCase();

  // Kiểm tra nhanh danh sách nhân vật hiện có trong bộ nhớ
  const localDup = useCharacters
    .getState()
    .list.some((c) => c.id !== excludeId && normalizeCharName(c.name).toLowerCase() === lower);
  if (localDup) {
    return { available: false, reason: 'Tên nhân vật này đã tồn tại, hãy chọn tên khác!' };
  }

  if (isDbReady() && db && getActiveUser()) {
    try {
      const { data, error } = await db.rpc('check_character_name_available', {
        p_name: norm,
        p_exclude_id: excludeId ?? null,
      });
      if (!error && typeof data === 'boolean') {
        return data
          ? { available: true }
          : { available: false, reason: 'Tên nhân vật này đã có người sử dụng, hãy chọn tên khác!' };
      }
    } catch (e) {
      devWarn('[characterApi] Lỗi kiểm tra trùng tên:', e);
    }
  }
  return { available: true };
}
const LOCAL_CHARS_KEY = 'ho-thanh-binh:characters:v1';

export interface CharacterAppearance {
  chibiId: PlayableChibiId;
  hair: number;
  hairStyle: string;
  skin: number;
  eyes: number;
  eyeStyle?: string;
  cloth: number;
}

export interface CharacterRecord {
  id: string;
  slot: 1 | 2 | 3;
  name: string;
  gender: 'm' | 'f';
  appearance: CharacterAppearance;
  cosmetics: GameState['cosmetics'];
  rodId: string;
  reelId: string;
  bobberId: string;
  level: number;
  xp: number;
  gold: number;
  gems: number;
  fishCount: number;
  biggestCm: number;
  saveData: GameState;
  isActive: boolean;
  updatedAt: string;
}

interface CharacterStore {
  list: CharacterRecord[];
  activeId: string | null;
  loading: boolean;
  saving: boolean;
  source: 'db' | 'local';
  error: string;
}

export const useCharacters = create<CharacterStore>()(() => ({
  list: [],
  activeId: null,
  loading: false,
  saving: false,
  source: ONLINE ? 'db' : 'local',
  error: '',
}));

function genLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'char_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
}

function resolvePersistedChibiId(
  gender: 'm' | 'f',
  appChibi: unknown,
  saveChibi: unknown,
  hairStyle?: string | null,
): PlayableChibiId {
  if (isPlayableChibiIdForGender(appChibi, gender)) return appChibi;
  if (isPlayableChibiIdForGender(saveChibi, gender)) return saveChibi;
  return inferDefaultChibiId(gender, hairStyle);
}

function recordFromState(g: GameState, slot: 1 | 2 | 3, id?: string, isActive = true): CharacterRecord {
  const gender: 'm' | 'f' = g.profile.gender === 'f' ? 'f' : 'm';
  const chibiId = resolveProfileChibiId(g.profile);
  const saveData = structuredClone(g);
  saveData.profile = { ...saveData.profile, gender, chibiId };
  migratePhase3State(saveData);
  return {
    id: id || genLocalId(),
    slot,
    name: g.profile.name || 'Cần Thủ',
    gender,
    appearance: {
      chibiId,
      hair: g.profile.hair ?? 0,
      hairStyle: g.profile.hairStyle || 'short',
      skin: g.profile.skin ?? 1,
      eyes: g.profile.eyes ?? 0,
      eyeStyle: g.profile.eyeStyle || 'sparkle',
      cloth: g.profile.cloth ?? 0,
    },
    cosmetics: structuredClone(g.cosmetics),
    rodId: g.fishingGear?.rod || 'rod_bamboo',
    reelId: g.fishingGear?.reel || 'reel_wood',
    bobberId: g.fishingGear?.bobber || 'bobber_classic',
    level: g.player?.level ?? 1,
    xp: g.player?.xp ?? 0,
    gold: Math.max(0, Math.floor(g.gold ?? 0)),
    gems: Math.max(0, Math.floor(g.gems ?? 0)),
    fishCount: g.stats?.fish ?? 0,
    biggestCm: Number(g.fishing?.biggest?.cm ?? 0),
    saveData,
    isActive,
    updatedAt: new Date().toISOString(),
  };
}

function rowToRecord(r: any): CharacterRecord {
  const fallback = createInitialState(Date.now());
  const rawSd: GameState =
    r.save_data && typeof r.save_data === 'object' && r.save_data.version ? r.save_data : fallback;
  const sd: GameState = structuredClone(rawSd);
  const app = r.appearance && typeof r.appearance === 'object' ? r.appearance : sd.profile;
  const gender: 'm' | 'f' = r.gender === 'f' || sd.profile?.gender === 'f' ? 'f' : 'm';
  const hairStyle = String(app?.hairStyle || sd.profile?.hairStyle || 'short');
  const chibiId = resolvePersistedChibiId(gender, app?.chibiId, sd.profile?.chibiId, hairStyle);
  sd.profile = {
    ...fallback.profile,
    ...sd.profile,
    gender,
    hairStyle,
    chibiId,
  };
  migratePhase3State(sd);
  return {
    id: String(r.id),
    slot: (Math.min(3, Math.max(1, Number(r.slot) || 1))) as 1 | 2 | 3,
    name: String(r.name || sd.profile?.name || 'Cần Thủ'),
    gender,
    appearance: {
      chibiId,
      hair: Number(app?.hair ?? 0),
      hairStyle,
      skin: Number(app?.skin ?? 1),
      eyes: Number(app?.eyes ?? 0),
      eyeStyle: String(app?.eyeStyle || 'sparkle'),
      cloth: Number(app?.cloth ?? 0),
    },
    cosmetics: r.cosmetics && typeof r.cosmetics === 'object' && Array.isArray(r.cosmetics.owned) ? r.cosmetics : sd.cosmetics,
    rodId: String(r.rod_id || sd.fishingGear?.rod || 'rod_bamboo'),
    reelId: String(r.reel_id || sd.fishingGear?.reel || 'reel_wood'),
    bobberId: String(r.bobber_id || sd.fishingGear?.bobber || 'bobber_classic'),
    level: Number(r.level ?? sd.player?.level ?? 1),
    xp: Number(r.xp ?? sd.player?.xp ?? 0),
    gold: Number(r.gold ?? sd.gold ?? 0),
    gems: Number(r.gems ?? sd.gems ?? 0),
    fishCount: Number(r.fish_count ?? sd.stats?.fish ?? 0),
    biggestCm: Number(r.biggest_cm ?? sd.fishing?.biggest?.cm ?? 0),
    saveData: sd,
    isActive: Boolean(r.is_active),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function normalizeLocalRecord(rec: CharacterRecord): { record: CharacterRecord; migrated: boolean } {
  const gender: 'm' | 'f' = rec.gender === 'f' || rec.saveData?.profile?.gender === 'f' ? 'f' : 'm';
  const hairStyle = String(rec.appearance?.hairStyle || rec.saveData?.profile?.hairStyle || 'short');
  const chibiId = resolvePersistedChibiId(gender, rec.appearance?.chibiId, rec.saveData?.profile?.chibiId, hairStyle);
  const needsApp = rec.appearance?.chibiId !== chibiId;
  const needsSave = rec.saveData?.profile?.chibiId !== chibiId;
  if (!needsApp && !needsSave) return { record: rec, migrated: false };
  const nextSave = structuredClone(rec.saveData);
  if (nextSave?.profile) {
    nextSave.profile = { ...nextSave.profile, gender, hairStyle, chibiId };
  }
  return {
    record: {
      ...rec,
      gender,
      appearance: {
        ...(rec.appearance ?? { hair: 0, hairStyle, skin: 1, eyes: 0, cloth: 0 }),
        hairStyle,
        chibiId,
      },
      saveData: nextSave,
    },
    migrated: true,
  };
}

function localKeyFor(uid?: string | null) {
  return uid ? `${LOCAL_CHARS_KEY}:${uid}` : LOCAL_CHARS_KEY;
}

function readLocalChars(uid?: string | null): CharacterRecord[] {
  try {
    const raw = localStorage.getItem(localKeyFor(uid));
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    let anyMigrated = false;
    const normalized = arr.map((item) => {
      const { record, migrated } = normalizeLocalRecord(item as CharacterRecord);
      if (migrated) anyMigrated = true;
      return record;
    });
    if (anyMigrated) writeLocalChars(normalized, uid);
    return normalized;
  } catch {
    return [];
  }
}

function writeLocalChars(list: CharacterRecord[], uid?: string | null) {
  try {
    localStorage.setItem(localKeyFor(uid), JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function isDbReady() {
  return Boolean(ONLINE && db && useOnline.getState().status === 'in' && getActiveUser());
}

let loadCharsInFlight: Promise<CharacterRecord[]> | null = null;

/** Tải nhân vật cố định (tối đa 1 nhân vật) của tài khoản từ Supabase DB (hoặc bộ nhớ cục bộ khi offline) */
export function loadCharacters(): Promise<CharacterRecord[]> {
  if (loadCharsInFlight) return loadCharsInFlight;
  loadCharsInFlight = loadCharactersImpl().finally(() => {
    loadCharsInFlight = null;
  });
  return loadCharsInFlight;
}

async function loadCharactersImpl(): Promise<CharacterRecord[]> {
  useCharacters.setState({ loading: true, error: '' });
  const u = getActiveUser();
  const uid = u?.id ?? null;

  if (isDbReady() && db && u) {
    try {
      const { data, error } = await db
        .from('characters')
        .select('*')
        .eq('user_id', u.id)
        .order('slot', { ascending: true });

      if (error) throw error;

      const rawRows = data ?? [];
      let records = rawRows.map(rowToRecord);

      // Nếu tài khoản đã có nhân vật trong `saves` cũ nhưng chưa có dòng trong `characters`, tự tạo Ô #1 lên DB
      const currentGame = useGame.getState().game;
      if (records.length === 0 && currentGame.profile.created) {
        const migrated = recordFromState(currentGame, 1, undefined, true);
        const { data: inserted, error: insErr } = await db
          .from('characters')
          .upsert(
            {
              user_id: u.id,
              slot: 1,
              name: migrated.name,
              gender: migrated.gender,
              appearance: migrated.appearance,
              cosmetics: migrated.cosmetics,
              rod_id: migrated.rodId,
              reel_id: migrated.reelId,
              bobber_id: migrated.bobberId,
              level: migrated.level,
              xp: migrated.xp,
              gold: migrated.gold,
              gems: migrated.gems,
              fish_count: migrated.fishCount,
              biggest_cm: migrated.biggestCm,
              save_data: migrated.saveData,
              is_active: true,
            },
            { onConflict: 'user_id,slot' },
          )
          .select('*')
          .single();
        if (!insErr && inserted) {
          records = [rowToRecord(inserted)];
        }
      }

      const active = records.find((c) => c.isActive) ?? records[0] ?? null;
      // Save DB cũ chưa có `chibiId` trong appearance / save_data → suy diễn 1 lần & khóa vĩnh viễn ngược lên DB
      if (active) {
        const rawActive = rawRows.find((r: any) => String(r.id) === active.id);
        if (
          rawActive &&
          (!isPlayableChibiIdForGender(rawActive.appearance?.chibiId, active.gender) ||
            !isPlayableChibiIdForGender(rawActive.save_data?.profile?.chibiId, active.gender))
        ) {
          void db
            .from('characters')
            .update({
              appearance: active.appearance,
              save_data: active.saveData,
            })
            .eq('id', active.id)
            .eq('user_id', u.id);
        }
      }
      const lockedRecords = active ? [{ ...active, isActive: true }] : [];
      writeLocalChars(lockedRecords, uid);
      useCharacters.setState({
        list: lockedRecords,
        activeId: active?.id ?? null,
        loading: false,
        source: 'db',
        error: '',
      });
      return lockedRecords;
    } catch (e: any) {
      devWarn('[characterApi] Dùng bản dự phòng nhân vật:', e?.message ?? e);
    }
  }

  // Offline hoặc fallback cục bộ
  let local = readLocalChars(uid);
  const currentGame = useGame.getState().game;
  if (local.length === 0 && currentGame.profile.created) {
    local = [recordFromState(currentGame, 1, undefined, true)];
    writeLocalChars(local, uid);
  }
  const active = local.find((c) => c.isActive) ?? local[0] ?? null;
  const lockedLocal = active ? [{ ...active, isActive: true }] : [];
  if (local.length > lockedLocal.length) {
    writeLocalChars(lockedLocal, uid);
  }
  useCharacters.setState({
    list: lockedLocal,
    activeId: active?.id ?? null,
    loading: false,
    source: 'local',
    error: '',
  });
  return lockedLocal;
}

export interface CreateCharacterInput {
  slot: 1 | 2 | 3;
  name: string;
  gender: 'm' | 'f';
  chibiId?: PlayableChibiId;
  hair: number;
  hairStyle: string;
  skin: number;
  eyes: number;
  eyeStyle?: string;
  cloth: number;
  presetSlots?: Partial<Record<CosmeticKind, string | null>>;
}

/** Tạo nhân vật cố định duy nhất của tài khoản, lưu trực tiếp vào Supabase `public.characters`, kích hoạt & đồng bộ save */
export async function createCharacterInDb(input: CreateCharacterInput): Promise<CharacterRecord | null> {
  const u = getActiveUser();
  const uid = u?.id ?? null;

  // Chặn tuyệt đối tạo nhân vật thứ 2 nếu tài khoản đã có nhân vật cố định
  if (useCharacters.getState().list.length >= MAX_CHAR_SLOTS) {
    useCharacters.setState({ saving: false, error: LOCKED_CREATE_ERROR });
    return null;
  }

  useCharacters.setState({ saving: true, error: '' });

  // Xác minh trực tiếp trên DB (online) hoặc bộ nhớ cục bộ (offline) để đảm bảo không tồn tại nhân vật cũ
  if (isDbReady() && db && u) {
    try {
      const { data: existingRows, error: checkErr } = await db
        .from('characters')
        .select('id')
        .eq('user_id', u.id)
        .limit(1);
      if (!checkErr && Array.isArray(existingRows) && existingRows.length > 0) {
        useCharacters.setState({ saving: false, error: LOCKED_CREATE_ERROR });
        return null;
      }
    } catch (e) {
      devWarn('[characterApi] Lỗi kiểm tra nhân vật hiện có:', e);
    }
  } else if (readLocalChars(uid).length >= MAX_CHAR_SLOTS) {
    useCharacters.setState({ saving: false, error: LOCKED_CREATE_ERROR });
    return null;
  }

  const cleanName = normalizeCharName(input.name);
  const check = await checkCharacterNameAvailable(cleanName, null);
  if (!check.available) {
    useCharacters.setState({ saving: false, error: check.reason || 'Tên nhân vật đã tồn tại!' });
    return null;
  }

  const now = Date.now();
  const fresh = createInitialState(now);
  const gender: 'm' | 'f' = input.gender === 'f' ? 'f' : 'm';
  const lockedChibiId: PlayableChibiId = isPlayableChibiIdForGender(input.chibiId, gender)
    ? input.chibiId
    : inferDefaultChibiId(gender, input.hairStyle);
  createProfile(fresh, {
    name: cleanName,
    gender,
    chibiId: lockedChibiId,
    hair: input.hair,
    hairStyle: input.hairStyle,
    skin: input.skin,
    eyes: input.eyes,
    eyeStyle: input.eyeStyle || 'sparkle',
    cloth: 0,
  });
  if (input.presetSlots) {
    applyOutfitPreset(fresh, input.presetSlots);
  }
  fresh.lastTick = now;

  const fixedSlot: 1 = 1;
  let createdRec = recordFromState(fresh, fixedSlot, undefined, true);

  if (isDbReady() && db && u) {
    try {
      const { data, error } = await db
        .from('characters')
        .insert({
          user_id: u.id,
          slot: fixedSlot,
          name: createdRec.name,
          gender: createdRec.gender,
          appearance: createdRec.appearance,
          cosmetics: createdRec.cosmetics,
          rod_id: createdRec.rodId,
          reel_id: createdRec.reelId,
          bobber_id: createdRec.bobberId,
          level: createdRec.level,
          xp: createdRec.xp,
          gold: createdRec.gold,
          gems: createdRec.gems,
          fish_count: createdRec.fishCount,
          biggest_cm: createdRec.biggestCm,
          save_data: createdRec.saveData,
          is_active: true,
        })
        .select('*')
        .single();

      if (error) throw error;
      createdRec = rowToRecord(data);
    } catch (e: any) {
      const msg = String(e?.message ?? e ?? '');
      if (msg.includes('characters_name_lower_unique')) {
        useCharacters.setState({ saving: false, error: 'Tên nhân vật này đã có người sử dụng, hãy chọn tên khác!' });
        return null;
      }
      if (e?.code === '23505' && (msg.includes('user_id') || msg.includes('slot'))) {
        useCharacters.setState({ saving: false, error: LOCKED_CREATE_ERROR });
        return null;
      }
      if (e?.code === '23505' || msg.toLowerCase().includes('duplicate')) {
        useCharacters.setState({ saving: false, error: 'Tên nhân vật này đã có người sử dụng, hãy chọn tên khác!' });
        return null;
      }
      devWarn('[characterApi] Lỗi lưu nhân vật:', msg);
      useCharacters.setState({ error: '' });
    }
  }

  // Nạp vào store game & đồng bộ saves / players
  lockSessionChibiId(createdRec.appearance.chibiId);
  useGame.getState().loadGame(createdRec.saveData);
  useGame.getState().saveNow();

  const nextList = [createdRec];
  writeLocalChars(nextList, uid);
  useCharacters.setState({ list: nextList, activeId: createdRec.id, saving: false });

  if (isDbReady()) {
    await pushAll().catch(() => {});
  }
  return createdRec;
}

/** Chọn nhân vật trong DB để vào game — nạp đúng save_data (kèm `chibiId` đã khóa) và đồng bộ saves/players */
export async function selectCharacterInDb(charId: string): Promise<CharacterRecord | null> {
  const rawCur = useCharacters.getState().list.find((c) => c.id === charId);
  if (!rawCur) return null;
  const { record: cur } = normalizeLocalRecord(rawCur);
  useCharacters.setState({ saving: true, error: '' });
  const u = getActiveUser();
  const uid = u?.id ?? null;

  if (isDbReady() && db && u) {
    try {
      // Tránh cập nhật trùng 2 lần trên cùng 1 dòng gây lỗi rate-limit P0429 của trigger DB
      if (useCharacters.getState().list.length > 1) {
        await db.from('characters').update({ is_active: false }).eq('user_id', u.id).neq('id', charId);
      }
      if (!cur.isActive) {
        const { error: actErr } = await db
          .from('characters')
          .update({ is_active: true })
          .eq('id', charId)
          .eq('user_id', u.id);
        if (actErr && actErr.code !== 'P0429') {
          devWarn('[characterApi] Lỗi đánh dấu nhân vật active:', actErr);
        }
      }
    } catch (e) {
      devWarn('[characterApi] Lỗi chuyển nhân vật active:', e);
    }
  }

  const nextList = useCharacters
    .getState()
    .list.map((c) => (c.id === charId ? { ...cur, isActive: true } : { ...c, isActive: false }));
  writeLocalChars(nextList, uid);
  useCharacters.setState({ list: nextList, activeId: charId, saving: false });

  // Đảm bảo `chibiId` cố định luôn được giữ nguyên khi nạp save của nhân vật vào game store
  const lockedChibiId = cur.appearance.chibiId;
  const saveToLoad = structuredClone(cur.saveData);
  saveToLoad.profile = { ...saveToLoad.profile, gender: cur.gender, chibiId: lockedChibiId };

  lockSessionChibiId(lockedChibiId);
  useGame.getState().loadGame(saveToLoad);
  if (useGame.getState().game.profile.chibiId !== lockedChibiId) {
    useGame.getState().apply((draft) => {
      draft.profile.chibiId = lockedChibiId;
    });
  }
  useGame.getState().saveNow();
  if (isDbReady()) {
    void pushAll();
  }
  return cur;
}

/** Alias cho `selectCharacterInDb` — vào thế giới bằng nhân vật cố định đã chọn */
export const enterCharacter = selectCharacterInDb;

/** Nhân vật đã gắn cố định với tài khoản — chặn sửa đổi thông tin gốc */
export async function updateCharacterInDb(
  _charId: string,
  _patch: Partial<CreateCharacterInput>,
): Promise<CharacterRecord | null> {
  useCharacters.setState({
    saving: false,
    error: LOCKED_CREATE_ERROR,
  });
  return null;
}

/** Nhân vật đã gắn cố định với tài khoản — chặn mọi thao tác xóa */
export async function deleteCharacterInDb(_charId: string): Promise<boolean> {
  useCharacters.setState({
    saving: false,
    error: LOCKED_DELETE_ERROR,
  });
  return false;
}

/** Đồng bộ tiến trình mới nhất của nhân vật đang chơi ngược vào bảng `public.characters` */
export async function syncActiveCharacterToDb(g: GameState): Promise<void> {
  if (!g.profile.created) return;
  const st = useCharacters.getState();
  const active = st.list.find((c) => c.id === st.activeId);
  const u = getActiveUser();
  const uid = u?.id ?? null;

  if (!active) return;

  // Giữ bất biến `chibiId` đã khóa của nhân vật (kể cả khi state cũ thiếu trường)
  const gender: 'm' | 'f' = g.profile.gender === 'f' ? 'f' : 'm';
  const lockedChibiId = isPlayableChibiIdForGender(active.appearance?.chibiId, gender)
    ? active.appearance.chibiId
    : resolveProfileChibiId(g.profile);
  const syncedGame: GameState =
    g.profile.chibiId === lockedChibiId
      ? g
      : { ...g, profile: { ...g.profile, gender, chibiId: lockedChibiId } };

  const updated = recordFromState(syncedGame, active.slot, active.id, true);
  const nextList = st.list.map((c) => (c.id === active.id ? updated : c));
  writeLocalChars(nextList, uid);
  useCharacters.setState({ list: nextList });

  if (isDbReady() && db && u) {
    try {
      await db
        .from('characters')
        .update({
          name: updated.name,
          gender: updated.gender,
          appearance: updated.appearance,
          cosmetics: updated.cosmetics,
          rod_id: updated.rodId,
          reel_id: updated.reelId,
          bobber_id: updated.bobberId,
          level: updated.level,
          xp: updated.xp,
          gold: updated.gold,
          gems: updated.gems,
          fish_count: updated.fishCount,
          biggest_cm: updated.biggestCm,
          save_data: updated.saveData,
          is_active: true,
        })
        .eq('id', active.id)
        .eq('user_id', u.id);
    } catch (e) {
      devWarn('[characterApi] Đồng bộ nhân vật lỗi nhẹ:', e);
    }
  }
}

export function resetCharactersLocalState() {
  useCharacters.setState({ list: [], activeId: null, loading: false, saving: false, error: '' });
}
