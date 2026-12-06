// =========================================================================
// 🤝 FISH TRADE API — TRAO ĐỔI CÁ CẦN THỦ AN TOÀN (LUẬT ≥ 2 CON + CHỐNG BUG)
// Hỗ trợ đồng bộ cả 2 chế độ: Supabase RPC Online & Hybrid/Offline Local
// =========================================================================

import { FISH_BY_ID as FISH_SPECIES_BY_ID } from '../game/config/fishingZones';
import {
  MAX_PENDING_OUTGOING_TRADES,
  MIN_FISH_COPIES_TO_TRADE,
} from '../game/config/fishCollectionEvents';
import {
  canTradeFishSpecies,
  extractOneSpareFishForTrade,
  grantTradedFishToBag,
  isTradeProcessed,
  markTradeProcessed,
} from '../game/logic/fishCollectionEvents';
import type { CaughtFish } from '../game/types';
import { fmt } from '../game/utils';
import { useGame } from '../store';
import { syncActiveCharacterToDb } from './characterApi';
import { ONLINE } from './config';
import { db, getActiveUser, pushAllDebounced } from './online';
import { devWarn } from './safeError';

export type FishTradeStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface FishTradeOffer {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  offeredFishId: string;
  offeredFish: CaughtFish;
  requestedFishId: string;
  counterFish?: CaughtFish | null;
  note?: string;
  status: FishTradeStatus;
  senderSettled?: boolean;
  createdAt: number;
  updatedAt: number;
  isLocal?: boolean;
}

const LOCAL_TRADES_KEY = 'htb:fish_trades:v1';

function getMyUserId(): string {
  return getActiveUser()?.id || 'local_self';
}

function getMyDisplayName(): string {
  const g = useGame.getState().game;
  return g.profile?.name || 'Cần Thủ';
}

function persistState() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

function isRpcMissingError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  const code = String(e?.code || '');
  const msg = String(e?.message || '').toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

function readLocalTrades(): FishTradeOffer[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRADES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FishTradeOffer[]) : [];
  } catch {
    return [];
  }
}

function writeLocalTrades(list: FishTradeOffer[]): void {
  try {
    localStorage.setItem(LOCAL_TRADES_KEY, JSON.stringify(list.slice(0, 40)));
  } catch {
    /* ignore storage quota */
  }
}

/** Kiểm tra xem userId có phải UUID thật trên Supabase không */
function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

/**
 * Tải danh sách giao dịch cá (đến & đi), đồng thời tự động tất toán 1 lần duy nhất
 * các giao dịch gửi đi đã được đối phương chấp nhận / từ chối (chống nhận đúp tuyệt đối).
 */
export async function listFishTrades(): Promise<{ offers: FishTradeOffer[]; mode: 'online' | 'local'; settledNotes: string[] }> {
  const myId = getMyUserId();
  const settledNotes: string[] = [];

  if (ONLINE && db && getActiveUser()) {
    try {
      const { data, error } = await db.rpc('list_fish_trades');
      if (error) {
        if (!isRpcMissingError(error)) {
          devWarn('[fishTradeApi] list_fish_trades error:', error);
        }
      } else if (Array.isArray(data)) {
        const offers = data as FishTradeOffer[];
        // Tất toán tự động 1 lần cho các đề nghị đã kết thúc mà người gửi chưa nhận cá về túi
        for (const o of offers) {
          if (o.senderId === myId && !o.senderSettled && o.status !== 'pending') {
            const settleKey = `trade_settle:${o.id}`;
            if (isTradeProcessed(useGame.getState().game, settleKey)) continue;
            try {
              const { data: sRes, error: sErr } = await db.rpc('settle_fish_trade_sender', { p_trade_id: o.id });
              if (!sErr && sRes?.ok && sRes.fish) {
                const fish = sRes.fish as CaughtFish;
                useGame.getState().apply((st, now) => {
                  if (isTradeProcessed(st, settleKey)) return;
                  grantTradedFishToBag(st, fish, now);
                  markTradeProcessed(st, settleKey);
                });
                o.senderSettled = true;
                persistState();
                if (o.status === 'accepted') {
                  settledNotes.push(`🤝 ${o.receiverName} đã đồng ý trao đổi! Bạn nhận được ${fish.emoji} ${fish.name} (${fish.cm}cm)`);
                } else {
                  settledNotes.push(`↩️ Giao dịch với ${o.receiverName} đã đóng — hoàn trả ${fish.emoji} ${fish.name} về Túi Cá`);
                }
              }
            } catch (err) {
              devWarn('[fishTradeApi] settle error:', err);
            }
          }
        }
        return { offers, mode: 'online', settledNotes };
      }
    } catch (err) {
      devWarn('[fishTradeApi] listFishTrades exception:', err);
    }
  }

  // Fallback Local / Offline (vẫn giữ đầy đủ các lời mời cục bộ)
  const local = readLocalTrades();
  return { offers: local, mode: 'local', settledNotes };
}

/**
 * 📤 Gửi lời mời trao đổi cá cho 1 người bạn (áp chặt luật ≥ 2 con cùng loại + ký quỹ ngay lập tức!)
 */
export async function createFishTradeOffer(params: {
  receiverId: string;
  receiverName: string;
  offeredFishId: string;
  requestedFishId: string;
  note?: string;
}): Promise<{ ok: boolean; message: string; offer?: FishTradeOffer }> {
  const myId = getMyUserId();
  const myName = getMyDisplayName();

  if (!params.receiverId || params.receiverId === myId) {
    return { ok: false, message: 'Không thể tự trao đổi cá với chính mình!' };
  }
  if (!params.offeredFishId || !params.requestedFishId) {
    return { ok: false, message: 'Vui lòng chọn đủ loài cá đưa ra và loài cá muốn nhận.' };
  }
  if (params.offeredFishId === params.requestedFishId) {
    return { ok: false, message: 'Loài cá đưa ra và loài cá muốn nhận phải khác nhau.' };
  }

  // Kiểm tra trước trạng thái hiện tại
  const stateNow = useGame.getState().game;
  const nowTs = Date.now();
  const preCheck = canTradeFishSpecies(stateNow, params.offeredFishId, nowTs);
  if (!preCheck.ok) {
    return { ok: false, message: preCheck.reason || `Cần tối thiểu ${MIN_FISH_COPIES_TO_TRADE} con cùng loại mới được trao đổi!` };
  }

  // Kiểm tra giới hạn tối đa 3 lời mời đang chờ
  const existing = await listFishTrades();
  const myPending = existing.offers.filter((o) => o.senderId === myId && o.status === 'pending');
  if (myPending.length >= MAX_PENDING_OUTGOING_TRADES) {
    return {
      ok: false,
      message: `Bạn đang có ${myPending.length}/${MAX_PENDING_OUTGOING_TRADES} lời mời chờ xử lý — hãy hủy bớt hoặc đợi bạn bè phản hồi!`,
    };
  }

  // Bước nguyên tử 1: Rút 1 con cá dư (nhỏ nhất, chưa khóa) + trừ phí niêm phong vào ký quỹ ngay
  let escrowed: { fish: CaughtFish; feePaid: number } | undefined;
  try {
    escrowed = useGame.getState().apply((st, now) => extractOneSpareFishForTrade(st, params.offeredFishId, now, { chargeFee: true }));
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Không thể tạo giao dịch' };
  }
  if (!escrowed) {
    return { ok: false, message: 'Không thể rút cá dư vào ký quỹ giao dịch.' };
  }

  const offeredFish = escrowed.fish;
  const feePaid = escrowed.feePaid;
  const useOnlineRpc = ONLINE && db && getActiveUser() && isUuid(params.receiverId);

  if (useOnlineRpc && db) {
    try {
      const { data, error } = await db.rpc('create_fish_trade', {
        p_receiver_id: params.receiverId,
        p_receiver_name: params.receiverName,
        p_sender_name: myName,
        p_offered_fish: offeredFish,
        p_requested_fish_id: params.requestedFishId,
        p_note: (params.note || '').slice(0, 80),
      });
      if (!error && data?.ok) {
        persistState();
        const created: FishTradeOffer = {
          id: String(data.id),
          senderId: myId,
          senderName: myName,
          receiverId: params.receiverId,
          receiverName: params.receiverName,
          offeredFishId: offeredFish.id,
          offeredFish,
          requestedFishId: params.requestedFishId,
          note: params.note || '',
          status: 'pending',
          senderSettled: false,
          createdAt: Number(data.createdAt) || Date.now(),
          updatedAt: Number(data.createdAt) || Date.now(),
        };
        const reqName = FISH_SPECIES_BY_ID[params.requestedFishId]?.name ?? params.requestedFishId;
        return {
          ok: true,
          offer: created,
          message: `📤 Đã ký quỹ ${offeredFish.emoji} ${offeredFish.name} (phí 🪙 ${fmt(feePaid)}) gửi tới ${params.receiverName} để đổi lấy ${reqName}!`,
        };
      }
      if (error && !isRpcMissingError(error)) {
        // Server từ chối → hoàn trả cá + phí ngay lập tức để không mất đồ!
        useGame.getState().apply((st, now) => {
          grantTradedFishToBag(st, offeredFish, now);
          st.gold = (st.gold || 0) + feePaid;
          if (st.fishTradeDaily && st.fishTradeDaily.count > 0) st.fishTradeDaily.count -= 1;
        });
        persistState();
        return { ok: false, message: error.message || 'Máy chủ từ chối đề nghị trao đổi' };
      }
    } catch (err) {
      devWarn('[fishTradeApi] create_fish_trade error, fallback local:', err);
    }
  }

  // Chế độ Local/Offline hoặc người bạn là Bot/NPC mô phỏng
  const localOffer: FishTradeOffer = {
    id: `ltr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    senderId: myId,
    senderName: myName,
    receiverId: params.receiverId,
    receiverName: params.receiverName,
    offeredFishId: offeredFish.id,
    offeredFish,
    requestedFishId: params.requestedFishId,
    note: params.note || '',
    status: 'pending',
    senderSettled: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isLocal: true,
  };
  const all = [localOffer, ...readLocalTrades()];
  writeLocalTrades(all);
  persistState();

  const reqName = FISH_SPECIES_BY_ID[params.requestedFishId]?.name ?? params.requestedFishId;
  return {
    ok: true,
    offer: localOffer,
    message: `📤 Đã ký quỹ ${offeredFish.emoji} ${offeredFish.name} (phí 🪙 ${fmt(feePaid)}) gửi tới ${params.receiverName} đổi lấy ${reqName}!`,
  };
}

/**
 * ✅ Chấp nhận lời mời trao đổi đến (áp chặt luật ≥ 2 con cùng loại cho BÊN NHẬN!)
 */
export async function acceptFishTradeOffer(offer: FishTradeOffer): Promise<{ ok: boolean; message: string }> {
  const myId = getMyUserId();
  if (offer.status !== 'pending') {
    return { ok: false, message: 'Giao dịch này đã kết thúc trước đó!' };
  }
  if (offer.receiverId !== myId) {
    return { ok: false, message: 'Bạn không phải người nhận của đề nghị này.' };
  }

  const recvKey = `trade_recv:${offer.id}`;
  if (isTradeProcessed(useGame.getState().game, recvKey)) {
    return { ok: false, message: 'Giao dịch này đã được ghi nhận vào Túi Cá rồi!' };
  }

  // Kiểm tra luật ≥ 2 con cùng loại cho loài đối phương yêu cầu!
  const check = canTradeFishSpecies(useGame.getState().game, offer.requestedFishId, Date.now());
  if (!check.ok) {
    return { ok: false, message: check.reason || `Bạn cần có tối thiểu ${MIN_FISH_COPIES_TO_TRADE} con cùng loại mới được trao đổi!` };
  }

  // Rút 1 con dư của bên nhận
  let extracted: { fish: CaughtFish; feePaid: number } | undefined;
  try {
    extracted = useGame.getState().apply((st, now) => extractOneSpareFishForTrade(st, offer.requestedFishId, now, { chargeFee: true }));
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Không thể xác nhận trao đổi' };
  }
  if (!extracted) {
    return { ok: false, message: 'Không thể rút cá dư từ Túi Cá.' };
  }

  const counterFish = extracted.fish;
  const feePaid = extracted.feePaid;

  if (!offer.isLocal && ONLINE && db && getActiveUser() && isUuid(offer.id)) {
    try {
      const { data, error } = await db.rpc('accept_fish_trade', {
        p_trade_id: offer.id,
        p_counter_fish: counterFish,
      });
      if (error || !data?.ok) {
        // Giao dịch đã bị hủy/đổi trước đó → hoàn trả ngay cá & phí cho bên nhận!
        useGame.getState().apply((st, now) => {
          grantTradedFishToBag(st, counterFish, now);
          st.gold = (st.gold || 0) + feePaid;
          if (st.fishTradeDaily && st.fishTradeDaily.count > 0) st.fishTradeDaily.count -= 1;
        });
        persistState();
        return { ok: false, message: error?.message || 'Giao dịch không còn khả dụng' };
      }

      const granted = (data.offeredFish || offer.offeredFish) as CaughtFish;
      useGame.getState().apply((st, now) => {
        if (isTradeProcessed(st, recvKey)) return;
        grantTradedFishToBag(st, granted, now);
        markTradeProcessed(st, recvKey);
      });
      persistState();
      return {
        ok: true,
        message: `🤝 Trao đổi thành công! Nhận ${granted.emoji} ${granted.name} (${granted.cm}cm) từ ${offer.senderName} (đã gửi 1 con dư ${counterFish.name}).`,
      };
    } catch (err) {
      useGame.getState().apply((st, now) => {
        grantTradedFishToBag(st, counterFish, now);
        st.gold = (st.gold || 0) + feePaid;
        if (st.fishTradeDaily && st.fishTradeDaily.count > 0) st.fishTradeDaily.count -= 1;
      });
      persistState();
      return { ok: false, message: err instanceof Error ? err.message : 'Lỗi kết nối máy chủ giao dịch' };
    }
  }

  // Local trade completion
  const list = readLocalTrades();
  const idx = list.findIndex((x) => x.id === offer.id && x.status === 'pending');
  if (idx < 0) {
    useGame.getState().apply((st, now) => {
      grantTradedFishToBag(st, counterFish, now);
      st.gold = (st.gold || 0) + feePaid;
    });
    persistState();
    return { ok: false, message: 'Giao dịch này không còn tồn tại.' };
  }
  list[idx] = { ...list[idx], status: 'accepted', counterFish, updatedAt: Date.now() };
  writeLocalTrades(list);

  useGame.getState().apply((st, now) => {
    if (isTradeProcessed(st, recvKey)) return;
    grantTradedFishToBag(st, offer.offeredFish, now);
    markTradeProcessed(st, recvKey);
  });
  persistState();
  return {
    ok: true,
    message: `🤝 Trao đổi thành công! Nhận ${offer.offeredFish.emoji} ${offer.offeredFish.name} (${offer.offeredFish.cm}cm)!`,
  };
}

/**
 * ↩️ Hủy đề nghị đã gửi (hoàn trả cá ký quỹ đúng 1 lần) hoặc Từ chối lời mời đến
 */
export async function cancelOrDeclineFishTradeOffer(
  offer: FishTradeOffer,
  action: 'cancel' | 'decline',
): Promise<{ ok: boolean; message: string }> {
  const myId = getMyUserId();
  if (offer.status !== 'pending') {
    return { ok: false, message: 'Giao dịch này đã kết thúc rồi.' };
  }
  if (action === 'cancel' && offer.senderId !== myId) {
    return { ok: false, message: 'Chỉ người gửi mới có thể hủy đề nghị này.' };
  }
  if (action === 'decline' && offer.receiverId !== myId) {
    return { ok: false, message: 'Chỉ người nhận mới có thể từ chối đề nghị này.' };
  }

  const refundKey = `trade_settle:${offer.id}`;

  if (!offer.isLocal && ONLINE && db && getActiveUser() && isUuid(offer.id)) {
    try {
      const { data, error } = await db.rpc('cancel_fish_trade', {
        p_trade_id: offer.id,
        p_action: action,
      });
      if (error || !data?.ok) {
        return { ok: false, message: error?.message || 'Không thể cập nhật trạng thái giao dịch' };
      }
      if (action === 'cancel' && data.refundedToCaller) {
        const fish = (data.offeredFish || offer.offeredFish) as CaughtFish;
        useGame.getState().apply((st, now) => {
          if (isTradeProcessed(st, refundKey)) return;
          grantTradedFishToBag(st, fish, now);
          markTradeProcessed(st, refundKey);
        });
        persistState();
        return { ok: true, message: `↩️ Đã hủy đề nghị và hoàn trả ${fish.emoji} ${fish.name} về Túi Cá!` };
      }
      return { ok: true, message: `🚫 Đã từ chối lời mời trao đổi của ${offer.senderName}.` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Lỗi kết nối máy chủ' };
    }
  }

  // Local fallback
  const list = readLocalTrades();
  const idx = list.findIndex((x) => x.id === offer.id && x.status === 'pending');
  if (idx < 0) return { ok: false, message: 'Giao dịch không còn ở trạng thái chờ.' };
  list[idx] = {
    ...list[idx],
    status: action === 'cancel' ? 'cancelled' : 'declined',
    senderSettled: action === 'cancel' ? true : list[idx].senderSettled,
    updatedAt: Date.now(),
  };
  writeLocalTrades(list);

  if (action === 'cancel') {
    useGame.getState().apply((st, now) => {
      if (isTradeProcessed(st, refundKey)) return;
      grantTradedFishToBag(st, offer.offeredFish, now);
      markTradeProcessed(st, refundKey);
    });
    persistState();
    return { ok: true, message: `↩️ Đã hủy đề nghị và hoàn trả ${offer.offeredFish.emoji} ${offer.offeredFish.name} về Túi Cá!` };
  }
  return { ok: true, message: `🚫 Đã từ chối đề nghị của ${offer.senderName}.` };
}
