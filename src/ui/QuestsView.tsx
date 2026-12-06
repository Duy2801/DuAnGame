import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { drawCosmeticIcon } from '../art/avatar';
import { BaitVisual, BobberVisual, ReelVisual } from '../art/fishingVisuals';
import { ACH_TIERS, ACHIEVEMENTS } from '../game/config/achievements';
import {
  ALL_FISH_SPECIES,
  FISHING_ZONES,
  type FishSpeciesDef,
  type FishingZoneDef,
} from '../game/config/fishingZones';
import {
  CHESTS,
  DAILY_BY_ID,
  LOGIN_REWARDS,
  ONLINE_GIFTS,
  WEEKLY_BY_ID,
  WEEKLY_CHESTS,
  WEEKLY_POOL,
} from '../game/config/meta';
import { ROD_MATERIAL_BY_ID, type RodMaterialId } from '../game/config/rodUpgrade';
import {
  BAIT_BY_ID,
  COSMETIC_BY_ID,
  RARITY_COLOR,
  ROD_BY_ID,
  type CosmeticKind,
} from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { giveReward, rewardText } from '../game/logic/core';
import {
  chestReward,
  claimAllReadyDaily,
  claimAllReadyWeekly,
  claimChest,
  claimLogin,
  claimQuest,
  claimWeeklyChest,
  claimWeeklyQuest,
  dailyCatchesToday,
  dailyQuestReward,
  ensureDiverseDailyQuests,
  ensureWeeklyQuests,
  loginState,
  weeklyDoneCount,
  weeklyReadyCount,
} from '../game/logic/meta';
import {
  achClaimable,
  achNextTier,
  claimAchievement,
  claimOnlineGift,
  onlineGiftReady,
  onlineGiftReadyCount,
  onlineGiftReward,
} from '../game/logic/rewards';
import type { GameState, QuestCategory, Reward } from '../game/types';
import { WEEK_MS, fmt, fmtTime, nextMidnight, weekStart } from '../game/utils';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { Modal } from './common';

/** 9 Thành Tựu Câu Cá, Kỹ Năng, Săn Boss, Kinh Tế & Thời Trang */
export const FISHING_ACH_IDS = new Set([
  'fish',
  'species',
  'rods',
  'perfect_hooks',
  'boss_wins',
  'gold',
  'level',
  'fashion',
  'login',
]);

const FISHING_ACHIEVEMENTS = ACHIEVEMENTS.filter((a) => FISHING_ACH_IDS.has(a.id));

export function fishingAchClaimableCount(g: GameState): number {
  return FISHING_ACHIEVEMENTS.filter((a) => achClaimable(g, a.id)).length;
}

// ============================================================================
// 🎨 ICON CANVAS CHO CÁNH & THÚ CƯNG
// ============================================================================

function CosmeticIcon({
  kind,
  id,
  size = 44,
}: {
  kind: CosmeticKind;
  id: string;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.max(1, Math.round(size * dpr));
    el.width = px;
    el.height = px;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    drawCosmeticIcon(ctx, kind, id, px);
  }, [kind, id, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, display: 'block', flexShrink: 0 }}
      aria-hidden="true"
    />
  );
}

// ============================================================================
// 🏷️ HIỂN THỊ PHẦN THƯỞNG TINH GỌN, DỄ NHÌN TRONG 1 GIÂY
// ============================================================================

const BAIT_SHORT_NAME: Record<string, string> = {
  bait_worm: 'Giun',
  bait_dough: 'Cám',
  bait_cricket: 'Dế',
  bait_shrimp: 'Tôm Bạc',
  bait_squid: 'Mực Ống',
  bait_glow: 'Sứa Dạ Quang',
  bait_lure_silver: 'Cá Giả',
  bait_gold: 'Kim Thiền',
  bait_dragon_blood: 'Huyết Long',
  bait_abyss: 'Long Châu',
};

function shortBaitName(id: string): string {
  return BAIT_SHORT_NAME[id] ?? BAIT_BY_ID[id]?.name ?? id;
}

interface RewardPillItem {
  key: string;
  icon: string;
  text: string;
  tone: 'gold' | 'gem' | 'mat' | 'shell' | 'token' | 'relic' | 'gear' | 'bait';
  title?: string;
}

function buildRewardPills(r: Reward): RewardPillItem[] {
  const pills: RewardPillItem[] = [];
  if (r.gold) pills.push({ key: 'gold', icon: '🪙', text: fmt(r.gold), tone: 'gold', title: `${fmt(r.gold)} Vàng` });
  if (r.gems) pills.push({ key: 'gems', icon: '💎', text: fmt(r.gems), tone: 'gem', title: `${fmt(r.gems)} Kim Cương` });
  if (r.shells) pills.push({ key: 'shells', icon: '🐚', text: `×${r.shells}`, tone: 'shell', title: `${r.shells} Sò Biển` });
  if (r.eventTokens) pills.push({ key: 'tokens', icon: '🎫', text: `×${r.eventTokens} Xu`, tone: 'token', title: `${r.eventTokens} Xu Sự Kiện` });
  if (r.enchantRelics) pills.push({ key: 'erelic', icon: '🔮', text: `Cổ Vật ×${r.enchantRelics}`, tone: 'relic', title: 'Cổ Vật Phù Phép' });
  if (r.cosmicRelics) pills.push({ key: 'crelic', icon: '🌌', text: `Vũ Trụ ×${r.cosmicRelics}`, tone: 'relic', title: 'Cổ Vật Vũ Trụ' });
  if (r.salvageParts) pills.push({ key: 'salvage', icon: '⚙️', text: `Mảnh ×${r.salvageParts}`, tone: 'mat', title: 'Mảnh Trục Vớt nâng cấp thuyền' });
  if (r.chumBuckets) pills.push({ key: 'chum', icon: '🫧', text: `Thính ×${r.chumBuckets}`, tone: 'bait', title: 'Xô Thính Dụ Cá' });
  if (r.bossScales) pills.push({ key: 'scale', icon: '🐉', text: `Vảy ×${r.bossScales}`, tone: 'relic', title: 'Vảy Thủy Quái' });

  for (const [matId, qty] of Object.entries(r.rodMaterials ?? {})) {
    const def = ROD_MATERIAL_BY_ID[matId as RodMaterialId];
    pills.push({
      key: `mat_${matId}`,
      icon: def?.emoji ?? '🧰',
      text: `${def?.shortName ?? matId} ×${qty}`,
      tone: 'mat',
      title: def ? `${def.name} ×${qty} — ${def.usedFor}` : `${matId} ×${qty}`,
    });
  }
  for (const [itemId, qty] of Object.entries(r.items ?? {})) {
    const bait = BAIT_BY_ID[itemId];
    pills.push({
      key: `item_${itemId}`,
      icon: bait?.emoji ?? '🪱',
      text: `${shortBaitName(itemId)} ×${qty}`,
      tone: 'bait',
      title: `${bait?.name ?? itemId} ×${qty}`,
    });
  }
  if (r.rod) {
    const rod = ROD_BY_ID[r.rod];
    pills.push({ key: `rod_${r.rod}`, icon: '🎣', text: `${rod?.name ?? r.rod} [${rod?.rarity ?? 'R'}]`, tone: 'gear' });
  }
  if (r.reel) {
    const reel = REEL_BY_ID[r.reel];
    pills.push({ key: `reel_${r.reel}`, icon: '⚙️', text: `${reel?.name ?? r.reel} [${reel?.rarity ?? 'R'}]`, tone: 'gear' });
  }
  if (r.bobber) {
    const bob = BOBBER_BY_ID[r.bobber];
    pills.push({ key: `bob_${r.bobber}`, icon: '🎈', text: `${bob?.name ?? r.bobber} [${bob?.rarity ?? 'R'}]`, tone: 'gear' });
  }
  if (r.cosmetic) {
    const cos = COSMETIC_BY_ID[r.cosmetic];
    pills.push({ key: `cos_${r.cosmetic}`, icon: cos?.emoji ?? '✨', text: cos?.name ?? r.cosmetic, tone: 'gear' });
  }
  return pills;
}

function RewardPills({ reward, compact = false }: { reward: Reward; compact?: boolean }) {
  const pills = buildRewardPills(reward);
  return (
    <div className={`qv-rw-pills ${compact ? 'is-compact' : ''}`}>
      {pills.map((p) => (
        <span key={p.key} className={`qv-rw-chip tone-${p.tone}`} title={p.title ?? p.text}>
          <i>{p.icon}</i>
          <b>{p.text}</b>
        </span>
      ))}
    </div>
  );
}

const CATEGORY_META: Record<QuestCategory, { label: string; color: string; bg: string }> = {
  fishing: { label: 'Câu Cá', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' },
  skill: { label: 'Kỹ Năng', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.14)' },
  economy: { label: 'Kinh Tế', color: '#34d399', bg: 'rgba(52, 211, 153, 0.14)' },
  upgrade: { label: 'Nâng Cấp', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.14)' },
  event: { label: 'Sự Kiện', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.14)' },
};

function quickActionForEvent(event: string): { label: string; run: () => void } | null {
  if (event === 'sell') {
    return { label: 'Chợ Cá →', run: () => { sfx.open(); bus.emit('panel', 'fishmarket'); } };
  }
  if (event === 'upgrade') {
    return {
      label: 'Xưởng Cần →',
      run: () => { sfx.open(); bus.emit('rodshop_tab', { tab: 'upgrade' }); },
    };
  }
  if (event === 'order') {
    return { label: 'Quán Sushi →', run: () => { sfx.open(); bus.emit('panel', 'kitchen'); } };
  }
  if (event === 'event_play') {
    return { label: 'Sự Kiện →', run: () => { sfx.open(); bus.emit('panel', 'events'); } };
  }
  return null;
}

// ============================================================================
// 🗺️ HỘ CHIẾU NGƯ THỦ 6 THẾ GIỚI (PHẦN THƯỞNG GỌN NHẸ — KHÔNG CÓ THẦN THOẠI)
// ============================================================================

const PASSPORT_STORAGE_PREFIX = 'ho-thanh-binh:explorer-passport:v1:';

interface PassportMilestoneDef {
  id: string;
  target: number;
  title: string;
  badge: string;
  tier: 'N' | 'R' | 'SR';
  subtitle: string;
  reward: Reward;
  featuredLabel: string;
}

const PASSPORT_MILESTONES: PassportMilestoneDef[] = [
  {
    id: 'passport_10',
    target: 10,
    title: 'Dấu Mộc Khởi Hành',
    badge: '🌱',
    tier: 'N',
    subtitle: 'Bắt đầu bộ sưu tập cá 6 thế giới',
    reward: { gold: 450, gems: 4, rodMaterials: { mat_wax: 2, fuel_resin: 1 } },
    featuredLabel: '🕯️ Sáp ×2 · 🪵 Nhựa ×1',
  },
  {
    id: 'passport_25',
    target: 25,
    title: 'Hoa Tiêu Vịnh Xanh',
    badge: '🧭',
    tier: 'R',
    subtitle: 'Vật liệu carbon & vỏ sò khám phá',
    reward: { gold: 900, gems: 8, shells: 2, rodMaterials: { mat_carbon_fiber: 2 } },
    featuredLabel: '🧵 Carbon ×2 · 🐚 ×2',
  },
  {
    id: 'passport_50',
    target: 50,
    title: 'Nhà Hàng Hải San Hô',
    badge: '⛵',
    tier: 'R',
    subtitle: 'Bộ sửa cần & khoen titan gia cố',
    reward: { gold: 1800, gems: 14, shells: 3, rodMaterials: { mat_repair_kit: 1, mat_titanium_ring: 1 } },
    featuredLabel: '🧰 Bộ Sửa ×1 · 💍 Titan ×1',
  },
  {
    id: 'passport_85',
    target: 85,
    title: 'Sứ Giả Cổ Trấn',
    badge: '🏮',
    tier: 'SR',
    subtitle: 'Cổ vật phù phép & bùa bảo hộ nâng cấp',
    reward: { gold: 3200, gems: 22, shells: 5, enchantRelics: 1, rodMaterials: { mat_protect_charm: 1 } },
    featuredLabel: '🔮 Cổ Vật ×1 · 🛡️ Bùa ×1',
  },
  {
    id: 'passport_120',
    target: 120,
    title: 'Bách Khoa Hải Vương',
    badge: '❄️',
    tier: 'SR',
    subtitle: 'Vảy Giao Long & kho báu đại dương sâu',
    reward: { gold: 5200, gems: 35, shells: 8, rodMaterials: { mat_dragon_scale: 2 } },
    featuredLabel: '🐉 Vảy Giao Long ×2 · 🐚 ×8',
  },
  {
    id: 'passport_160',
    target: 160,
    title: 'Đại Thám Hiểm 6 Thế Giới',
    badge: '🏆',
    tier: 'SR',
    subtitle: 'Cổ Vật Vũ Trụ & Tinh Thể Sao hiếm có',
    reward: { gold: 9000, gems: 55, cosmicRelics: 1, eventTokens: 30, rodMaterials: { mat_star_crystal: 1 } },
    featuredLabel: '🌌 Cổ Vật Vũ Trụ · 💎 Tinh Thể Sao ×1',
  },
];

const KNOWN_WORLD_META: Record<
  string,
  { name: string; emoji: string; accent: string; tag: string }
> = {
  lake: { name: 'Vịnh Thanh Bình', emoji: '🏞️', accent: '#38bdf8', tag: '6 Vùng' },
  coral_island: { name: 'Quần Đảo San Hô', emoji: '🏝️', accent: '#14b8a6', tag: '4 Vùng' },
  lantern_town: { name: 'Cổ Trấn Hoa Đăng', emoji: '🏮', accent: '#f59e0b', tag: '4 Vùng' },
  aurora_fjord: { name: 'Vịnh Cực Quang', emoji: '🌌', accent: '#34d399', tag: '4 Vùng' },
  sunset_mirage: { name: 'Hải Thị Hoàng Hôn', emoji: '🌅', accent: '#fb923c', tag: '2 Vùng' },
  starfall_abyss: { name: 'Vực Sao Rơi', emoji: '🌠', accent: '#818cf8', tag: '2 Vùng' },
};

function passportPlayerKey(g: GameState): string {
  return (g.profile?.name || 'angler').trim().toLowerCase() || 'angler';
}

function loadPassportClaims(playerKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${PASSPORT_STORAGE_PREFIX}${playerKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function savePassportClaims(playerKey: string, ids: string[]) {
  try {
    localStorage.setItem(`${PASSPORT_STORAGE_PREFIX}${playerKey}`, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

type QuestTabId = 'daily' | 'weekly' | 'checkin' | 'ach' | 'online';

// ============================================================================
// 📜 COMPONENT CHÍNH: QuestsView (RÕ RÀNG · GỌN ĐẸP · TÁCH BIỆT HOÀN TOÀN SỰ KIỆN)
// ============================================================================

export function QuestsView() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const [tab, setTab] = useState<QuestTabId>('daily');
  const [achSub, setAchSub] = useState<'ach' | 'passport'>('ach');

  // Đảm bảo save cũ mở bảng Nhiệm Vụ sẽ có ngay đủ 6 nhiệm vụ ngày đa dạng & 6 nhiệm vụ tuần
  useEffect(() => {
    const needDaily = !g.daily?.quests || g.daily.quests.length < 6;
    const needWeekly = !g.weeklyQuests?.quests || g.weeklyQuests.quests.length === 0;
    if (needDaily || needWeekly) {
      apply((st) => {
        ensureDiverseDailyQuests(st, Date.now());
        ensureWeeklyQuests(st, Date.now());
      });
    }
  }, [g.daily?.quests?.length, g.weeklyQuests?.quests?.length, apply]);

  const loginSt = loginState(g, now);
  const maxPoints = CHESTS[CHESTS.length - 1].points;

  const pKey = passportPlayerKey(g);
  const [legacyPassportClaimed, setLegacyPassportClaimed] = useState<string[]>(() => loadPassportClaims(pKey));
  useEffect(() => {
    setLegacyPassportClaimed(loadPassportClaims(pKey));
  }, [pKey]);

  // Hợp nhất dấu nhận Hộ Chiếu từ GameState (lưu vĩnh viễn + đồng bộ cloud) & bộ nhớ cũ để chống xóa cache nhận lại
  const passportClaimed = useMemo(() => {
    const set = new Set<string>(legacyPassportClaimed);
    for (const targetNum of g.claimedPassportMilestones ?? []) {
      set.add(`passport_${targetNum}`);
    }
    return [...set];
  }, [legacyPassportClaimed, g.claimedPassportMilestones]);

  const discoveredSet = useMemo(() => {
    const set = new Set<string>(Object.keys(g.fishing?.best ?? {}));
    for (const f of g.fishing?.fishBag ?? []) set.add(f.id);
    return set;
  }, [g.fishing?.best, g.fishing?.fishBag]);

  const totalDiscovered = useMemo(
    () => ALL_FISH_SPECIES.filter((f) => discoveredSet.has(f.id)).length,
    [discoveredSet],
  );

  // Đếm badge sẵn sàng nhận cho từng tab
  const dailyReadyCount = useMemo(() => {
    const qReady = g.daily.quests.filter((q) => {
      const def = DAILY_BY_ID[q.id];
      return def && !q.claimed && q.progress >= def.target;
    }).length;
    const cReady = CHESTS.filter((c, i) => !g.daily.chests.includes(i) && g.daily.points >= c.points).length;
    return qReady + cReady;
  }, [g.daily.quests, g.daily.chests, g.daily.points]);

  const weeklyReady = useMemo(() => weeklyReadyCount(g, now), [g, now]);
  const checkinReadyCount = loginSt.canClaim ? 1 : 0;
  const passportReadyCount = useMemo(
    () => PASSPORT_MILESTONES.filter((m) => totalDiscovered >= m.target && !passportClaimed.includes(m.id)).length,
    [totalDiscovered, passportClaimed],
  );
  const achReadyCount = fishingAchClaimableCount(g);
  const onlineReadyCount = onlineGiftReadyCount(g, now);

  const claimPassportMilestone = (m: PassportMilestoneDef) => {
    if (totalDiscovered < m.target || passportClaimed.includes(m.id)) return;
    const ok = useGame.getState().act((state) => {
      const list = Array.isArray(state.claimedPassportMilestones) ? state.claimedPassportMilestones : [];
      if (list.includes(m.target)) return;
      state.claimedPassportMilestones = [...list, m.target];
      giveReward(state, m.reward);
      return `🗺️ Hộ Chiếu (${m.target} loài · ${m.title}): ${rewardText(m.reward)}!`;
    });
    if (!ok) return;
    const next = [...new Set([...legacyPassportClaimed, m.id])];
    setLegacyPassportClaimed(next);
    savePassportClaims(pKey, next);
    useGame.getState().saveNow();
    sfx.levelUp();
  };

  const openEventsHub = (subTab?: 'overview' | 'wheel' | 'flip' | 'boss' | 'salvage' | 'pass') => {
    sfx.open();
    if (subTab) bus.emit('events_tab', subTab);
    else bus.emit('panel', 'events');
  };

  const navItems: { id: QuestTabId; icon: string; label: string; badge: number }[] = [
    { id: 'daily', icon: '⚔️', label: 'Nhiệm Vụ Ngày', badge: dailyReadyCount },
    { id: 'weekly', icon: '🗓️', label: 'Nhiệm Vụ Tuần', badge: weeklyReady },
    { id: 'checkin', icon: '📅', label: 'Điểm Danh 7 Ngày', badge: checkinReadyCount },
    { id: 'ach', icon: '🏅', label: 'Thành Tựu', badge: achReadyCount + passportReadyCount },
    { id: 'online', icon: '🎣', label: 'Mốc Câu Ngày', badge: onlineReadyCount },
  ];

  // Sắp xếp nhiệm vụ ngày: Sẵn sàng nhận lên đầu → Đang làm → Đã nhận xuống cuối
  const sortedDailyQuests = useMemo(() => {
    return [...g.daily.quests].sort((a, b) => {
      const da = DAILY_BY_ID[a.id];
      const db = DAILY_BY_ID[b.id];
      const ra = da && !a.claimed && a.progress >= da.target ? 0 : a.claimed ? 2 : 1;
      const rb = db && !b.claimed && b.progress >= db.target ? 0 : b.claimed ? 2 : 1;
      return ra - rb;
    });
  }, [g.daily.quests]);

  const weeklyQuestsList = g.weeklyQuests?.quests ?? WEEKLY_POOL.map((q) => ({ id: q.id, progress: 0, claimed: false }));
  const sortedWeeklyQuests = useMemo(() => {
    return [...weeklyQuestsList].sort((a, b) => {
      const da = WEEKLY_BY_ID[a.id];
      const db = WEEKLY_BY_ID[b.id];
      const ra = da && !a.claimed && a.progress >= da.target ? 0 : a.claimed ? 2 : 1;
      const rb = db && !b.claimed && b.progress >= db.target ? 0 : b.claimed ? 2 : 1;
      return ra - rb;
    });
  }, [weeklyQuestsList]);

  const weeklyDone = weeklyDoneCount(g);
  const weeklyChestsClaimed = g.weeklyQuests?.chests ?? [];
  const nextMondayMs = Math.max(0, weekStart(now) + WEEK_MS - now);
  const dailyDoneCount = g.daily.quests.filter((q) => q.claimed).length;

  return (
    <div className="qv-root">
      <style>{QUESTS_VIEW_CSS}</style>

      {/* ==================== 1. HEADER GỌN SẠCH — CHỈ NHIỆM VỤ & TÀI NGUYÊN ==================== */}
      <header className="qv-header">
        <div className="qv-head-left">
          <div className="qv-head-icon">📜</div>
          <div>
            <h1>SỔ NHIỆM VỤ &amp; PHÚC LỢI</h1>
            <p>Làm nhiệm vụ nhận <b>Vàng, Kim Cương, Vật Liệu Nâng Cấp Cần</b> &amp; <b>Xu Sự Kiện</b></p>
          </div>
        </div>

        <div className="qv-head-right">
          <div className="qv-wallet qv-num">
            <span className="qv-wchip gold" title="Vàng">🪙 {fmt(g.gold)}</span>
            <span className="qv-wchip gem" title="Kim Cương">💎 {fmt(g.gems)}</span>
            <span className="qv-wchip shell" title="Sò Biển">🐚 {fmt(g.shells ?? 0)}</span>
            <span className="qv-wchip token" title="Xu Sự Kiện">🎫 {fmt(g.eventPass?.tokens ?? 0)}</span>
          </div>
          <button type="button" className="qv-ev-link" onClick={() => openEventsHub()}>
            🎉 Trung Tâm Sự Kiện →
          </button>
        </div>
      </header>

      {/* ==================== 2. 5 TAB CHÍNH RÕ RÀNG ==================== */}
      <nav className="qv-tabs" role="tablist" aria-label="Danh mục Nhiệm Vụ">
        {navItems.map((it) => {
          const on = tab === it.id;
          return (
            <button
              key={it.id}
              type="button"
              role="tab"
              aria-selected={on}
              className={`qv-tab ${on ? 'is-on' : ''}`}
              onClick={() => {
                sfx.click();
                setTab(it.id);
              }}
            >
              <span className="qv-tab-ico">{it.icon}</span>
              <span className="qv-tab-txt">{it.label}</span>
              {it.badge > 0 && <em className="qv-tab-badge qv-num">{it.badge}</em>}
            </button>
          );
        })}
      </nav>

      {/* ==================== TAB 1: ⚔️ NHIỆM VỤ NGÀY ==================== */}
      {tab === 'daily' && (
        <div className="qv-body">
          {/* Nhắc điểm danh nhanh nếu hôm nay chưa nhận */}
          {loginSt.canClaim && (
            <div className="qv-nudge">
              <div className="qv-nudge-txt">
                <span>📅</span>
                <div>
                  <b>Chưa điểm danh Ngày {loginSt.nextIndex + 1}/7 hôm nay!</b>
                  <small>Quà hôm nay: {rewardText(LOGIN_REWARDS[loginSt.nextIndex])}</small>
                </div>
              </div>
              <button
                type="button"
                className="qv-btn-gold is-sm"
                onClick={() => {
                  sfx.click();
                  setTab('checkin');
                }}
              >
                Điểm Danh Ngay →
              </button>
            </div>
          )}

          {/* THANH 4 RƯƠNG MỐC NĂNG ĐỘNG (NẰM NGANG TRÊN CÙNG — CỰC DỄ XEM!) */}
          <section className="qv-box qv-chest-strip">
            <div className="qv-box-head">
              <div className="qv-box-title">
                <span className="qv-pill gold">⚡ NĂNG ĐỘNG NGÀY</span>
                <h2>Tích điểm mở 4 Rương Nâng Cấp ({g.daily.points}/{maxPoints}⚡)</h2>
              </div>
              <div className="qv-head-actions">
                <span className="qv-clock qv-num">⏱ Làm mới sau {fmtTime(nextMidnight(now) - now)}</span>
                {dailyReadyCount > 0 && (
                  <button
                    type="button"
                    className="qv-btn-gold is-sm"
                    onClick={() => {
                      if (act((st) => claimAllReadyDaily(st))) {
                        sfx.levelUp();
                        useGame.getState().saveNow();
                      }
                    }}
                  >
                    ✨ Nhận Tất Cả ({dailyReadyCount})
                  </button>
                )}
              </div>
            </div>

            <div className="qv-prog-track">
              <div
                className="qv-prog-fill gold"
                style={{ width: `${Math.min(100, Math.round((g.daily.points / maxPoints) * 100))}%` }}
              />
            </div>

            <div className="qv-chests-4">
              {CHESTS.map((c, idx) => {
                const claimed = g.daily.chests.includes(idx);
                const ready = !claimed && g.daily.points >= c.points;
                const rw = chestReward(g, idx);
                const isFinal = idx === CHESTS.length - 1;
                return (
                  <div
                    key={c.points}
                    className={`qv-chest-card ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''} ${isFinal ? 'is-final' : ''}`}
                  >
                    <div className="qv-ch-top">
                      <span className="qv-ch-pts qv-num">⚡ {c.points}</span>
                      <span className="qv-ch-name">{c.name}</span>
                    </div>
                    <RewardPills reward={rw} compact />
                    <div className="qv-ch-foot">
                      {claimed ? (
                        <span className="qv-status done">✓ Đã Mở</span>
                      ) : ready ? (
                        <button
                          type="button"
                          className={`qv-btn-gold is-xs is-full ${isFinal ? 'is-crimson' : ''}`}
                          onClick={() => {
                            if (act((st) => claimChest(st, idx))) {
                              sfx.levelUp();
                              useGame.getState().saveNow();
                            }
                          }}
                        >
                          🎁 Mở Rương
                        </button>
                      ) : (
                        <span className="qv-status lock qv-num">Thiếu {c.points - g.daily.points}⚡</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* DANH SÁCH 6 NHIỆM VỤ ĐA DẠNG (LƯỚI 2 CỘT RÕ RÀNG: LÀM GÌ → NHẬN GÌ) */}
          <section className="qv-box">
            <div className="qv-box-head">
              <div className="qv-box-title">
                <span className="qv-pill cyan">⚔️ 6 NHIỆM VỤ HÔM NAY</span>
                <h2>Hoàn thành bất kỳ nhiệm vụ nào để nhận quà &amp; +20⚡</h2>
              </div>
              <span className="qv-clock qv-num">Đã xong {dailyDoneCount}/{g.daily.quests.length}</span>
            </div>

            <div className="qv-quest-grid">
              {sortedDailyQuests.map((q) => {
                const def = DAILY_BY_ID[q.id];
                if (!def) return null;
                const cur = Math.min(q.progress, def.target);
                const pct = Math.min(100, Math.round((cur / def.target) * 100));
                const done = q.progress >= def.target;
                const cat = CATEGORY_META[def.category ?? 'fishing'];
                const rw = dailyQuestReward(q.id);
                const quick = !done && !q.claimed ? quickActionForEvent(def.event) : null;

                return (
                  <article
                    key={q.id}
                    className={`qv-qcard ${q.claimed ? 'is-claimed' : done ? 'is-ready' : ''}`}
                  >
                    <div className="qv-q-head">
                      <span className="qv-q-ico">{def.icon ?? '🎣'}</span>
                      <div className="qv-q-main">
                        <div className="qv-q-meta">
                          <span className="qv-q-cat" style={{ color: cat.color, background: cat.bg }}>
                            {cat.label}
                          </span>
                          <span className="qv-q-pts qv-num">+{def.points}⚡</span>
                        </div>
                        <h3>{def.text}</h3>
                        {def.hint && <p className="qv-q-hint">{def.hint}</p>}
                      </div>
                    </div>

                    <div className="qv-q-prog-row">
                      <div className="qv-mini-bar">
                        <div
                          className={`qv-mini-fill ${q.claimed ? 'green' : done ? 'gold' : 'cyan'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <b className="qv-q-count qv-num">
                        {fmt(cur)} / {fmt(def.target)}
                      </b>
                    </div>

                    <div className="qv-q-foot">
                      <div className="qv-q-reward-wrap">
                        <span className="qv-rw-label">Nhận:</span>
                        <RewardPills reward={rw} compact />
                      </div>

                      <div className="qv-q-act">
                        {q.claimed ? (
                          <span className="qv-status done">✓ Đã Nhận</span>
                        ) : done ? (
                          <button
                            type="button"
                            className="qv-btn-gold is-sm"
                            onClick={() => {
                              if (act((st) => claimQuest(st, q.id))) {
                                sfx.coin();
                                useGame.getState().saveNow();
                              }
                            }}
                          >
                            ✨ Nhận
                          </button>
                        ) : quick ? (
                          <button type="button" className="qv-btn-ghost is-xs" onClick={quick.run}>
                            {quick.label}
                          </button>
                        ) : (
                          <span className="qv-status lock qv-num">Còn {fmt(Math.max(0, def.target - cur))}</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: 🗓️ NHIỆM VỤ TUẦN ==================== */}
      {tab === 'weekly' && (
        <div className="qv-body">
          {/* 3 Rương Tổng Kết Tuần */}
          <section className="qv-box qv-weekly-strip">
            <div className="qv-box-head">
              <div className="qv-box-title">
                <span className="qv-pill violet">🗓️ RƯƠNG TỔNG KẾT TUẦN</span>
                <h2>Hoàn thành nhiệm vụ tuần mở 3 Rương Nâng Cấp ({weeklyDone}/{WEEKLY_POOL.length})</h2>
              </div>
              <div className="qv-head-actions">
                <span className="qv-clock qv-num">⏱ Reset Thứ Hai · {fmtTime(nextMondayMs)}</span>
                {weeklyReady > 0 && (
                  <button
                    type="button"
                    className="qv-btn-gold is-sm"
                    onClick={() => {
                      if (act((st, t) => claimAllReadyWeekly(st, t))) {
                        sfx.levelUp();
                        useGame.getState().saveNow();
                      }
                    }}
                  >
                    ✨ Nhận Tất Cả ({weeklyReady})
                  </button>
                )}
              </div>
            </div>

            <div className="qv-prog-track">
              <div
                className="qv-prog-fill violet"
                style={{ width: `${Math.min(100, Math.round((weeklyDone / WEEKLY_POOL.length) * 100))}%` }}
              />
            </div>

            <div className="qv-chests-3">
              {WEEKLY_CHESTS.map((c, idx) => {
                const claimed = weeklyChestsClaimed.includes(idx);
                const ready = !claimed && weeklyDone >= c.doneReq;
                const isFinal = idx === WEEKLY_CHESTS.length - 1;
                return (
                  <div
                    key={c.doneReq}
                    className={`qv-chest-card ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''} ${isFinal ? 'is-final' : ''}`}
                  >
                    <div className="qv-ch-top">
                      <span className="qv-ch-pts qv-num">Xong {c.doneReq}/6</span>
                      <span className="qv-ch-name">{c.name}</span>
                    </div>
                    <RewardPills reward={c.reward} compact />
                    <div className="qv-ch-foot">
                      {claimed ? (
                        <span className="qv-status done">✓ Đã Mở</span>
                      ) : ready ? (
                        <button
                          type="button"
                          className={`qv-btn-gold is-xs is-full ${isFinal ? 'is-crimson' : ''}`}
                          onClick={() => {
                            if (act((st, t) => claimWeeklyChest(st, idx, t))) {
                              sfx.levelUp();
                              useGame.getState().saveNow();
                            }
                          }}
                        >
                          🎁 Mở Rương Tuần
                        </button>
                      ) : (
                        <span className="qv-status lock qv-num">
                          Cần thêm {Math.max(0, c.doneReq - weeklyDone)} nhiệm vụ
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6 Nhiệm Vụ Tuần */}
          <section className="qv-box">
            <div className="qv-box-head">
              <div className="qv-box-title">
                <span className="qv-pill violet">🎯 6 NHIỆM VỤ TUẦN NÀY</span>
                <h2>Tiến độ cộng dồn xuyên suốt cả tuần</h2>
              </div>
              <span className="qv-clock qv-num">Hoàn thành {weeklyDone}/{WEEKLY_POOL.length}</span>
            </div>

            <div className="qv-quest-grid">
              {sortedWeeklyQuests.map((q) => {
                const def = WEEKLY_BY_ID[q.id];
                if (!def) return null;
                const cur = Math.min(q.progress, def.target);
                const pct = Math.min(100, Math.round((cur / def.target) * 100));
                const done = q.progress >= def.target;
                const cat = CATEGORY_META[def.category];
                const quick = !done && !q.claimed ? quickActionForEvent(def.event) : null;

                return (
                  <article
                    key={q.id}
                    className={`qv-qcard is-weekly ${q.claimed ? 'is-claimed' : done ? 'is-ready' : ''}`}
                  >
                    <div className="qv-q-head">
                      <span className="qv-q-ico">{def.icon}</span>
                      <div className="qv-q-main">
                        <div className="qv-q-meta">
                          <span className="qv-q-cat" style={{ color: cat.color, background: cat.bg }}>
                            {cat.label}
                          </span>
                          <span className="qv-q-wk-tag">Tuần này</span>
                        </div>
                        <h3>{def.text}</h3>
                        <p className="qv-q-hint">{def.hint}</p>
                      </div>
                    </div>

                    <div className="qv-q-prog-row">
                      <div className="qv-mini-bar">
                        <div
                          className={`qv-mini-fill ${q.claimed ? 'green' : done ? 'gold' : 'violet'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <b className="qv-q-count qv-num">
                        {fmt(cur)} / {fmt(def.target)}
                      </b>
                    </div>

                    <div className="qv-q-foot">
                      <div className="qv-q-reward-wrap">
                        <span className="qv-rw-label">Nhận:</span>
                        <RewardPills reward={def.reward} compact />
                      </div>
                      <div className="qv-q-act">
                        {q.claimed ? (
                          <span className="qv-status done">✓ Đã Nhận</span>
                        ) : done ? (
                          <button
                            type="button"
                            className="qv-btn-gold is-sm"
                            onClick={() => {
                              if (act((st, t) => claimWeeklyQuest(st, q.id, t))) {
                                sfx.levelUp();
                                useGame.getState().saveNow();
                              }
                            }}
                          >
                            ✨ Nhận
                          </button>
                        ) : quick ? (
                          <button type="button" className="qv-btn-ghost is-xs" onClick={quick.run}>
                            {quick.label}
                          </button>
                        ) : (
                          <span className="qv-status lock qv-num">Còn {fmt(Math.max(0, def.target - cur))}</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: 📅 ĐIỂM DANH 7 NGÀY (CHỈ CẦN HIẾM [R]) ==================== */}
      {tab === 'checkin' && (
        <div className="qv-body">
          <section className="qv-box">
            <LoginCalendar />
          </section>
        </div>
      )}

      {/* ==================== TAB 4: 🏅 THÀNH TỰU & HỘ CHIẾU 6 THẾ GIỚI ==================== */}
      {tab === 'ach' && (
        <div className="qv-body">
          <div className="qv-subbar">
            <button
              type="button"
              className={`qv-subbtn ${achSub === 'ach' ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setAchSub('ach');
              }}
            >
              🏅 Thành Tựu Ngư Thủ ({FISHING_ACHIEVEMENTS.length})
              {achReadyCount > 0 && <em className="qv-tab-badge qv-num">{achReadyCount}</em>}
            </button>
            <button
              type="button"
              className={`qv-subbtn ${achSub === 'passport' ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setAchSub('passport');
              }}
            >
              🗺️ Hộ Chiếu 6 Thế Giới ({totalDiscovered}/{ALL_FISH_SPECIES.length})
              {passportReadyCount > 0 && <em className="qv-tab-badge qv-num">{passportReadyCount}</em>}
            </button>
          </div>

          {achSub === 'ach' ? (
            <FishingAchievementsView />
          ) : (
            <ExplorerPassportView
              discoveredSet={discoveredSet}
              totalDiscovered={totalDiscovered}
              claimedIds={passportClaimed}
              onClaim={claimPassportMilestone}
            />
          )}
        </div>
      )}

      {/* ==================== TAB 5: ⏰ QUÀ THỜI GIAN ==================== */}
      {tab === 'online' && (
        <div className="qv-body">
          <OnlineGiftsView />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 📅 ĐIỂM DANH 7 NGÀY — CHỈ TẶNG TỐI ĐA CẦN HIẾM [R], KHÔNG CÓ THẦN THOẠI
// ============================================================================

const LOGIN_DAY_META: {
  label: string;
  rarity: 'N' | 'R';
  accent: string;
  title: string;
  emoji: string;
  featured?: boolean;
}[] = [
  { label: 'Ngày 1', rarity: 'N', accent: '#94a3b8', title: 'Mồi Tôm Bạc & Vàng', emoji: '🦐' },
  { label: 'Ngày 2', rarity: 'N', accent: '#4ade80', title: 'Sáp Dưỡng Cần', emoji: '🕯️' },
  { label: 'Ngày 3', rarity: 'N', accent: '#38bdf8', title: 'Nhựa Thông & Kim Cương', emoji: '🪵' },
  { label: 'Ngày 4', rarity: 'R', accent: '#60a5fa', title: 'Sợi Carbon Gia Cường', emoji: '🧵', featured: true },
  { label: 'Ngày 5', rarity: 'R', accent: '#2dd4bf', title: 'Dầu Thủy Lực & Sò Biển', emoji: '🛢️' },
  { label: 'Ngày 6', rarity: 'R', accent: '#f59e0b', title: 'Bộ Sửa Cần & Sò Biển', emoji: '🧰', featured: true },
  { label: 'Ngày 7', rarity: 'R', accent: '#a78bfa', title: 'Rương Ra Khơi Ngày 7', emoji: '💍', featured: true },
];

export function LoginCalendar({
  onClaimed,
  compact = false,
}: {
  onClaimed?: () => void;
  compact?: boolean;
}) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const act = useGame((s) => s.act);
  const s = loginState(g, now);
  const claimedCount = Math.max(0, s.doneUpTo + 1);
  const streakPct = Math.min(100, Math.round((claimedCount / 7) * 100));
  const catchesNeeded = Math.max(0, s.catchReq - s.catchesToday);

  const handleClaim = () => {
    if (!s.canClaim) return;
    const claimingIdx = s.nextIndex;
    if (act((state, t) => claimLogin(state, t))) {
      if (claimingIdx === 6) sfx.levelUp();
      else sfx.coin();
      useGame.getState().saveNow();
      onClaimed?.();
    }
  };

  const day7 = LOGIN_REWARDS[6];
  const day7Done = 6 <= s.doneUpTo;
  const day7Today = s.nextIndex === 6 && s.canClaim;

  return (
    <div className={`qvl-wrap ${compact ? 'is-compact' : ''}`}>
      <style>{LOGIN_CALENDAR_CSS}</style>

      <div className="qvl-split">
        {/* LEFT: DAYS 1-6 */}
        <div className="qvl-left">
          <div className="qvl-head">
            <div>
              <span className="qvl-kicker">✦ ĐÓNG DẤU RA KHƠI 7 NGÀY · YÊU CẦU CÂU {s.catchReq} CÁ/NGÀY</span>
              <h2>
                📅 Điểm Danh Ra Khơi ({Math.min(s.catchesToday, s.catchReq)}/{s.catchReq} 🐟 hôm nay)
              </h2>
            </div>

            <div className="qvl-dots" aria-label={`Chuỗi ${claimedCount}/7 ngày`}>
              {LOGIN_REWARDS.map((_, idx) => {
                const done = idx <= s.doneUpTo;
                const today = idx === s.nextIndex && s.canClaim;
                return (
                  <span
                    key={idx}
                    className={`qvl-dot ${done ? 'done' : today ? 'today' : ''} ${idx === 6 ? 'd7' : ''}`}
                    title={`Ngày ${idx + 1}`}
                  >
                    {done ? '✓' : idx === 6 ? '★' : idx + 1}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="qvl-grid-6">
            {LOGIN_REWARDS.slice(0, 6).map((r, i) => {
              const done = i <= s.doneUpTo;
              const today = i === s.nextIndex && s.canClaim;
              const meta = LOGIN_DAY_META[i];
              const firstBaitId = Object.keys(r.items ?? {})[0];

              return (
                <div
                  key={i}
                  onClick={today ? handleClaim : undefined}
                  style={{ ['--qvl-c' as string]: meta.accent } as CSSProperties}
                  className={`qvl-day ${done ? 'is-done' : today ? 'is-today' : 'is-lock'} ${meta.featured ? 'is-feat' : ''}`}
                >
                  <div className="qvl-day-top">
                    <span className="qvl-day-lbl">{meta.label}</span>
                    <span className="qvl-rar" style={{ color: RARITY_COLOR[meta.rarity] }}>
                      {meta.rarity === 'R' ? 'HIẾM [R]' : 'THƯỜNG'}
                    </span>
                  </div>

                  <div className="qvl-vis">
                    {r.bobber ? (
                      <BobberVisual bobberId={r.bobber} size={compact ? 42 : 48} animated={!done} />
                    ) : r.reel ? (
                      <ReelVisual reelId={r.reel} size={compact ? 44 : 50} />
                    ) : firstBaitId ? (
                      <BaitVisual baitId={firstBaitId} size={compact ? 40 : 44} />
                    ) : (
                      <span className="qvl-emoji">{meta.emoji}</span>
                    )}
                  </div>

                  <div className="qvl-title">{meta.title}</div>

                  <div className="qvl-loot-mini">
                    <RewardPills reward={{ ...r, bobber: undefined, reel: undefined }} compact />
                  </div>

                  <div className="qvl-foot">
                    {done ? (
                      <span className="qvl-tag done">✓ Đã nhận</span>
                    ) : today ? (
                      <button
                        type="button"
                        className="qvl-claim-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClaim();
                        }}
                      >
                        ✨ Nhận Ngay
                      </button>
                    ) : (
                      <span className="qvl-tag lock">🔒 {meta.label}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: DAY 7 MASTERY CHEST SPOTLIGHT */}
        <aside className={`qvl-day7 ${day7Done ? 'is-done' : day7Today ? 'is-today' : ''}`}>
          <div className="qvl-d7-beam" aria-hidden="true" />
          <div className="qvl-d7-top">
            <span className="qvl-d7-ribbon">★ MỐC NGÀY 7 · RƯƠNG RA KHƠI</span>
            <span className={`qvl-d7-state ${day7Done ? 'done' : day7Today ? 'ready' : ''}`}>
              {day7Done ? '✓ Đã nhận' : day7Today ? '✨ Sẵn sàng' : `Còn ${Math.max(1, 7 - claimedCount)} ngày`}
            </span>
          </div>

          <div className="qvl-d7-rod-stage">
            <div className="qvl-d7-glow" aria-hidden="true" />
            <div style={{ fontSize: 54, lineHeight: 1, filter: 'drop-shadow(0 8px 20px rgba(56,189,248,0.45))' }}>
              💍
            </div>
            <div className="qvl-d7-cap">
              <span className="qvl-d7-rar">CHUỖI 7 NGÀY RA KHƠI</span>
              <h3>Khoen Titan &amp; Vật Liệu Cao Cấp</h3>
              <p>Câu đủ {s.catchReq} cá mỗi ngày để đóng dấu — tích lũy vật liệu cải tiến cần tại Xưởng Cần.</p>
            </div>
          </div>

          <div className="qvl-d7-bonus">
            <span className="qvl-d7-bonus-lbl">Phần thưởng Ngày 7:</span>
            <RewardPills reward={day7} />
          </div>

          <div className="qvl-d7-prog">
            <div className="qvl-d7-prog-row qv-num">
              <span>Tiến độ chuỗi: <b>{claimedCount}/7 ngày</b></span>
              <em>{streakPct}%</em>
            </div>
            <div className="qvl-d7-bar">
              <div style={{ width: `${streakPct}%` }} />
            </div>
          </div>

          <button
            type="button"
            className={`qvl-master-btn ${s.canClaim ? 'is-ready' : 'is-done'}`}
            disabled={!s.canClaim}
            onClick={handleClaim}
          >
            {s.canClaim
              ? day7Today
                ? '★ NHẬN RƯƠNG RA KHƠI NGÀY 7!'
                : `✨ ĐÓNG DẤU NGÀY ${s.nextIndex + 1} NGAY`
              : !s.notClaimedToday
                ? day7Done
                  ? '✓ Đã hoàn tất chuỗi 7 ngày!'
                  : `✓ Hôm nay đã điểm danh (${claimedCount}/7)`
                : `🎣 Câu thêm ${catchesNeeded} cá hôm nay (${s.catchesToday}/${s.catchReq})`}
          </button>
        </aside>
      </div>
    </div>
  );
}

export function LoginModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="📅 Điểm Danh 7 Ngày" onClose={onClose} className="qvl-modal-sheet">
      <LoginCalendar onClaimed={onClose} compact />
    </Modal>
  );
}

// ============================================================================
// 🏅 THÀNH TỰU NGƯ THỦ (10 THÀNH TỰU · 4 BẬC · THƯỞNG KIM CƯƠNG + VẬT LIỆU NHỎ)
// ============================================================================

function FishingAchievementsView() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);

  const list = useMemo(
    () =>
      [...FISHING_ACHIEVEMENTS].sort((a, b) => {
        const ra = Number(achClaimable(g, a.id));
        const rb = Number(achClaimable(g, b.id));
        if (ra !== rb) return rb - ra;
        const da = achNextTier(g, a.id) < 0 ? 1 : 0;
        const db = achNextTier(g, b.id) < 0 ? 1 : 0;
        return da - db;
      }),
    [g],
  );

  const totalStars = FISHING_ACHIEVEMENTS.length * ACH_TIERS.length;
  const earnedStars = FISHING_ACHIEVEMENTS.reduce((sum, a) => sum + (g.achievements[a.id] ?? 0), 0);

  return (
    <section className="qv-box">
      <div className="qv-box-head">
        <div className="qv-box-title">
          <span className="qv-pill gold">🏅 VINH DANH NGƯ THỦ</span>
          <h2>10 Thành Tựu 4 Bậc Sao (Thưởng 💎 + Vật Liệu Nâng Cấp)</h2>
        </div>
        <span className="qv-clock qv-num">⭐ {earnedStars}/{totalStars} bậc</span>
      </div>

      <div className="qv-quest-grid">
        {list.map((a) => {
          const t = achNextTier(g, a.id);
          const val = a.stat(g);
          const done = t < 0;
          const goal = done ? a.goals[3] : a.goals[t];
          const ready = achClaimable(g, a.id);
          const pct = Math.min(100, Math.round((Math.min(val, goal) / Math.max(1, goal)) * 100));
          const tierCount = g.achievements[a.id] ?? 0;
          const curTier = done ? ACH_TIERS[3] : ACH_TIERS[t];

          return (
            <article key={a.id} className={`qv-qcard ${done ? 'is-claimed' : ready ? 'is-ready' : ''}`}>
              <div className="qv-q-head">
                <span className="qv-q-ico">{a.emoji}</span>
                <div className="qv-q-main">
                  <div className="qv-q-meta">
                    <div className="qva-stars">
                      {ACH_TIERS.map((tt, idx) => (
                        <span
                          key={tt.name}
                          className={`qva-star ${idx < tierCount ? 'on' : idx === t && ready ? 'next' : ''}`}
                          title={`${tt.name}: ${fmt(a.goals[idx])} (+${tt.gems}💎 · ${tt.bonusLabel})`}
                        >
                          {tt.emoji}
                        </span>
                      ))}
                    </div>
                    <span className="qv-q-wk-tag">🏷️ « {a.title} »</span>
                  </div>
                  <h3>{a.name}</h3>
                  <p className="qv-q-hint">{a.desc.replace('{n}', fmt(goal))}</p>
                </div>
              </div>

              <div className="qv-q-prog-row">
                <div className="qv-mini-bar">
                  <div
                    className={`qv-mini-fill ${done ? 'green' : ready ? 'gold' : 'cyan'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <b className="qv-q-count qv-num">
                  {fmt(Math.min(val, goal))} / {fmt(goal)}
                </b>
              </div>

              <div className="qv-q-foot">
                <div className="qv-q-reward-wrap">
                  <span className="qv-rw-label">Bậc {curTier.name}:</span>
                  <RewardPills reward={{ gems: curTier.gems, ...curTier.bonus }} compact />
                </div>

                <div className="qv-q-act">
                  {done ? (
                    <span className="qv-status done">✓ Kim Cương</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="qv-btn-gold is-sm"
                      onClick={() => {
                        if (act((st) => claimAchievement(st, a.id))) {
                          sfx.levelUp();
                          useGame.getState().saveNow();
                        }
                      }}
                    >
                      ✨ Nhận
                    </button>
                  ) : (
                    <span className="qv-status lock qv-num">{pct}%</span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

// ============================================================================
// 🗺️ HỘ CHIẾU 6 THẾ GIỚI (GỌN SẠCH — KHÔNG QUÁ TẢI)
// ============================================================================

function ExplorerPassportView({
  discoveredSet,
  totalDiscovered,
  claimedIds,
  onClaim,
}: {
  discoveredSet: Set<string>;
  totalDiscovered: number;
  claimedIds: string[];
  onClaim: (m: PassportMilestoneDef) => void;
}) {
  const totalSpecies = ALL_FISH_SPECIES.length;
  const totalPct = totalSpecies > 0 ? Math.round((totalDiscovered / totalSpecies) * 100) : 0;

  const worldSummaries = useMemo(() => {
    const speciesByZone = new Map<number, FishSpeciesDef[]>();
    for (const sp of ALL_FISH_SPECIES) {
      const arr = speciesByZone.get(sp.zoneId) ?? [];
      arr.push(sp);
      speciesByZone.set(sp.zoneId, arr);
    }
    const zonesByMap = new Map<string, FishingZoneDef[]>();
    for (const z of FISHING_ZONES) {
      const arr = zonesByMap.get(z.mapId) ?? [];
      arr.push(z);
      zonesByMap.set(z.mapId, arr);
    }
    const list: { mapId: string; name: string; emoji: string; accent: string; tag: string; total: number; discovered: number }[] = [];
    for (const [mapId, zones] of zonesByMap.entries()) {
      const meta = KNOWN_WORLD_META[mapId] ?? { name: mapId, emoji: '🗺️', accent: '#38bdf8', tag: `${zones.length} Vùng` };
      let total = 0;
      let discovered = 0;
      for (const zone of zones) {
        const spList = speciesByZone.get(zone.id) ?? [];
        total += spList.length;
        discovered += spList.filter((s) => discoveredSet.has(s.id)).length;
      }
      list.push({ mapId, ...meta, total, discovered });
    }
    return list;
  }, [discoveredSet]);

  return (
    <div className="qvp-stack">
      <section className="qv-box">
        <div className="qv-box-head">
          <div className="qv-box-title">
            <span className="qv-pill cyan">🗺️ TIẾN ĐỘ 6 THẾ GIỚI</span>
            <h2>Đã khám phá {totalDiscovered}/{totalSpecies} loài cá ({totalPct}%)</h2>
          </div>
          <div className="qv-head-actions">
            <button type="button" className="qv-btn-ghost is-xs" onClick={() => { sfx.open(); bus.emit('panel', 'fishbag'); }}>
              📖 Cẩm Nang
            </button>
            <button type="button" className="qv-btn-ghost is-xs" onClick={() => { sfx.open(); bus.emit('panel', 'map'); }}>
              🗺️ Hải Đồ
            </button>
          </div>
        </div>

        <div className="qvp-worlds-grid">
          {worldSummaries.map((w) => {
            const pct = w.total > 0 ? Math.round((w.discovered / w.total) * 100) : 0;
            return (
              <div key={w.mapId} className="qvp-wcard" style={{ ['--wc' as string]: w.accent } as CSSProperties}>
                <div className="qvp-w-top">
                  <span>{w.emoji} <b>{w.name}</b></span>
                  <em className="qv-num">{w.discovered}/{w.total}</em>
                </div>
                <div className="qv-mini-bar">
                  <div className="qv-mini-fill" style={{ width: `${pct}%`, background: w.accent }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="qv-box">
        <div className="qv-box-head">
          <div className="qv-box-title">
            <span className="qv-pill gold">🎁 6 MỐC THƯỞNG SƯU TẦM</span>
            <h2>Mở loài cá mới để nhận vật liệu cải tiến, cổ vật &amp; tài nguyên</h2>
          </div>
        </div>

        <div className="qvp-miles-grid">
          {PASSPORT_MILESTONES.map((m) => {
            const claimed = claimedIds.includes(m.id);
            const ready = !claimed && totalDiscovered >= m.target;
            const cur = Math.min(totalDiscovered, m.target);
            const pct = Math.min(100, Math.round((cur / m.target) * 100));
            const cosDef = m.reward.cosmetic ? COSMETIC_BY_ID[m.reward.cosmetic] : undefined;

            return (
              <article key={m.id} className={`qvp-mcard ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''}`}>
                <div className="qvp-m-top">
                  <span className="qvp-m-badge">{m.badge}</span>
                  <div className="qvp-m-title">
                    <b>{m.title}</b>
                    <small>{m.subtitle}</small>
                  </div>
                  <span className="qvp-m-req qv-num">{m.target} 🐟</span>
                </div>

                {(m.reward.bobber || cosDef) && (
                  <div className="qvp-m-vis">
                    {m.reward.bobber && <BobberVisual bobberId={m.reward.bobber} size={36} animated={!claimed} />}
                    {cosDef && <CosmeticIcon kind={cosDef.kind} id={cosDef.id} size={36} />}
                    <span>{m.featuredLabel}</span>
                  </div>
                )}

                <RewardPills reward={m.reward} compact />

                <div className="qv-q-prog-row">
                  <div className="qv-mini-bar">
                    <div className={`qv-mini-fill ${claimed ? 'green' : ready ? 'gold' : 'cyan'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <b className="qv-q-count qv-num">{cur}/{m.target}</b>
                </div>

                {claimed ? (
                  <span className="qv-status done">✓ Đã Nhận</span>
                ) : ready ? (
                  <button type="button" className="qv-btn-gold is-xs is-full" onClick={() => onClaim(m)}>
                    🎁 Nhận Mốc {m.target} Loài
                  </button>
                ) : (
                  <span className="qv-status lock qv-num">Thiếu {m.target - totalDiscovered} loài</span>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 🎣 MỐC CÂU CÁ TRONG NGÀY (THAY QUÀ TREO MÁY AFK — CÂU ĐỦ CÁ MỚI NHẬN THƯỞNG)
// ============================================================================

function OnlineGiftsView() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const act = useGame((s) => s.act);
  const catchesToday = dailyCatchesToday(g, now);
  const maxCatches = ONLINE_GIFTS[ONLINE_GIFTS.length - 1].catches;
  const totalPct = Math.min(100, Math.round((catchesToday / Math.max(1, maxCatches)) * 100));

  return (
    <div className="qvp-stack">
      <section className="qv-box">
        <div className="qv-box-head">
          <div className="qv-box-title">
            <span className="qv-pill gold">🎣 MỐC CÂU CÁ TRONG NGÀY</span>
            <h2>Câu đủ mốc cá thực tế mỗi ngày nhận vật liệu &amp; Xu Sự Kiện</h2>
          </div>
          <span className="qv-clock qv-num">🐟 Đã câu {catchesToday}/{maxCatches} cá hôm nay</span>
        </div>

        <div className="qv-prog-track">
          <div className="qv-prog-fill gold" style={{ width: `${totalPct}%` }} />
        </div>

        <div className="qvo-grid">
          {ONLINE_GIFTS.map((x, i) => {
            const claimed = g.online.claimed.includes(i);
            const ready = onlineGiftReady(g, i, now);
            const rw = onlineGiftReward(g, i);
            const pct = Math.min(100, Math.round((catchesToday / Math.max(1, x.catches)) * 100));
            const remFish = Math.max(0, x.catches - catchesToday);

            return (
              <article key={x.catches} className={`qvo-card ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''}`}>
                <div className="qvo-top">
                  <span className="qvo-min qv-num">🐟 {x.catches} Cá</span>
                  <span className="qvo-lbl">{x.label}</span>
                </div>

                <RewardPills reward={rw} />

                <div className="qv-mini-bar">
                  <div className={`qv-mini-fill ${claimed ? 'green' : ready ? 'gold' : 'cyan'}`} style={{ width: `${pct}%` }} />
                </div>

                <div className="qvo-foot">
                  {claimed ? (
                    <span className="qv-status done">✓ Đã Nhận</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="qv-btn-gold is-sm is-full"
                      onClick={() => {
                        if (act((st, t) => claimOnlineGift(st, i, t))) {
                          sfx.levelUp();
                          useGame.getState().saveNow();
                        }
                      }}
                    >
                      🎁 Nhận Mốc {x.catches} Cá
                    </button>
                  ) : (
                    <span className="qv-status lock qv-num">Thiếu {remFish} cá</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 🎨 STYLES — GỌN SẠCH, SANG TRỌNG, DỄ ĐỌC 100%
// ============================================================================

const LOGIN_CALENDAR_CSS = `
.sheet.modal.qvl-modal-sheet {
  width: min(1020px, 94vw);
  max-width: min(1020px, 94vw);
}
.qvl-modal-head-note {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 14px;
  margin-bottom: 12px;
  border-radius: 12px;
  background: linear-gradient(120deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(56, 189, 248, 0.34);
}
.qvl-modal-head-note span {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #7dd3fc;
}
.qvl-modal-head-note b {
  font-size: 13px;
  color: #f8fafc;
}
.qvl-wrap {
  color: #e2e8f0;
  font-family: var(--font-ui, 'Be Vietnam Pro', sans-serif);
}
.qvl-split {
  display: grid;
  grid-template-columns: minmax(0, 1.38fr) minmax(0, 1fr);
  gap: 14px;
  align-items: stretch;
}
.qvl-left {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.qvl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.qvl-kicker {
  display: inline-block;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: #38bdf8;
  margin-bottom: 2px;
}
.qvl-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 900;
  color: #f8fafc;
}
.qvl-dots {
  display: flex;
  align-items: center;
  gap: 5px;
}
.qvl-dot {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #64748b;
}
.qvl-dot.done {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.65);
  color: #6ee7b7;
}
.qvl-dot.today {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  border-color: #fef08a;
  color: #1c1917;
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.55);
}
.qvl-dot.d7:not(.done):not(.today) {
  border-color: rgba(56, 189, 248, 0.5);
  color: #38bdf8;
}
.qvl-grid-6 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  flex: 1;
}
.qvl-day {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 9px;
  border-radius: 14px;
  background: linear-gradient(165deg, rgba(15, 23, 42, 0.92), rgba(7, 13, 28, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.18);
  transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.qvl-day.is-feat {
  border-color: color-mix(in srgb, var(--qvl-c, #38bdf8) 46%, transparent);
}
.qvl-day.is-today {
  cursor: pointer;
  border-color: #fbbf24;
  background: linear-gradient(165deg, rgba(251, 191, 36, 0.14), rgba(10, 18, 36, 0.96));
  box-shadow: 0 0 0 1px rgba(254, 240, 138, 0.4), 0 8px 22px rgba(245, 158, 11, 0.24);
}
.qvl-day.is-today:hover { transform: translateY(-2px); }
.qvl-day.is-done { opacity: 0.62; }
.qvl-day-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  font-weight: 900;
}
.qvl-day-lbl {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.14);
  color: #e2e8f0;
}
.qvl-rar { letter-spacing: 0.04em; }
.qvl-vis {
  height: 50px;
  display: grid;
  place-items: center;
}
.qvl-emoji { font-size: 30px; line-height: 1; }
.qvl-title {
  font-size: 11.5px;
  font-weight: 800;
  color: #f8fafc;
  text-align: center;
  line-height: 1.25;
}
.qvl-loot-mini {
  width: 100%;
  display: flex;
  justify-content: center;
}
.qvl-loot-mini .qv-rw-pills { justify-content: center; }
.qvl-wrap .qv-rw-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.qvl-wrap .qv-rw-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 7px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
  white-space: nowrap;
}
.qvl-wrap .qv-rw-pills.is-compact .qv-rw-chip {
  padding: 2px 6px;
  font-size: 11px;
}
.qvl-wrap .qv-rw-chip i { font-style: normal; font-size: 12px; line-height: 1; }
.qvl-wrap .qv-rw-chip b { font-weight: 800; }
.qvl-wrap .qv-rw-chip.tone-gold { color: #fde047; border-color: rgba(250, 204, 21, 0.34); background: rgba(250, 204, 21, 0.1); }
.qvl-wrap .qv-rw-chip.tone-gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.34); background: rgba(56, 189, 248, 0.1); }
.qvl-wrap .qv-rw-chip.tone-mat { color: #fed7aa; border-color: rgba(251, 146, 60, 0.34); background: rgba(251, 146, 60, 0.1); }
.qvl-wrap .qv-rw-chip.tone-shell { color: #5eead4; border-color: rgba(45, 212, 191, 0.34); background: rgba(45, 212, 191, 0.1); }
.qvl-wrap .qv-rw-chip.tone-token { color: #f0abfc; border-color: rgba(217, 70, 239, 0.34); background: rgba(217, 70, 239, 0.1); }
.qvl-wrap .qv-rw-chip.tone-relic { color: #ddd6fe; border-color: rgba(167, 139, 250, 0.38); background: rgba(167, 139, 250, 0.12); }
.qvl-wrap .qv-rw-chip.tone-gear { color: #bae6fd; border-color: rgba(56, 189, 248, 0.45); background: rgba(14, 165, 233, 0.16); }
.qvl-wrap .qv-rw-chip.tone-bait { color: #a7f3d0; border-color: rgba(52, 211, 153, 0.32); background: rgba(16, 185, 129, 0.1); }
.qvl-foot {
  margin-top: auto;
  width: 100%;
  padding-top: 4px;
}
.qvl-tag {
  display: block;
  width: 100%;
  text-align: center;
  padding: 5px 6px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 800;
}
.qvl-tag.done {
  background: rgba(16, 185, 129, 0.15);
  color: #6ee7b7;
  border: 1px solid rgba(52, 211, 153, 0.3);
}
.qvl-tag.lock {
  background: rgba(15, 23, 42, 0.72);
  color: #64748b;
  border: 1px solid rgba(148, 163, 184, 0.14);
}
.qvl-claim-sm {
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: 9px;
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #1c1917;
  font-size: 11px;
  font-weight: 900;
  cursor: pointer;
}

/* DAY 7 RARE ROD SPOTLIGHT */
.qvl-day7 {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 15px 16px;
  border-radius: 16px;
  background: radial-gradient(ellipse at 50% 10%, rgba(56, 189, 248, 0.22), rgba(9, 17, 36, 0.98) 65%);
  border: 1.5px solid rgba(56, 189, 248, 0.45);
  box-shadow: 0 12px 32px rgba(2, 6, 23, 0.5), inset 0 1px 0 rgba(186, 230, 253, 0.22);
}
.qvl-day7.is-today {
  border-color: #fbbf24;
  box-shadow: 0 0 28px rgba(251, 191, 36, 0.28);
}
.qvl-d7-beam {
  position: absolute;
  top: -40px;
  left: 50%;
  transform: translateX(-50%);
  width: 240px;
  height: 120px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.34), transparent 72%);
  pointer-events: none;
}
.qvl-d7-top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.qvl-d7-ribbon {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.18);
  border: 1px solid rgba(125, 211, 252, 0.45);
  color: #bae6fd;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.05em;
}
.qvl-d7-state {
  font-size: 11px;
  font-weight: 800;
  color: #94a3b8;
}
.qvl-d7-state.ready { color: #fde047; }
.qvl-d7-state.done { color: #6ee7b7; }
.qvl-d7-rod-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 12px;
  border-radius: 14px;
  background: rgba(4, 10, 24, 0.72);
  border: 1px solid rgba(125, 211, 252, 0.22);
  text-align: center;
}
.qvl-d7-glow {
  position: absolute;
  width: 160px;
  height: 60px;
  top: 16px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(125, 211, 252, 0.28), transparent 72%);
  pointer-events: none;
}
.qvl-d7-rar {
  display: inline-block;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #38bdf8;
}
.qvl-d7-cap h3 {
  margin: 2px 0 3px;
  font-size: 15.5px;
  font-weight: 900;
  color: #f8fafc;
}
.qvl-d7-cap p {
  margin: 0;
  font-size: 11.5px;
  color: #94a3b8;
  line-height: 1.4;
}
.qvl-d7-bonus {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.qvl-d7-bonus-lbl {
  font-size: 10.5px;
  font-weight: 800;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.qvl-d7-prog {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.qvl-d7-prog-row {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #cbd5e1;
}
.qvl-d7-prog-row em {
  font-style: normal;
  font-weight: 900;
  color: #38bdf8;
}
.qvl-d7-bar {
  height: 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.qvl-d7-bar > div {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #0ea5e9, #38bdf8, #bae6fd);
  transition: width 0.3s ease;
}
.qvl-master-btn {
  width: 100%;
  padding: 11px 14px;
  border-radius: 12px;
  border: none;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.16s ease;
}
.qvl-master-btn.is-ready {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #1c1917;
  box-shadow: 0 6px 20px rgba(245, 158, 11, 0.35);
}
.qvl-master-btn.is-ready:hover { transform: translateY(-1px); filter: brightness(1.06); }
.qvl-master-btn.is-done {
  background: rgba(30, 41, 59, 0.85);
  color: #94a3b8;
  border: 1px solid rgba(148, 163, 184, 0.2);
  cursor: default;
}
.qvl-mythic-note {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 11px;
  background: linear-gradient(120deg, rgba(236, 72, 153, 0.12), rgba(88, 28, 135, 0.18));
  border: 1px solid rgba(244, 114, 182, 0.3);
}
.qvl-mythic-note > span { font-size: 18px; flex-shrink: 0; }
.qvl-mythic-note > div {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.qvl-mythic-note b { font-size: 11.5px; color: #fbcfe8; }
.qvl-mythic-note small { font-size: 10.5px; color: #cbd5e1; line-height: 1.3; }
.qvl-go-ev {
  flex-shrink: 0;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(244, 114, 182, 0.5);
  background: rgba(236, 72, 153, 0.22);
  color: #fdf2f8;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}
.qvl-go-ev:hover { background: rgba(236, 72, 153, 0.36); }

@media (max-width: 860px) {
  .qvl-split { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
  .qvl-grid-6 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

const QUESTS_VIEW_CSS = `
.qv-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #e2e8f0;
  font-family: var(--font-ui, 'Be Vietnam Pro', sans-serif);
}
.qv-root * { box-sizing: border-box; }
.qv-num { font-variant-numeric: tabular-nums; }

/* HEADER */
.qv-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-radius: 16px;
  background: linear-gradient(125deg, rgba(15, 28, 56, 0.95), rgba(8, 15, 32, 0.96));
  border: 1px solid rgba(250, 204, 21, 0.26);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.36);
}
.qv-head-left {
  display: flex;
  align-items: center;
  gap: 11px;
}
.qv-head-icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 22px;
  background: linear-gradient(145deg, rgba(251, 191, 36, 0.22), rgba(14, 165, 233, 0.14));
  border: 1px solid rgba(251, 191, 36, 0.42);
}
.qv-head-left h1 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 900;
  letter-spacing: 0.02em;
  background: linear-gradient(90deg, #ffffff, #fef08a);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.qv-head-left p {
  margin: 2px 0 0;
  font-size: 12px;
  color: #94a3b8;
}
.qv-head-left p b { color: #e2e8f0; }
.qv-head-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.qv-wallet {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.qv-wchip {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.qv-wchip.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.32); }
.qv-wchip.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.32); }
.qv-wchip.shell { color: #5eead4; border-color: rgba(45, 212, 191, 0.3); }
.qv-wchip.token { color: #f0abfc; border-color: rgba(217, 70, 239, 0.32); }
.qv-ev-link {
  padding: 7px 13px;
  border-radius: 10px;
  border: 1px solid rgba(251, 191, 36, 0.5);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.24), rgba(236, 72, 153, 0.2));
  color: #fef3c7;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.15s ease;
}
.qv-ev-link:hover { transform: translateY(-1px); filter: brightness(1.12); }

/* 5 TABS */
.qv-tabs {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
}
.qv-tab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 10px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(11, 19, 38, 0.85);
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.15s ease;
}
.qv-tab:hover {
  color: #f1f5f9;
  border-color: rgba(148, 163, 184, 0.35);
}
.qv-tab.is-on {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.2), rgba(14, 165, 233, 0.16));
  border-color: rgba(250, 204, 21, 0.65);
  color: #fef9c3;
  box-shadow: 0 4px 16px rgba(245, 158, 11, 0.18);
}
.qv-tab-badge {
  font-style: normal;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f97316, #ef4444);
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 900;
  display: inline-grid;
  place-items: center;
}

/* BODY & BOX */
.qv-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.qv-box {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px 15px;
  border-radius: 16px;
  background: linear-gradient(170deg, rgba(12, 21, 42, 0.94), rgba(7, 13, 27, 0.97));
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.qv-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.qv-box-title {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}
.qv-box-title h2 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 800;
  color: #f8fafc;
}
.qv-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.qv-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.06em;
}
.qv-pill.gold { background: rgba(251, 191, 36, 0.16); color: #fde047; border: 1px solid rgba(251, 191, 36, 0.42); }
.qv-pill.cyan { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.4); }
.qv-pill.violet { background: rgba(167, 139, 250, 0.16); color: #ddd6fe; border: 1px solid rgba(167, 139, 250, 0.42); }
.qv-pill.mythic { background: rgba(236, 72, 153, 0.2); color: #fbcfe8; border: 1px solid rgba(244, 114, 182, 0.48); }
.qv-clock {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

/* NUDGE */
.qv-nudge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 13px;
  background: linear-gradient(110deg, rgba(245, 158, 11, 0.18), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(251, 191, 36, 0.45);
}
.qv-nudge-txt {
  display: flex;
  align-items: center;
  gap: 9px;
}
.qv-nudge-txt > span { font-size: 20px; }
.qv-nudge-txt b { display: block; font-size: 12.5px; color: #fef08a; }
.qv-nudge-txt small { font-size: 11.5px; color: #cbd5e1; }

/* PROGRESS */
.qv-prog-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.16);
  overflow: hidden;
}
.qv-prog-fill {
  height: 100%;
  border-radius: inherit;
  transition: width 0.3s ease;
}
.qv-prog-fill.gold { background: linear-gradient(90deg, #f59e0b, #fde047); }
.qv-prog-fill.violet { background: linear-gradient(90deg, #8b5cf6, #38bdf8); }

/* CHEST STRIP */
.qv-chests-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.qv-chests-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.qv-chest-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 11px;
  border-radius: 13px;
  background: rgba(7, 13, 28, 0.86);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.qv-chest-card.is-final {
  border-color: rgba(251, 191, 36, 0.36);
  background: linear-gradient(155deg, rgba(251, 191, 36, 0.08), rgba(7, 13, 28, 0.94));
}
.qv-chest-card.is-ready {
  border-color: #fbbf24;
  box-shadow: 0 0 18px rgba(251, 191, 36, 0.22);
}
.qv-chest-card.is-claimed { opacity: 0.56; }
.qv-ch-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.qv-ch-pts {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.14);
  color: #fde047;
  font-size: 11px;
  font-weight: 900;
}
.qv-ch-name {
  font-size: 11.5px;
  font-weight: 800;
  color: #cbd5e1;
}
.qv-ch-foot { margin-top: auto; }

/* REWARD PILLS */
.qv-rw-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.qv-rw-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 7px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
  white-space: nowrap;
}
.qv-rw-pills.is-compact .qv-rw-chip {
  padding: 2px 6px;
  font-size: 11px;
}
.qv-rw-chip i { font-style: normal; font-size: 12px; line-height: 1; }
.qv-rw-chip b { font-weight: 800; }
.qv-rw-chip.tone-gold { color: #fde047; border-color: rgba(250, 204, 21, 0.34); background: rgba(250, 204, 21, 0.1); }
.qv-rw-chip.tone-gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.34); background: rgba(56, 189, 248, 0.1); }
.qv-rw-chip.tone-mat { color: #fed7aa; border-color: rgba(251, 146, 60, 0.34); background: rgba(251, 146, 60, 0.1); }
.qv-rw-chip.tone-shell { color: #5eead4; border-color: rgba(45, 212, 191, 0.34); background: rgba(45, 212, 191, 0.1); }
.qv-rw-chip.tone-token { color: #f0abfc; border-color: rgba(217, 70, 239, 0.34); background: rgba(217, 70, 239, 0.1); }
.qv-rw-chip.tone-relic { color: #ddd6fe; border-color: rgba(167, 139, 250, 0.38); background: rgba(167, 139, 250, 0.12); }
.qv-rw-chip.tone-gear { color: #bae6fd; border-color: rgba(56, 189, 248, 0.45); background: rgba(14, 165, 233, 0.16); }
.qv-rw-chip.tone-bait { color: #a7f3d0; border-color: rgba(52, 211, 153, 0.32); background: rgba(16, 185, 129, 0.1); }

/* QUEST CARDS (2-COL GRID) */
.qv-quest-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.qv-qcard {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 13px;
  border-radius: 14px;
  background: rgba(8, 15, 31, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.16);
  transition: border-color 0.15s ease, transform 0.14s ease;
}
.qv-qcard.is-ready {
  border-color: rgba(251, 191, 36, 0.72);
  background: linear-gradient(150deg, rgba(251, 191, 36, 0.12), rgba(8, 15, 31, 0.94));
  box-shadow: 0 6px 20px rgba(245, 158, 11, 0.16);
}
.qv-qcard.is-claimed { opacity: 0.54; }
.qv-q-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.qv-q-ico {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  font-size: 19px;
  flex-shrink: 0;
  background: rgba(15, 23, 42, 0.95);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.qv-q-main { flex: 1; min-width: 0; }
.qv-q-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 3px;
}
.qv-q-cat {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 900;
}
.qv-q-pts {
  font-size: 11px;
  font-weight: 900;
  color: #fde047;
}
.qv-q-wk-tag {
  font-size: 10.5px;
  font-weight: 700;
  color: #a78bfa;
}
.qv-q-main h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.3;
}
.qv-q-hint {
  margin: 2px 0 0;
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.3;
}
.qv-q-prog-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.qv-mini-bar {
  flex: 0 0 auto;
  width: 100%;
  height: 6px;
  min-height: 6px;
  max-height: 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.9);
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.14);
}
.qv-q-prog-row .qv-mini-bar {
  flex: 1;
  width: auto;
}
.qv-mini-fill {
  height: 100%;
  border-radius: inherit;
  transition: width 0.25s ease;
}
.qv-mini-fill.cyan { background: linear-gradient(90deg, #0ea5e9, #38bdf8); }
.qv-mini-fill.gold { background: linear-gradient(90deg, #f59e0b, #fde047); }
.qv-mini-fill.violet { background: linear-gradient(90deg, #8b5cf6, #c084fc); }
.qv-mini-fill.green { background: linear-gradient(90deg, #10b981, #34d399); }
.qv-q-count {
  font-size: 11.5px;
  color: #cbd5e1;
  white-space: nowrap;
}
.qv-q-foot {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 7px;
  border-top: 1px solid rgba(148, 163, 184, 0.1);
}
.qv-q-reward-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1;
}
.qv-rw-label {
  font-size: 11px;
  font-weight: 800;
  color: #64748b;
}
.qv-q-act { flex-shrink: 0; }

/* BUTTONS & STATUS */
.qv-btn-gold,
.qv-btn-violet,
.qv-btn-ghost {
  border-radius: 10px;
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.13s ease, filter 0.14s ease;
  white-space: nowrap;
}
.qv-btn-gold {
  border: none;
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  color: #1c1917;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.28);
}
.qv-btn-gold.is-crimson {
  background: linear-gradient(135deg, #f59e0b, #ec4899);
  color: #ffffff;
}
.qv-btn-violet {
  border: 1px solid rgba(192, 132, 252, 0.5);
  background: linear-gradient(135deg, #7c3aed, #db2777);
  color: #ffffff;
}
.qv-btn-ghost {
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.8);
  color: #cbd5e1;
}
.qv-btn-gold:hover,
.qv-btn-violet:hover,
.qv-btn-ghost:hover { transform: translateY(-1px); filter: brightness(1.08); }
.is-sm { padding: 7px 12px; font-size: 12px; }
.is-xs { padding: 5px 10px; font-size: 11px; }
.is-full { width: 100%; }

.qv-status {
  display: inline-block;
  text-align: center;
  padding: 5px 9px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 800;
}
.qv-status.done {
  background: rgba(16, 185, 129, 0.14);
  color: #6ee7b7;
  border: 1px solid rgba(52, 211, 153, 0.3);
}
.qv-status.lock {
  background: rgba(15, 23, 42, 0.75);
  color: #64748b;
  border: 1px solid rgba(148, 163, 184, 0.15);
}

/* ACHIEVEMENTS & PASSPORT */
.qv-subbar {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.qv-subbtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(12, 20, 40, 0.85);
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
}
.qv-subbtn.on {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.55);
  color: #e0f2fe;
}
.qva-stars { display: flex; gap: 3px; }
.qva-star { opacity: 0.26; font-size: 13px; }
.qva-star.on { opacity: 1; }
.qva-star.next { opacity: 0.9; filter: drop-shadow(0 0 6px #fbbf24); }

.qvp-stack { display: flex; flex-direction: column; gap: 12px; }
.qvp-worlds-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.qvp-wcard {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 11px;
  background: rgba(7, 13, 28, 0.84);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.qvp-w-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}
.qvp-w-top em { font-style: normal; font-weight: 800; color: var(--wc, #38bdf8); }
.qvp-miles-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.qvp-mcard {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 13px;
  background: rgba(7, 13, 28, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.qvp-mcard.is-ready { border-color: #fbbf24; box-shadow: 0 0 18px rgba(251, 191, 36, 0.2); }
.qvp-mcard.is-claimed { opacity: 0.56; }
.qvp-m-top { display: flex; align-items: center; gap: 8px; }
.qvp-m-badge { font-size: 20px; }
.qvp-m-title { flex: 1; min-width: 0; }
.qvp-m-title b { display: block; font-size: 12.5px; color: #f8fafc; }
.qvp-m-title small { font-size: 10.5px; color: #94a3b8; }
.qvp-m-req {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  color: #7dd3fc;
  font-size: 11px;
  font-weight: 900;
}
.qvp-m-vis {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.72);
  font-size: 11.5px;
  font-weight: 800;
  color: #fde68a;
}

/* ONLINE GIFTS */
.qvo-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.qvo-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(7, 13, 28, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.qvo-card.is-ready {
  border-color: #fbbf24;
  background: linear-gradient(155deg, rgba(251, 191, 36, 0.14), rgba(7, 13, 28, 0.94));
}
.qvo-card.is-claimed { opacity: 0.56; }
.qvo-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.qvo-min { font-size: 13px; font-weight: 900; color: #fde047; }
.qvo-lbl { font-size: 11px; font-weight: 700; color: #94a3b8; }
.qvo-foot { margin-top: auto; }
.qvo-promo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 15px 18px;
  border-radius: 16px;
  background: linear-gradient(125deg, rgba(88, 28, 135, 0.36), rgba(15, 23, 42, 0.96), rgba(219, 39, 119, 0.24));
  border: 1px solid rgba(244, 114, 182, 0.42);
}
.qvo-promo-copy { flex: 1; min-width: 240px; }
.qvo-promo-copy h3 { margin: 6px 0 3px; font-size: 15px; font-weight: 900; color: #fdf2f8; }
.qvo-promo-copy p { margin: 0; font-size: 12px; color: #cbd5e1; }
.qvo-promo-btns { display: flex; gap: 8px; flex-wrap: wrap; }

@media (max-width: 900px) {
  .qv-tabs { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .qv-chests-4, .qvo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .qv-quest-grid, .qvp-worlds-grid, .qvp-miles-grid, .qv-chests-3 { grid-template-columns: 1fr; }
}
@media (max-width: 540px) {
  .qv-tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .qv-chests-4, .qvo-grid { grid-template-columns: 1fr; }
}
`;
