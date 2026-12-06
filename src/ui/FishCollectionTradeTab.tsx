import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { FishVisual } from '../art/fishArt';
import { RodVisual } from '../art/fishingVisuals';
import {
  ALL_EVENT_REQUIRED_FISH_IDS,
  FISH_COLLECTION_EVENTS,
  MAX_PENDING_OUTGOING_TRADES,
  MIN_FISH_COPIES_TO_TRADE,
  SURPLUS_BARTER_SHELLS_BY_RARITY,
  getEventChaseFishInfo,
} from '../game/config/fishCollectionEvents';
import { ALL_FISH_SPECIES, FISH_BY_ID, ZONE_BY_ID, type FishRarity } from '../game/config/fishingZones';
import { ROD_MATERIAL_BY_ID, type RodMaterialId } from '../game/config/rodUpgrade';
import { RARITY_COLOR, ROD_BY_ID } from '../game/config/shops';
import {
  barterSpareFishForShells,
  canTradeFishSpecies,
  getCollectionEventProgress,
  getFishBagSpeciesCounts,
  getFishTradeDailyInfo,
  getFishTradeFee,
  redeemFishCollectionEvent,
} from '../game/logic/fishCollectionEvents';
import type { FishingMapId } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import {
  acceptFishTradeOffer,
  cancelOrDeclineFishTradeOffer,
  createFishTradeOffer,
  listFishTrades,
  type FishTradeOffer,
} from '../services/fishTradeApi';
import { getActiveUser, pushAllDebounced } from '../services/online';
import { useSocialStore } from '../services/socialApi';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';

export type CollectionTradeMode = 'events' | 'trade';

export interface FishCollectionTradeTabProps {
  initialMode?: CollectionTradeMode;
  initialPartnerId?: string;
  embeddedInFriends?: boolean;
  onClose?: () => void;
}

const FISH_RARITY_META: Record<FishRarity, { label: string; color: string; bg: string }> = {
  common: { label: 'Thường', color: '#cbd5e1', bg: 'rgba(148,163,184,0.16)' },
  uncommon: { label: 'Ít gặp', color: '#4ade80', bg: 'rgba(74,222,128,0.16)' },
  rare: { label: 'Hiếm', color: '#38bdf8', bg: 'rgba(56,189,248,0.18)' },
  epic: { label: 'Sử Thi', color: '#c084fc', bg: 'rgba(192,132,252,0.2)' },
  legendary: { label: 'Huyền Thoại', color: '#fbbf24', bg: 'rgba(251,191,36,0.2)' },
  mythic: { label: 'Thần Thoại', color: '#22d3ee', bg: 'rgba(34,211,238,0.22)' },
};

const RARITY_ORDER: Record<FishRarity, number> = {
  mythic: 5,
  legendary: 4,
  epic: 3,
  rare: 2,
  uncommon: 1,
  common: 0,
};

function persistAll() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

function foldSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

export function FishCollectionTradeTab({
  initialMode = 'events',
  initialPartnerId,
  embeddedInFriends = false,
  onClose,
}: FishCollectionTradeTabProps) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const friends = useSocialStore((s) => s.friends);

  const [mode, setMode] = useState<CollectionTradeMode>(initialMode);
  const [offers, setOffers] = useState<FishTradeOffer[]>([]);
  const [tradeModeLabel, setTradeModeLabel] = useState<'online' | 'local'>('local');
  const [loadingTrades, setLoadingTrades] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Trade composer states
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(initialPartnerId || '');
  const [selectedOfferFishId, setSelectedOfferFishId] = useState<string>('');
  const [selectedRequestFishId, setSelectedRequestFishId] = useState<string>('');
  const [reqFilter, setReqFilter] = useState<'event_missing' | 'event_all' | 'all'>('event_missing');
  const [reqSearch, setReqSearch] = useState('');
  const [tradeNote, setTradeNote] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialPartnerId) setSelectedPartnerId(initialPartnerId);
  }, [initialPartnerId]);

  const myUserId = getActiveUser()?.id || 'local_self';

  const refreshTrades = useCallback(async () => {
    setLoadingTrades(true);
    try {
      const res = await listFishTrades();
      setOffers(res.offers);
      setTradeModeLabel(res.mode);
      if (res.settledNotes.length > 0) {
        sfx.coin();
        for (const note of res.settledNotes) {
          toast(note, 'ok');
        }
      }
    } finally {
      setLoadingTrades(false);
    }
  }, [toast]);

  useEffect(() => {
    void refreshTrades();
    void useSocialStore.getState().refreshAll();
  }, [refreshTrades]);

  // Auto-select first friend if none chosen yet
  useEffect(() => {
    if (!selectedPartnerId && friends.length > 0) {
      setSelectedPartnerId(friends[0].userId);
    }
  }, [friends, selectedPartnerId]);

  const speciesCounts = useMemo(() => getFishBagSpeciesCounts(g), [g]);
  const dailyInfo = useMemo(() => getFishTradeDailyInfo(g, now), [g, now]);

  const eventProgressList = useMemo(
    () =>
      FISH_COLLECTION_EVENTS.map((ev) => getCollectionEventProgress(g, ev.id, now)).filter(
        (x): x is NonNullable<typeof x> => Boolean(x),
      ),
    [g, now],
  );

  const readyEventsCount = useMemo(
    () => eventProgressList.filter((e) => e.canClaim).length,
    [eventProgressList],
  );

  // Danh sách các loài đang có trong Túi Cá (sắp xếp loài đủ ≥ 2 con lên trước để dễ chọn!)
  const bagSpeciesRows = useMemo(() => {
    return Object.values(speciesCounts)
      .map((entry) => {
        const sp = FISH_BY_ID[entry.fishId];
        return {
          ...entry,
          species: sp,
          fee: getFishTradeFee(entry.fishId),
          isEventFish: ALL_EVENT_REQUIRED_FISH_IDS.includes(entry.fishId),
          chaseInfo: getEventChaseFishInfo(entry.fishId),
          canTradeNow: entry.tradableCopies >= 1,
        };
      })
      .filter((r) => Boolean(r.species))
      .sort((a, b) => {
        if (a.canTradeNow !== b.canTradeNow) return a.canTradeNow ? -1 : 1;
        if (b.total !== a.total) return b.total - a.total;
        return (RARITY_ORDER[b.species!.rarity] ?? 0) - (RARITY_ORDER[a.species!.rarity] ?? 0);
      });
  }, [speciesCounts]);

  const tradableSpeciesCount = useMemo(
    () => bagSpeciesRows.filter((r) => r.canTradeNow).length,
    [bagSpeciesRows],
  );

  // Auto-pick first eligible (>=2) species if current selection became ineligible
  useEffect(() => {
    if (selectedOfferFishId) {
      const cur = speciesCounts[selectedOfferFishId];
      if (!cur || cur.tradableCopies < 1) {
        const firstOk = bagSpeciesRows.find((r) => r.canTradeNow);
        setSelectedOfferFishId(firstOk?.fishId ?? '');
      }
    } else {
      const firstOk = bagSpeciesRows.find((r) => r.canTradeNow);
      if (firstOk) setSelectedOfferFishId(firstOk.fishId);
    }
  }, [bagSpeciesRows, selectedOfferFishId, speciesCounts]);

  // Danh sách loài cá sự kiện đang thiếu (để gợi ý xin trao đổi)
  const missingEventFishIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of eventProgressList) {
      if (p.claimed) continue;
      for (const s of p.slots) {
        if (!s.hasUnlocked) set.add(s.fishId);
      }
    }
    return set;
  }, [eventProgressList]);

  const requestCandidates = useMemo(() => {
    const q = foldSearch(reqSearch.trim());
    let list = ALL_FISH_SPECIES;
    if (reqFilter === 'event_missing') {
      list = ALL_FISH_SPECIES.filter((s) => missingEventFishIds.has(s.id));
    } else if (reqFilter === 'event_all') {
      list = ALL_FISH_SPECIES.filter((s) => ALL_EVENT_REQUIRED_FISH_IDS.includes(s.id));
    }
    if (q) {
      list = list.filter((s) => foldSearch(s.name).includes(q) || `v${s.zoneId}` === q);
    }
    return list
      .slice()
      .sort((a, b) => {
        const ac = getEventChaseFishInfo(a.id) ? 1 : 0;
        const bc = getEventChaseFishInfo(b.id) ? 1 : 0;
        if (ac !== bc) return bc - ac;
        return (RARITY_ORDER[b.rarity] ?? 0) - (RARITY_ORDER[a.rarity] ?? 0) || a.zoneId - b.zoneId;
      })
      .slice(0, 48);
  }, [reqFilter, reqSearch, missingEventFishIds]);

  // Danh sách cá dư có thể đổi Sò Biển (cũng bắt buộc ≥ 2 con cùng loại + phẩm Rare trở lên!)
  const barterEligibleRows = useMemo(
    () =>
      bagSpeciesRows.filter((r) => {
        if (!r.canTradeNow || !r.species) return false;
        return Boolean(SURPLUS_BARTER_SHELLS_BY_RARITY[r.species.rarity]);
      }),
    [bagSpeciesRows],
  );

  const incomingPending = useMemo(
    () => offers.filter((o) => o.receiverId === myUserId && o.status === 'pending'),
    [offers, myUserId],
  );
  const outgoingOffers = useMemo(
    () => offers.filter((o) => o.senderId === myUserId),
    [offers, myUserId],
  );
  const outgoingPendingCount = useMemo(
    () => outgoingOffers.filter((o) => o.status === 'pending').length,
    [outgoingOffers],
  );

  const selectedPartner = useMemo(
    () => friends.find((f) => f.userId === selectedPartnerId) ?? null,
    [friends, selectedPartnerId],
  );

  const selectedOfferCheck = useMemo(
    () => (selectedOfferFishId ? canTradeFishSpecies(g, selectedOfferFishId, now) : null),
    [g, selectedOfferFishId, now],
  );

  // ---------- HANDLERS ----------

  const handleTeleportZone = (zoneId: number) => {
    const z = ZONE_BY_ID[zoneId];
    if (!z) return;
    sfx.open();
    bus.emit('world_event_teleport', {
      map: z.mapId as FishingMapId,
      zoneId: z.id,
      label: `V${z.id} · ${z.name}`,
    });
    onClose?.();
  };

  const handleSeekTradeForFish = (fishId: string) => {
    sfx.click();
    setSelectedRequestFishId(fishId);
    setReqFilter('event_all');
    setMode('trade');
  };

  const handleRedeemEvent = (eventId: string) => {
    const ok = act((st, ts) => redeemFishCollectionEvent(st, eventId, ts));
    if (ok) {
      sfx.rarityCatch('legendary', true);
      persistAll();
    }
  };

  const handleCreateOffer = async () => {
    if (!selectedPartner) {
      toast('Hãy kết bạn và chọn 1 người bạn trước khi gửi lời mời trao đổi!', 'err');
      return;
    }
    if (!selectedOfferFishId) {
      toast(`Bạn chưa có loài cá nào đủ tối thiểu ${MIN_FISH_COPIES_TO_TRADE} con cùng loại để đưa đi!`, 'err');
      return;
    }
    if (!selectedRequestFishId) {
      toast('Hãy chọn loài cá bạn muốn nhận từ người bạn này!', 'err');
      return;
    }
    setBusyKey('create');
    try {
      const res = await createFishTradeOffer({
        receiverId: selectedPartner.userId,
        receiverName: selectedPartner.name,
        offeredFishId: selectedOfferFishId,
        requestedFishId: selectedRequestFishId,
        note: tradeNote.trim(),
      });
      if (res.ok) {
        sfx.coin();
        toast(res.message, 'ok');
        setTradeNote('');
        await refreshTrades();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleAcceptOffer = async (offer: FishTradeOffer) => {
    setBusyKey(`acc:${offer.id}`);
    try {
      const res = await acceptFishTradeOffer(offer);
      if (res.ok) {
        sfx.levelUp();
        toast(res.message, 'ok');
        await refreshTrades();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelOrDecline = async (offer: FishTradeOffer, action: 'cancel' | 'decline') => {
    setBusyKey(`${action}:${offer.id}`);
    try {
      const res = await cancelOrDeclineFishTradeOffer(offer, action);
      if (res.ok) {
        sfx.click();
        toast(res.message, 'ok');
        await refreshTrades();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleBarterSpare = (fishId: string) => {
    const ok = act((st, ts) => barterSpareFishForShells(st, fishId, ts));
    if (ok) {
      sfx.coin();
      persistAll();
    }
  };

  const offerSp = selectedOfferFishId ? FISH_BY_ID[selectedOfferFishId] : null;
  const reqSp = selectedRequestFishId ? FISH_BY_ID[selectedRequestFishId] : null;
  const offerCount = selectedOfferFishId ? speciesCounts[selectedOfferFishId]?.total ?? 0 : 0;

  return (
    <div className={`fct-root ${embeddedInFriends ? 'is-embedded' : ''}`}>
      <style>{FCT_CSS}</style>

      {/* ==================== TOP HEADER & 2-MODE SWITCHER ==================== */}
      <div className="fct-head">
        <div className="fct-head-copy">
          <div className="fct-eyebrow">
            <span className="fct-dot" />
            <span>ĐẠI HỘI THU THẬP BỘ CÁ · GIAO THƯƠNG CHỐNG BUG</span>
          </div>
          <h4>
            {mode === 'events'
              ? '🏆 Sự Kiện Thu Thập Bộ Cá Đổi Cần & Vật Phẩm'
              : '🤝 Trao Đổi Cá Cần Thủ — Luật Thép ≥ 2 Con Cùng Loại'}
          </h4>
          <p>
            {mode === 'events'
              ? 'Sở hữu đủ loài cá chưa khóa trong Túi Cá để đổi Cần Câu quý & Vật phẩm sửa độ bền. Các loài 🔥 CÁ CHỐT vốn là cá Huyền Thoại nay bị ghìm tỉ lệ khó gấp ×2.6 – ×4.5!'
              : 'Chỉ loài cá có từ 2 con trở lên trong Túi Cá mới được đem trao đổi (luôn giữ lại ít nhất 1 con gốc). Tối đa 5 lượt/ngày, ký quỹ nguyên tử chống nhân bản.'}
          </p>
        </div>

        <div className="fct-mode-pills" role="tablist" aria-label="Chế độ Đổi Bộ Cá & Trao Đổi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'events'}
            className={`fct-mode-btn ${mode === 'events' ? 'is-on' : ''}`}
            onClick={() => {
              sfx.click();
              setMode('events');
            }}
          >
            <span>🏆 Sự Kiện Bộ Cá</span>
            {readyEventsCount > 0 ? (
              <em className="fct-badge is-alert">{readyEventsCount}</em>
            ) : (
              <em className="fct-badge">{eventProgressList.length}</em>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'trade'}
            className={`fct-mode-btn is-trade ${mode === 'trade' ? 'is-on' : ''}`}
            onClick={() => {
              sfx.click();
              setMode('trade');
            }}
          >
            <span>🤝 Trao Đổi Cá</span>
            {incomingPending.length > 0 ? (
              <em className="fct-badge is-alert">{incomingPending.length}</em>
            ) : (
              <em className="fct-badge is-teal">{dailyInfo.remaining}/{dailyInfo.limit}</em>
            )}
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODE 1: 🏆 SỰ KIỆN THU THẬP BỘ CÁ (6 / 10 / 10 / 5 LOÀI)              */}
      {/* ===================================================================== */}
      {mode === 'events' && (
        <div className="fct-events-list">
          {eventProgressList.map((prog) => {
            const ev = prog.event;
            const rewardRod = ev.rewards.rodId ? ROD_BY_ID[ev.rewards.rodId] : null;
            const ownsRewardRod = Boolean(ev.rewards.rodId && g.fishingGear.rods.includes(ev.rewards.rodId));
            const rodColor = rewardRod ? RARITY_COLOR[rewardRod.rarity] : ev.accent;

            return (
              <article
                key={ev.id}
                className={`fct-ev-card is-${ev.tier} ${prog.canClaim ? 'is-ready' : ''} ${prog.claimed ? 'is-claimed' : ''}`}
                style={{ '--ev-ac': ev.accent } as CSSProperties}
              >
                {/* Header sự kiện */}
                <div className="fct-ev-top">
                  <div className="fct-ev-title-wrap">
                    <span className="fct-ev-ico" aria-hidden="true">{ev.emoji}</span>
                    <div>
                      <div className="fct-ev-badges">
                        <span className="fct-tier-pill">{ev.badge}</span>
                        <span className="fct-repeat-pill">
                          {ev.repeatable === 'weekly' ? '🔄 Đặt lại mỗi tuần' : '🏅 1 lần / tài khoản'}
                        </span>
                        {ev.chaseFishIds.length > 0 && (
                          <span className="fct-chase-pill">
                            🔥 {ev.chaseFishIds.length} Cá Chốt Tỉ Lệ Rất Khó
                          </span>
                        )}
                      </div>
                      <h5>{ev.title}</h5>
                      <p className="fct-ev-sub">{ev.subtitle}</p>
                    </div>
                  </div>

                  <div className="fct-ev-progress-box">
                    <div className="fct-ev-prog-row">
                      <span>Tiến độ bộ cá</span>
                      <b>
                        {prog.haveCount}/{prog.needCount} loài
                      </b>
                    </div>
                    <div className="fct-prog-track">
                      <div className="fct-prog-fill" style={{ width: `${prog.pct}%` }} />
                    </div>
                    <button
                      type="button"
                      className={`fct-redeem-btn ${prog.canClaim ? 'is-ready' : ''}`}
                      disabled={!prog.canClaim}
                      onClick={() => handleRedeemEvent(ev.id)}
                    >
                      {prog.claimed
                        ? '✅ Đã Đổi Thưởng'
                        : prog.canClaim
                          ? `🎁 Nộp ${prog.needCount} Loài · Đổi Ngay!`
                          : `Thiếu ${prog.needCount - prog.haveCount} loài`}
                    </button>
                  </div>
                </div>

                {/* Dải Phần Thưởng: Cần Câu + Vật Phẩm Sửa Độ Bền + Sò / KC / Vàng */}
                <div className="fct-reward-strip">
                  <span className="fct-rew-label">🎁 PHẦN THƯỞNG</span>

                  {rewardRod && (
                    <div
                      className="fct-rew-rod"
                      style={{ '--rc': rodColor } as CSSProperties}
                      title={
                        ownsRewardRod
                          ? `Bạn đã sở hữu ${rewardRod.name} — khi đổi sẽ quy đổi thành 🐚 +${ev.rewards.dupRodShells ?? 0} Sò Biển`
                          : rewardRod.desc
                      }
                    >
                      <RodVisual rodId={rewardRod.id} rarity={rewardRod.rarity} width={86} height={46} animated={false} />
                      <div className="fct-rew-rod-meta">
                        <span className="fct-rod-rar" style={{ color: rodColor }}>
                          [{rewardRod.rarity}] {ownsRewardRod ? '· Đã có → Sò' : 'CẦN THƯỞNG'}
                        </span>
                        <b>{rewardRod.name}</b>
                        {ownsRewardRod && ev.rewards.dupRodShells ? (
                          <small>Quy đổi: 🐚 +{ev.rewards.dupRodShells} Sò Biển</small>
                        ) : (
                          <small>Hiếm ×{rewardRod.rare} · Cỡ +{Math.round(rewardRod.size * 100)}%</small>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="fct-rew-chips">
                    {ev.rewards.materials &&
                      Object.entries(ev.rewards.materials).map(([matId, qty]) => {
                        const def = ROD_MATERIAL_BY_ID[matId as RodMaterialId];
                        if (!def || !qty) return null;
                        return (
                          <span key={matId} className="fct-rew-chip is-mat" title={def.desc}>
                            {def.emoji} {def.name} <b>×{qty}</b>
                          </span>
                        );
                      })}
                    {ev.rewards.shells ? (
                      <span className="fct-rew-chip is-shell">🐚 +{fmt(ev.rewards.shells)} Sò</span>
                    ) : null}
                    {ev.rewards.gems ? (
                      <span className="fct-rew-chip is-gem">💎 +{fmt(ev.rewards.gems)}</span>
                    ) : null}
                    {ev.rewards.gold ? (
                      <span className="fct-rew-chip is-gold">🪙 +{fmt(ev.rewards.gold)}</span>
                    ) : null}
                  </div>
                </div>

                {/* Lưới Cá Yêu Cầu (5 cột trên desktop → bộ 10 loài xếp gọn 2 hàng × 5 ô!) */}
                <div className={`fct-fish-grid ${prog.needCount <= 6 ? 'is-compact' : ''}`}>
                  {prog.slots.map((slot) => {
                    const sp = FISH_BY_ID[slot.fishId];
                    if (!sp) return null;
                    const rar = FISH_RARITY_META[sp.rarity];
                    const chase = getEventChaseFishInfo(slot.fishId);
                    const zone = ZONE_BY_ID[sp.zoneId];

                    return (
                      <div
                        key={slot.fishId}
                        className={`fct-fish-slot ${slot.hasUnlocked ? 'is-have' : slot.hasLockedOnly ? 'is-locked' : 'is-miss'} ${slot.isChase ? 'is-chase' : ''}`}
                      >
                        <div className="fct-fs-top">
                          <span className="fct-fs-zone" title={zone ? `V${zone.id} · ${zone.name}` : ''}>
                            V{sp.zoneId}
                          </span>
                          {chase ? (
                            <span className="fct-fs-chase" title={`Tỉ lệ câu bị ghìm còn ${Math.round(chase.mult * 100)}% (${chase.hardFactorText})`}>
                              🔥 {chase.hardFactorText}
                            </span>
                          ) : (
                            <span className="fct-fs-rar" style={{ color: rar.color }}>
                              {rar.label}
                            </span>
                          )}
                        </div>

                        <div className="fct-fs-art">
                          <FishVisual
                            fish={sp}
                            width={62}
                            height={38}
                            uncaught={!slot.hasUnlocked && !slot.hasLockedOnly}
                          />
                        </div>

                        <b className="fct-fs-name" title={sp.name}>
                          {sp.name}
                        </b>

                        {slot.hasUnlocked ? (
                          <div className="fct-fs-status is-ok">
                            ✓ Có ×{slot.totalOwned}
                            {slot.totalOwned >= MIN_FISH_COPIES_TO_TRADE && (
                              <em className="fct-fs-spare"> (Dư {slot.totalOwned - 1})</em>
                            )}
                          </div>
                        ) : slot.hasLockedOnly ? (
                          <div className="fct-fs-status is-lock" title="Vào Kho Cá (B) để mở khóa trước khi nộp">
                            🔒 Đang khóa (×{slot.totalOwned})
                          </div>
                        ) : (
                          <div className="fct-fs-actions">
                            <button
                              type="button"
                              className="fct-fs-btn"
                              onClick={() => handleTeleportZone(sp.zoneId)}
                              title={`Đi tới V${sp.zoneId} · ${zone?.name ?? ''} để săn ${sp.name}`}
                            >
                              ⛵ V{sp.zoneId}
                            </button>
                            <button
                              type="button"
                              className="fct-fs-btn is-trade"
                              onClick={() => handleSeekTradeForFish(sp.id)}
                              title={`Tìm bạn bè có dư ≥ 2 con ${sp.name} để trao đổi`}
                            >
                              🤝 Đổi
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: 🤝 TRAO ĐỔI CÁ CẦN THỦ (LUẬT ≥ 2 CON CÙNG LOẠI + CHỐNG BUG)   */}
      {/* ===================================================================== */}
      {mode === 'trade' && (
        <div className="fct-trade-wrap">
          {/* Biểu ngữ Luật Thép Chống Bug / Chống Cày Chéo */}
          <div className="fct-guard-banner">
            <div className="fct-guard-title">
              <span>🛡️</span>
              <b>LUẬT BẢO VỆ GIAO DỊCH CÁ (CHỐNG BUG &amp; CHỐNG BƠM ĐỒ)</b>
              <em className={`fct-sync-pill ${tradeModeLabel === 'online' ? 'is-online' : ''}`}>
                {tradeModeLabel === 'online' ? '🌐 Đồng bộ Server' : '💾 Chế độ Cục bộ'}
              </em>
            </div>
            <div className="fct-guard-rules">
              <div className="fct-rule-chip is-strict">
                <b>🔒 Bắt buộc ≥ {MIN_FISH_COPIES_TO_TRADE} con cùng loại</b>
                <span>Có 1 con bị khóa trao đổi — luôn giữ lại ít nhất 1 con gốc trong túi</span>
              </div>
              <div className="fct-rule-chip">
                <b>📅 Hạn mức: còn {dailyInfo.remaining}/{dailyInfo.limit} lượt hôm nay</b>
                <span>Tối đa {MAX_PENDING_OUTGOING_TRADES} lời mời đang chờ ({outgoingPendingCount}/{MAX_PENDING_OUTGOING_TRADES})</span>
              </div>
              <div className="fct-rule-chip">
                <b>🏦 Ký quỹ nguyên tử + Phí niêm phong</b>
                <span>Trừ cá ngay khi gửi, hoàn đúng 1 lần khi hủy — chống nhân bản tuyệt đối</span>
              </div>
            </div>
          </div>

          <div className="fct-trade-grid">
            {/* ==================== CỘT TRÁI: TẠO LỜI MỜI TRAO ĐỔI ==================== */}
            <section className="fct-panel">
              <div className="fct-panel-hd">
                <h5>📤 Gửi Lời Mời Trao Đổi Cá</h5>
                <span className="fct-hd-meta">
                  Loài đủ ≥ 2 con: <b>{tradableSpeciesCount}</b>/{bagSpeciesRows.length}
                </span>
              </div>

              {/* Bước 1: Chọn Bạn Bè */}
              <div className="fct-step">
                <label className="fct-step-lbl">1. Chọn Cần Thủ Bạn Bè</label>
                {friends.length === 0 ? (
                  <div className="fct-empty-mini">
                    <span>Bạn chưa có bạn bè nào để gửi trao đổi.</span>
                    {!embeddedInFriends && (
                      <button
                        type="button"
                        className="fct-mini-cta"
                        onClick={() => {
                          sfx.click();
                          bus.emit('friends_tab', { tab: 'discover' });
                        }}
                      >
                        ✨ Mở Hội Bạn Bè
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="fct-friend-chips">
                    {friends.slice(0, 12).map((f) => (
                      <button
                        key={f.userId}
                        type="button"
                        className={`fct-friend-chip ${selectedPartnerId === f.userId ? 'is-on' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setSelectedPartnerId(f.userId);
                        }}
                      >
                        <b>{f.name}</b>
                        <small>Lv.{f.level}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Bước 2: Chọn 1 loài cá DƯ (≥ 2 con) trong Túi Cá */}
              <div className="fct-step">
                <label className="fct-step-lbl">
                  2. Chọn Cá Dư Đưa Đi{' '}
                  <small>(chỉ chọn được loài có ≥ {MIN_FISH_COPIES_TO_TRADE} con chưa khóa)</small>
                </label>

                {bagSpeciesRows.length === 0 ? (
                  <div className="fct-empty-mini">
                    Túi Cá đang trống — hãy ra bờ hồ câu cá trước khi trao đổi!
                  </div>
                ) : (
                  <div className="fct-bag-picker">
                    {bagSpeciesRows.map((row) => {
                      const sp = row.species!;
                      const isSel = selectedOfferFishId === row.fishId;
                      const rar = FISH_RARITY_META[sp.rarity];
                      const blockedByOne = row.total < MIN_FISH_COPIES_TO_TRADE;
                      const blockedByLock = !blockedByOne && row.tradableCopies < 1;

                      return (
                        <button
                          key={row.fishId}
                          type="button"
                          disabled={!row.canTradeNow}
                          className={`fct-pick-card ${isSel ? 'is-sel' : ''} ${!row.canTradeNow ? 'is-blocked' : ''}`}
                          onClick={() => {
                            if (!row.canTradeNow) return;
                            sfx.click();
                            setSelectedOfferFishId(row.fishId);
                          }}
                          title={
                            blockedByOne
                              ? `Bị khóa trao đổi: bạn chỉ có ${row.total}/2 con ${sp.name}. Phải có ít nhất 2 con cùng loại mới được đổi!`
                              : blockedByLock
                                ? `Tất cả ${row.total} con đang bị khóa bảo vệ — mở khóa ít nhất 1 con trong Túi Cá (B)`
                                : `Đưa đi 1 con nhỏ nhất · Giữ lại ${row.total - 1} con trong túi · Phí 🪙 ${fmt(row.fee)}`
                          }
                        >
                          <div className="fct-pc-vis">
                            <FishVisual fish={sp} width={44} height={28} />
                          </div>
                          <div className="fct-pc-info">
                            <b>{sp.name}</b>
                            <div className="fct-pc-tags">
                              <span style={{ color: rar.color }}>{rar.label}</span>
                              <span>·</span>
                              <span>Túi: ×{row.total}</span>
                            </div>
                          </div>
                          {row.canTradeNow ? (
                            <span className="fct-pc-state is-ok">
                              Dư {row.tradableCopies}
                              <small>🪙 {fmt(row.fee)}</small>
                            </span>
                          ) : (
                            <span className="fct-pc-state is-lock">
                              {blockedByOne ? '🔒 1/2 con' : '🔒 Đang khóa'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bước 3: Chọn Loài Cá Muốn Nhận */}
              <div className="fct-step">
                <div className="fct-step-hd-row">
                  <label className="fct-step-lbl">3. Chọn Loài Cá Muốn Nhận</label>
                  <div className="fct-mini-tabs">
                    <button
                      type="button"
                      className={reqFilter === 'event_missing' ? 'is-on' : ''}
                      onClick={() => setReqFilter('event_missing')}
                    >
                      🎯 Sự kiện đang thiếu
                    </button>
                    <button
                      type="button"
                      className={reqFilter === 'event_all' ? 'is-on' : ''}
                      onClick={() => setReqFilter('event_all')}
                    >
                      🏆 Tất cả bộ cá
                    </button>
                    <button
                      type="button"
                      className={reqFilter === 'all' ? 'is-on' : ''}
                      onClick={() => setReqFilter('all')}
                    >
                      📚 Toàn hải đồ
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  className="fct-search"
                  placeholder="Tìm tên loài cá hoặc vùng (VD: V6, cá voi, ốc anh vũ)..."
                  value={reqSearch}
                  onChange={(e) => setReqSearch(e.target.value)}
                />

                <div className="fct-req-grid">
                  {requestCandidates.map((sp) => {
                    const isSel = selectedRequestFishId === sp.id;
                    const chase = getEventChaseFishInfo(sp.id);
                    const sameAsOffer = sp.id === selectedOfferFishId;
                    const haveCnt = speciesCounts[sp.id]?.total ?? 0;

                    return (
                      <button
                        key={sp.id}
                        type="button"
                        disabled={sameAsOffer}
                        className={`fct-req-tile ${isSel ? 'is-sel' : ''} ${chase ? 'is-chase' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setSelectedRequestFishId(sp.id);
                        }}
                      >
                        <FishVisual fish={sp} width={40} height={25} />
                        <span className="fct-rt-name">{sp.name}</span>
                        <span className="fct-rt-meta">
                          V{sp.zoneId}
                          {chase ? ' · 🔥 Khó' : haveCnt === 0 ? ' · Thiếu' : ` · Có ×${haveCnt}`}
                        </span>
                      </button>
                    );
                  })}
                  {requestCandidates.length === 0 && (
                    <div className="fct-empty-mini">Không tìm thấy loài cá phù hợp với bộ lọc.</div>
                  )}
                </div>
              </div>

              {/* Ghi chú & Tóm tắt gửi lời mời */}
              <div className="fct-submit-box">
                <input
                  type="text"
                  className="fct-note-input"
                  maxLength={80}
                  placeholder="Lời nhắn gửi bạn (tùy chọn, VD: Đổi giúp mình mảnh cuối bộ 10 loài nha!)"
                  value={tradeNote}
                  onChange={(e) => setTradeNote(e.target.value)}
                />

                <div className="fct-summary-line">
                  <div>
                    <span>Đưa đi (1 con dư): </span>
                    <b>{offerSp ? `${offerSp.emoji} ${offerSp.name} (còn ${Math.max(1, offerCount - 1)})` : 'Chưa chọn'}</b>
                  </div>
                  <span>⇄</span>
                  <div>
                    <span>Xin nhận: </span>
                    <b>{reqSp ? `${reqSp.emoji} ${reqSp.name}` : 'Chưa chọn'}</b>
                  </div>
                </div>

                {selectedOfferCheck && !selectedOfferCheck.ok && (
                  <div className="fct-warn-line">⚠️ {selectedOfferCheck.reason}</div>
                )}

                <button
                  type="button"
                  className="fct-send-btn"
                  disabled={
                    busyKey === 'create' ||
                    !selectedPartner ||
                    !selectedOfferFishId ||
                    !selectedRequestFishId ||
                    selectedOfferFishId === selectedRequestFishId ||
                    !selectedOfferCheck?.ok ||
                    outgoingPendingCount >= MAX_PENDING_OUTGOING_TRADES
                  }
                  onClick={() => void handleCreateOffer()}
                >
                  {busyKey === 'create'
                    ? '⏳ Đang ký quỹ...'
                    : `📤 Ký Quỹ & Gửi Lời Mời${selectedOfferCheck?.fee ? ` (Phí 🪙 ${fmt(selectedOfferCheck.fee)})` : ''}`}
                </button>
              </div>
            </section>

            {/* ==================== CỘT PHẢI: HỘP THƯ GIAO DỊCH & ĐỔI CÁ DƯ ==================== */}
            <div className="fct-right-col">
              {/* 1. Lời mời đến */}
              <section className="fct-panel">
                <div className="fct-panel-hd">
                  <h5>📩 Lời Mời Trao Đổi Đến ({incomingPending.length})</h5>
                  <button
                    type="button"
                    className="fct-refresh-btn"
                    disabled={loadingTrades}
                    onClick={() => void refreshTrades()}
                  >
                    {loadingTrades ? '⏳' : '↻ Làm mới'}
                  </button>
                </div>

                {incomingPending.length === 0 ? (
                  <div className="fct-empty-mini">
                    Chưa có lời mời trao đổi nào gửi tới bạn. Khi bạn bè gửi đề nghị, bạn cũng cần có ≥ {MIN_FISH_COPIES_TO_TRADE} con của loài họ xin để đồng ý!
                  </div>
                ) : (
                  <div className="fct-offer-list">
                    {incomingPending.map((o) => {
                      const reqSpecies = FISH_BY_ID[o.requestedFishId];
                      const myCheck = canTradeFishSpecies(g, o.requestedFishId, now);
                      return (
                        <div key={o.id} className="fct-offer-card is-in">
                          <div className="fct-oc-hd">
                            <b>Từ: {o.senderName}</b>
                            <span className="fct-oc-st is-pending">Đang chờ</span>
                          </div>
                          <div className="fct-oc-pair">
                            <div className="fct-oc-side">
                              <small>Bạn nhận</small>
                              <FishVisual fish={o.offeredFish} width={44} height={28} />
                              <b>{o.offeredFish.name}</b>
                              <em>{o.offeredFish.cm}cm</em>
                            </div>
                            <span className="fct-oc-arrow">⇄</span>
                            <div className="fct-oc-side">
                              <small>Bạn đưa (1 con dư)</small>
                              {reqSpecies && <FishVisual fish={reqSpecies} width={44} height={28} />}
                              <b>{reqSpecies?.name ?? o.requestedFishId}</b>
                              <em className={myCheck.ok ? 'is-ok' : 'is-no'}>
                                {myCheck.ok ? `Có ×${myCheck.total} (Đủ ≥2)` : `Có ×${myCheck.total} (Cần ≥2)`}
                              </em>
                            </div>
                          </div>
                          {o.note && <p className="fct-oc-note">“{o.note}”</p>}
                          {!myCheck.ok && <div className="fct-warn-mini">🔒 {myCheck.reason}</div>}
                          <div className="fct-oc-btns">
                            <button
                              type="button"
                              className="fct-act-btn is-accept"
                              disabled={!myCheck.ok || busyKey === `acc:${o.id}`}
                              onClick={() => void handleAcceptOffer(o)}
                            >
                              ✅ Chấp Nhận Đổi
                            </button>
                            <button
                              type="button"
                              className="fct-act-btn is-decline"
                              disabled={busyKey === `decline:${o.id}`}
                              onClick={() => void handleCancelOrDecline(o, 'decline')}
                            >
                              ✕ Từ Chối
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 2. Đề nghị đã gửi */}
              <section className="fct-panel">
                <div className="fct-panel-hd">
                  <h5>📋 Đề Nghị Bạn Đã Gửi ({outgoingOffers.length})</h5>
                  <span className="fct-hd-meta">
                    Đang chờ: <b>{outgoingPendingCount}/{MAX_PENDING_OUTGOING_TRADES}</b>
                  </span>
                </div>

                {outgoingOffers.length === 0 ? (
                  <div className="fct-empty-mini">
                    Chưa gửi đề nghị nào. Hãy chọn 1 loài cá dư (≥ 2 con) ở cột trái để đề nghị trao đổi với bạn bè!
                  </div>
                ) : (
                  <div className="fct-offer-list">
                    {outgoingOffers.slice(0, 8).map((o) => {
                      const reqSpecies = FISH_BY_ID[o.requestedFishId];
                      const statusMap: Record<FishTradeOffer['status'], { txt: string; cls: string }> = {
                        pending: { txt: '⏳ Đang chờ', cls: 'is-pending' },
                        accepted: { txt: '✅ Hoàn tất', cls: 'is-done' },
                        declined: { txt: '🚫 Bị từ chối', cls: 'is-fail' },
                        cancelled: { txt: '↩️ Đã hủy', cls: 'is-fail' },
                      };
                      const st = statusMap[o.status];
                      return (
                        <div key={o.id} className="fct-offer-card">
                          <div className="fct-oc-hd">
                            <b>Tới: {o.receiverName}</b>
                            <span className={`fct-oc-st ${st.cls}`}>{st.txt}</span>
                          </div>
                          <div className="fct-oc-compact">
                            <span>
                              Gửi: <b>{o.offeredFish.emoji} {o.offeredFish.name}</b> ({o.offeredFish.cm}cm)
                            </span>
                            <span>→</span>
                            <span>
                              Xin: <b>{reqSpecies?.emoji ?? '🐟'} {reqSpecies?.name ?? o.requestedFishId}</b>
                            </span>
                          </div>
                          {o.status === 'pending' && (
                            <div className="fct-oc-btns">
                              <button
                                type="button"
                                className="fct-act-btn is-decline"
                                disabled={busyKey === `cancel:${o.id}`}
                                onClick={() => void handleCancelOrDecline(o, 'cancel')}
                              >
                                ↩️ Hủy &amp; Hoàn Cá Ký Quỹ
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 3. Trạm Đổi Cá Dư lấy Sò (Solo · vẫn áp luật ≥ 2 con cùng loại!) */}
              <section className="fct-panel is-barter">
                <div className="fct-panel-hd">
                  <h5>🐚 Trạm Đổi Cá Dư Lấy Sò (Solo · ≥ 2 Con)</h5>
                  <span className="fct-hd-meta">Hiếm +1 · Sử Thi +3 · Huyền Thoại +8 🐚</span>
                </div>
                {barterEligibleRows.length === 0 ? (
                  <div className="fct-empty-mini">
                    Chưa có loài cá Hiếm / Sử Thi / Huyền Thoại nào đạt ≥ {MIN_FISH_COPIES_TO_TRADE} con trong túi để đổi Sò.
                  </div>
                ) : (
                  <div className="fct-barter-list">
                    {barterEligibleRows.slice(0, 6).map((row) => {
                      const sp = row.species!;
                      const shells = SURPLUS_BARTER_SHELLS_BY_RARITY[sp.rarity] ?? 1;
                      return (
                        <div key={row.fishId} className="fct-barter-row">
                          <FishVisual fish={sp} width={38} height={24} />
                          <div className="fct-br-info">
                            <b>{sp.name}</b>
                            <small>
                              Đang có ×{row.total} · Đổi 1 con dư (còn ×{row.total - 1})
                            </small>
                          </div>
                          <button
                            type="button"
                            className="fct-barter-btn"
                            disabled={dailyInfo.remaining <= 0}
                            onClick={() => handleBarterSpare(row.fishId)}
                          >
                            Đổi 🐚 +{shells}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const FCT_CSS = `
.fct-root {
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: #e2e8f0;
  font-family: inherit;
}

.fct-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(14, 42, 68, 0.92), rgba(20, 32, 62, 0.88));
  border: 1px solid rgba(56, 189, 248, 0.28);
  box-shadow: 0 10px 28px rgba(2, 6, 23, 0.34);
}
.fct-head-copy { flex: 1 1 320px; min-width: 0; }
.fct-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #7dd3fc;
  margin-bottom: 4px;
}
.fct-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
}
.fct-head h4 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 900;
  color: #f8fafc;
  line-height: 1.25;
}
.fct-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.45;
}

.fct-mode-pills {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
  max-width: 100%;
  box-sizing: border-box;
  background: rgba(2, 6, 23, 0.48);
  padding: 5px;
  border-radius: 13px;
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.fct-mode-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}
.fct-mode-btn:hover { background: rgba(255,255,255,0.06); color: #fff; }
.fct-mode-btn.is-on {
  background: linear-gradient(135deg, #0284c7, #2563eb);
  color: #fff;
  border-color: rgba(125, 211, 252, 0.55);
  box-shadow: 0 4px 14px rgba(2, 132, 199, 0.4);
}
.fct-mode-btn.is-trade.is-on {
  background: linear-gradient(135deg, #059669, #0d9488);
  border-color: rgba(110, 231, 183, 0.55);
  box-shadow: 0 4px 14px rgba(5, 150, 105, 0.38);
}
.fct-badge {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  color: #f8fafc;
}
.fct-badge.is-alert { background: #ef4444; color: #fff; box-shadow: 0 0 10px rgba(239,68,68,0.55); }
.fct-badge.is-teal { background: rgba(45, 212, 191, 0.24); color: #99f6e4; }

/* ==================== EVENT CARDS ==================== */
.fct-events-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.fct-ev-card {
  border-radius: 16px;
  padding: 14px 15px;
  background: linear-gradient(160deg, rgba(15, 23, 42, 0.94), rgba(18, 30, 52, 0.9));
  border: 1px solid color-mix(in srgb, var(--ev-ac, #38bdf8) 36%, rgba(148,163,184,0.22));
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.35);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fct-ev-card.is-ready {
  border-color: #fbbf24;
  box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.45), 0 12px 30px rgba(245, 158, 11, 0.2);
}
.fct-ev-card.is-claimed {
  opacity: 0.78;
}

.fct-ev-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.fct-ev-title-wrap {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  flex: 1 1 320px;
  min-width: 0;
}
.fct-ev-ico {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 22px;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--ev-ac, #38bdf8) 20%, rgba(15,23,42,0.8));
  border: 1px solid color-mix(in srgb, var(--ev-ac, #38bdf8) 45%, transparent);
}
.fct-ev-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 4px;
}
.fct-tier-pill {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.05em;
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--ev-ac, #38bdf8) 22%, rgba(2,6,23,0.65));
  color: #f8fafc;
  border: 1px solid color-mix(in srgb, var(--ev-ac, #38bdf8) 50%, transparent);
}
.fct-repeat-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
}
.fct-chase-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
  border: 1px solid rgba(248, 113, 113, 0.4);
}
.fct-ev-title-wrap h5 {
  margin: 0;
  font-size: 15px;
  font-weight: 900;
  color: #f8fafc;
}
.fct-ev-sub {
  margin: 3px 0 0;
  font-size: 11.8px;
  color: #94a3b8;
  line-height: 1.4;
}

.fct-ev-progress-box {
  width: 224px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.44);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.fct-ev-prog-row {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #cbd5e1;
}
.fct-ev-prog-row b { color: #fef08a; font-weight: 900; }
.fct-prog-track {
  height: 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.2);
  overflow: hidden;
}
.fct-prog-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--ev-ac, #38bdf8), #fbbf24);
  transition: width 0.25s ease;
}
.fct-redeem-btn {
  margin-top: 2px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(30, 41, 59, 0.85);
  color: #94a3b8;
  font-size: 12px;
  font-weight: 800;
  cursor: not-allowed;
}
.fct-redeem-btn.is-ready {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fff;
  border-color: #fde68a;
  cursor: pointer;
  box-shadow: 0 5px 16px rgba(245, 158, 11, 0.4);
}
.fct-redeem-btn.is-ready:hover { filter: brightness(1.08); transform: translateY(-1px); }

/* Reward strip */
.fct-reward-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.42);
  border: 1px solid rgba(251, 191, 36, 0.2);
}
.fct-rew-label {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fcd34d;
  padding: 3px 8px;
  border-radius: 7px;
  background: rgba(245, 158, 11, 0.16);
}
.fct-rew-rod {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 4px 6px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--rc, #fbbf24) 12%, rgba(15,23,42,0.88));
  border: 1px solid color-mix(in srgb, var(--rc, #fbbf24) 44%, transparent);
}
.fct-rew-rod-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.fct-rod-rar { font-size: 9.5px; font-weight: 900; letter-spacing: 0.05em; }
.fct-rew-rod-meta b { font-size: 12px; color: #f8fafc; }
.fct-rew-rod-meta small { font-size: 10.5px; color: #cbd5e1; }

.fct-rew-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.fct-rew-chip {
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 9px;
  border-radius: 8px;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
}
.fct-rew-chip.is-mat { border-color: rgba(56, 189, 248, 0.35); color: #bae6fd; }
.fct-rew-chip.is-shell { border-color: rgba(244, 114, 182, 0.35); color: #fbcfe8; }
.fct-rew-chip.is-gem { border-color: rgba(96, 165, 250, 0.4); color: #bfdbfe; }
.fct-rew-chip.is-gold { border-color: rgba(250, 204, 21, 0.4); color: #fef08a; }

/* Required Fish Grid */
.fct-fish-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
.fct-fish-grid.is-compact {
  grid-template-columns: repeat(6, minmax(0, 1fr));
}
.fct-fish-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 6px 8px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.18);
  text-align: center;
  position: relative;
}
.fct-fish-slot.is-have {
  background: linear-gradient(180deg, rgba(6, 78, 59, 0.42), rgba(15, 23, 42, 0.88));
  border-color: rgba(52, 211, 153, 0.5);
}
.fct-fish-slot.is-locked {
  border-color: rgba(251, 191, 36, 0.45);
}
.fct-fish-slot.is-chase {
  border-color: rgba(248, 113, 113, 0.55);
  box-shadow: inset 0 0 18px rgba(239, 68, 68, 0.12);
}
.fct-fish-slot.is-chase.is-have {
  border-color: #34d399;
}

.fct-fs-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 9.5px;
  font-weight: 800;
}
.fct-fs-zone {
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(56, 189, 248, 0.18);
  color: #7dd3fc;
}
.fct-fs-rar { font-size: 9.5px; }
.fct-fs-chase {
  padding: 1px 5px;
  border-radius: 5px;
  background: linear-gradient(135deg, rgba(220, 38, 38, 0.85), rgba(234, 88, 12, 0.85));
  color: #fff;
  font-size: 9px;
  font-weight: 900;
}
.fct-fs-art {
  height: 40px;
  display: grid;
  place-items: center;
}
.fct-fs-name {
  font-size: 11px;
  font-weight: 800;
  color: #f1f5f9;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 27px;
}
.fct-fs-status {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 6px;
  width: 100%;
}
.fct-fs-status.is-ok { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
.fct-fs-status.is-lock { background: rgba(245, 158, 11, 0.2); color: #fde68a; }
.fct-fs-spare { font-style: normal; color: #a7f3d0; font-weight: 700; }

.fct-fs-actions {
  display: flex;
  gap: 4px;
  width: 100%;
}
.fct-fs-btn {
  flex: 1;
  padding: 3px 4px;
  border-radius: 6px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(14, 116, 144, 0.28);
  color: #bae6fd;
  font-size: 10px;
  font-weight: 800;
  cursor: pointer;
}
.fct-fs-btn:hover { background: rgba(14, 116, 144, 0.5); color: #fff; }
.fct-fs-btn.is-trade {
  border-color: rgba(52, 211, 153, 0.38);
  background: rgba(6, 95, 70, 0.34);
  color: #a7f3d0;
}
.fct-fs-btn.is-trade:hover { background: rgba(5, 150, 105, 0.55); color: #fff; }

/* ==================== TRADE MODE ==================== */
.fct-trade-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fct-guard-banner {
  padding: 12px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(6, 78, 59, 0.42), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(52, 211, 153, 0.4);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.fct-guard-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: #a7f3d0;
}
.fct-sync-pill {
  margin-left: auto;
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
}
.fct-sync-pill.is-online { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
.fct-guard-rules {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.fct-rule-chip {
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fct-rule-chip.is-strict {
  border-color: rgba(251, 191, 36, 0.48);
  background: rgba(120, 53, 15, 0.22);
}
.fct-rule-chip b { font-size: 11.5px; color: #f8fafc; }
.fct-rule-chip span { font-size: 10.5px; color: #cbd5e1; line-height: 1.35; }

.fct-trade-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
.fct-right-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fct-panel {
  padding: 13px 14px;
  border-radius: 15px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.22);
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.fct-panel.is-barter {
  border-color: rgba(244, 114, 182, 0.32);
  background: linear-gradient(160deg, rgba(49, 17, 45, 0.35), rgba(15, 23, 42, 0.92));
}
.fct-panel-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fct-panel-hd h5 { margin: 0; font-size: 13.5px; font-weight: 900; color: #f8fafc; }
.fct-hd-meta { font-size: 11px; color: #94a3b8; }
.fct-hd-meta b { color: #6ee7b7; }
.fct-refresh-btn {
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.8);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.fct-refresh-btn:hover { background: rgba(51, 65, 85, 0.9); color: #fff; }

.fct-step { display: flex; flex-direction: column; gap: 6px; }
.fct-step-hd-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fct-step-lbl { font-size: 12px; font-weight: 800; color: #bae6fd; }
.fct-step-lbl small { font-weight: 600; color: #94a3b8; }

.fct-friend-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.fct-friend-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(30, 41, 59, 0.72);
  color: #e2e8f0;
  font-size: 11.5px;
  cursor: pointer;
}
.fct-friend-chip small { color: #94a3b8; font-size: 10px; }
.fct-friend-chip.is-on {
  border-color: #34d399;
  background: rgba(6, 95, 70, 0.55);
  color: #fff;
}

.fct-bag-picker {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  max-height: 205px;
  overflow-y: auto;
  padding-right: 3px;
}
.fct-pick-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 10px;
  border: 1px solid rgba(52, 211, 153, 0.34);
  background: rgba(15, 35, 44, 0.78);
  color: #f8fafc;
  text-align: left;
  cursor: pointer;
  transition: all 0.14s ease;
}
.fct-pick-card:hover:not(:disabled) { border-color: #6ee7b7; background: rgba(6, 78, 59, 0.45); }
.fct-pick-card.is-sel {
  border-color: #fbbf24;
  background: rgba(120, 53, 15, 0.35);
  box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.45);
}
.fct-pick-card.is-blocked {
  opacity: 0.56;
  border-color: rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.65);
  cursor: not-allowed;
}
.fct-pc-vis { flex-shrink: 0; }
.fct-pc-info { flex: 1; min-width: 0; }
.fct-pc-info b {
  display: block;
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fct-pc-tags { font-size: 10px; color: #94a3b8; display: flex; gap: 4px; }
.fct-pc-state {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 10px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 7px;
}
.fct-pc-state.is-ok { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
.fct-pc-state.is-ok small { font-size: 9px; color: #fde68a; }
.fct-pc-state.is-lock { background: rgba(100, 116, 139, 0.25); color: #cbd5e1; }

.fct-mini-tabs {
  display: flex;
  gap: 4px;
}
.fct-mini-tabs button {
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(30, 41, 59, 0.7);
  color: #cbd5e1;
  font-size: 10.5px;
  font-weight: 700;
  cursor: pointer;
}
.fct-mini-tabs button.is-on {
  border-color: #38bdf8;
  background: rgba(2, 132, 199, 0.35);
  color: #fff;
}

.fct-search, .fct-note-input {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(2, 6, 23, 0.56);
  color: #f8fafc;
  font-size: 12px;
  outline: none;
}
.fct-search:focus, .fct-note-input:focus { border-color: #38bdf8; }

.fct-req-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  max-height: 175px;
  overflow-y: auto;
  padding-right: 3px;
}
.fct-req-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 5px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.75);
  color: #e2e8f0;
  cursor: pointer;
  text-align: center;
}
.fct-req-tile:disabled { opacity: 0.35; cursor: not-allowed; }
.fct-req-tile.is-chase { border-color: rgba(248, 113, 113, 0.45); }
.fct-req-tile.is-sel {
  border-color: #38bdf8;
  background: rgba(2, 132, 199, 0.32);
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.5);
}
.fct-rt-name {
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.fct-rt-meta { font-size: 9.5px; color: #94a3b8; }

.fct-submit-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
}
.fct-summary-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: #cbd5e1;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.45);
}
.fct-summary-line b { color: #fef08a; }
.fct-warn-line, .fct-warn-mini {
  font-size: 11px;
  font-weight: 700;
  color: #fca5a5;
  background: rgba(127, 29, 29, 0.32);
  border: 1px solid rgba(248, 113, 113, 0.35);
  padding: 6px 9px;
  border-radius: 8px;
}
.fct-send-btn {
  width: 100%;
  padding: 10px 14px;
  border-radius: 11px;
  border: 1px solid rgba(110, 231, 183, 0.55);
  background: linear-gradient(135deg, #059669, #0d9488);
  color: #fff;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(5, 150, 105, 0.35);
}
.fct-send-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}

/* Inbox & Barter cards */
.fct-empty-mini {
  font-size: 11.5px;
  color: #94a3b8;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.36);
  border: 1px dashed rgba(148, 163, 184, 0.24);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  line-height: 1.45;
}
.fct-mini-cta {
  flex-shrink: 0;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(2, 132, 199, 0.3);
  color: #e0f2fe;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}

.fct-offer-list, .fct-barter-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fct-offer-card {
  padding: 10px 11px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.46);
  border: 1px solid rgba(148, 163, 184, 0.2);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.fct-offer-card.is-in { border-color: rgba(56, 189, 248, 0.4); }
.fct-oc-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}
.fct-oc-st {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
}
.fct-oc-st.is-pending { background: rgba(245, 158, 11, 0.2); color: #fde68a; }
.fct-oc-st.is-done { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
.fct-oc-st.is-fail { background: rgba(148, 163, 184, 0.2); color: #cbd5e1; }

.fct-oc-pair {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
}
.fct-oc-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px;
  border-radius: 9px;
  background: rgba(15, 23, 42, 0.72);
  text-align: center;
}
.fct-oc-side small { font-size: 9.5px; color: #94a3b8; }
.fct-oc-side b { font-size: 11px; color: #f8fafc; }
.fct-oc-side em { font-style: normal; font-size: 10px; color: #7dd3fc; }
.fct-oc-side em.is-ok { color: #6ee7b7; }
.fct-oc-side em.is-no { color: #fca5a5; }
.fct-oc-arrow { font-size: 16px; color: #fbbf24; font-weight: 900; }
.fct-oc-note { margin: 0; font-size: 11px; font-style: italic; color: #cbd5e1; }
.fct-oc-compact {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11.5px;
  color: #cbd5e1;
}
.fct-oc-btns { display: flex; gap: 6px; }
.fct-act-btn {
  flex: 1;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
}
.fct-act-btn.is-accept {
  background: linear-gradient(135deg, #059669, #10b981);
  color: #fff;
}
.fct-act-btn.is-accept:disabled { opacity: 0.4; cursor: not-allowed; }
.fct-act-btn.is-decline {
  background: rgba(51, 65, 85, 0.72);
  border-color: rgba(148, 163, 184, 0.28);
  color: #e2e8f0;
}

.fct-barter-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 9px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.44);
  border: 1px solid rgba(244, 114, 182, 0.22);
}
.fct-br-info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.fct-br-info b { font-size: 12px; color: #f8fafc; }
.fct-br-info small { font-size: 10.5px; color: #cbd5e1; }
.fct-barter-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba(244, 114, 182, 0.48);
  background: linear-gradient(135deg, #be185d, #9d174d);
  color: #fff;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
}
.fct-barter-btn:disabled { opacity: 0.45; cursor: not-allowed; }

@media (max-width: 920px) {
  .fct-fish-grid, .fct-fish-grid.is-compact {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .fct-guard-rules { grid-template-columns: 1fr; }
  .fct-trade-grid { grid-template-columns: 1fr; }
}
@media (max-width: 540px) {
  .fct-head {
    padding: 12px;
  }
  .fct-mode-pills {
    width: 100%;
  }
  .fct-mode-btn {
    flex: 1 1 0;
    min-width: 0;
    padding: 7px 6px;
    font-size: 11.5px;
    gap: 5px;
  }
  .fct-fish-grid, .fct-fish-grid.is-compact {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fct-bag-picker { grid-template-columns: 1fr; }
  .fct-req-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fct-ev-progress-box { width: 100%; }
}
`;
