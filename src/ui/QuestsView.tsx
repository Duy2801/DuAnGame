import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { drawCosmeticIcon } from '../art/avatar';
import { BaitVisual, BobberVisual, ReelVisual, RodVisual } from '../art/fishingVisuals';
import { ACH_TIERS, ACHIEVEMENTS } from '../game/config/achievements';
import { formatEventCountdown, getActiveLakeEvent } from '../game/config/events';
import {
  ALL_FISH_SPECIES,
  FISHING_ZONES,
  type FishSpeciesDef,
  type FishingZoneDef,
} from '../game/config/fishingZones';
import { CHESTS, DAILY_BY_ID, LOGIN_REWARDS, ONLINE_GIFTS, QUEST_GOLD } from '../game/config/meta';
import {
  BAIT_BY_ID,
  COSMETIC_BY_ID,
  RARITY_COLOR,
  ROD_BY_ID,
  type CosmeticKind,
  type RodRarity,
} from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { giveReward, rewardText } from '../game/logic/core';
import { chestReward, claimChest, claimLogin, claimQuest, loginState } from '../game/logic/meta';
import {
  achClaimable,
  achNextTier,
  claimAchievement,
  claimOnlineGift,
  onlineGiftReady,
  onlineGiftReadyCount,
  onlineGiftReward,
  wheelFree,
} from '../game/logic/rewards';
import type { GameState, Reward } from '../game/types';
import { fmt, fmtTime, nextMidnight } from '../game/utils';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { Modal } from './common';
import { LuckyWheel } from './RewardsView';

/** Chỉ giữ các thành tựu thuộc Câu Cá, Thời Trang, Kinh Tế, Cấp Độ & Điểm Danh */
export const FISHING_ACH_IDS = new Set(['fish', 'species', 'rods', 'fashion', 'gold', 'level', 'login']);

const FISHING_ACHIEVEMENTS = ACHIEVEMENTS.filter((a) => FISHING_ACH_IDS.has(a.id));

export function fishingAchClaimableCount(g: GameState): number {
  return FISHING_ACHIEVEMENTS.filter((a) => achClaimable(g, a.id)).length;
}

// ============================================================================
// 🎨 ICON CANVAS CHO CÁNH & THÚ CƯNG (Dùng trực tiếp vector từ art/avatar.ts)
// ============================================================================

function CosmeticIcon({
  kind,
  id,
  size = 48,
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
// 🗺️ HỘ CHIẾU NGƯ THỦ 6 THẾ GIỚI (MULTI-WORLD EXPLORER PASSPORT)
// ============================================================================

const PASSPORT_STORAGE_PREFIX = 'ho-thanh-binh:explorer-passport:v1:';

interface PassportMilestoneDef {
  id: string;
  target: number;
  title: string;
  badge: string;
  tier: 'N' | 'R' | 'SR' | 'SSR' | 'MYTHIC';
  subtitle: string;
  reward: Reward;
  featuredLabel: string;
}

const PASSPORT_MILESTONES: PassportMilestoneDef[] = [
  {
    id: 'passport_3',
    target: 3,
    title: 'Dấu Mộc Khởi Hành',
    badge: '🌱',
    tier: 'R',
    subtitle: 'Khởi đầu hành trình 6 đại dương',
    reward: { gold: 2500, gems: 20, items: { bait_shrimp: 10 } },
    featuredLabel: '10 🦐 Mồi Tôm Bạc',
  },
  {
    id: 'passport_10',
    target: 10,
    title: 'Hoa Tiêu Vịnh Xanh',
    badge: '🧭',
    tier: 'SR',
    subtitle: 'Phao san hô đặc trưng vùng vịnh',
    reward: { gold: 5000, gems: 45, bobber: 'bobber_starfish' },
    featuredLabel: '🎈 Phao Sao Biển [SR]',
  },
  {
    id: 'passport_25',
    target: 25,
    title: 'Nhà Hàng Hải San Hô',
    badge: '⛵',
    tier: 'SR',
    subtitle: 'Linh thú đồng hành tăng Vàng & XP',
    reward: { gold: 12000, gems: 90, cosmetic: 'pet_fox' },
    featuredLabel: '🦊 Cáo Lửa [SR]',
  },
  {
    id: 'passport_50',
    target: 50,
    title: 'Sứ Giả Cổ Trấn',
    badge: '🏮',
    tier: 'SR',
    subtitle: 'Cần câu Cực Quang phát sáng hiếm',
    reward: { gold: 25000, gems: 180, rod: 'rod_aurora' },
    featuredLabel: '🎣 Cần Cực Quang [SR]',
  },
  {
    id: 'passport_100',
    target: 100,
    title: 'Bách Khoa Hải Vương',
    badge: '❄️',
    tier: 'SSR',
    subtitle: 'Cánh băng tinh & 5 bảo châu Thần Ngư',
    reward: { gold: 60000, gems: 400, cosmetic: 'wings_frost', items: { bait_abyss: 5 } },
    featuredLabel: '🪽 Cánh Băng · ×5 Long Châu',
  },
  {
    id: 'passport_150',
    target: 150,
    title: 'Huyền Thoại 6 Thế Giới',
    badge: '👑',
    tier: 'MYTHIC',
    subtitle: 'Thần khí Lôi Đình & Rồng Thần',
    reward: { gold: 150000, gems: 1000, rod: 'rod_thunder', cosmetic: 'pet_dragon' },
    featuredLabel: '⚡ Cần Lôi Đình + 🐉 Rồng Thần',
  },
];

const KNOWN_WORLD_META: Record<
  string,
  { name: string; emoji: string; accent: string; accent2: string; sub: string; tag: string }
> = {
  lake: {
    name: 'Vịnh Thanh Bình',
    emoji: '🏞️',
    accent: '#38bdf8',
    accent2: '#0ea5e9',
    sub: 'Bờ Hồ Bình Minh · Đầm Sen · Vực Thẳm · Đầm Sương · Vịnh San Hô · Thác Băng',
    tag: 'Thế Giới I · 6 Vùng',
  },
  coral_island: {
    name: 'Quần Đảo San Hô',
    emoji: '🏝️',
    accent: '#14b8a6',
    accent2: '#f472b6',
    sub: 'Bãi Hải Đường · Xác Tàu Hải Tặc · Đền Ngọc Trai · Hố Sâu Núi Lửa',
    tag: 'Thế Giới II · 4 Vùng',
  },
  lantern_town: {
    name: 'Cổ Trấn Hoa Đăng',
    emoji: '🏮',
    accent: '#f59e0b',
    accent2: '#fb7185',
    sub: 'Bến Hoa Đăng · Rừng Trúc Sương Mù · Chùa Cầu · Nguyệt Hồ Thác Ngọc',
    tag: 'Thế Giới III · 4 Vùng',
  },
  aurora_fjord: {
    name: 'Vịnh Cực Quang',
    emoji: '🌌',
    accent: '#34d399',
    accent2: '#a78bfa',
    sub: 'Bến Cực Quang · Chiến Thuyền Viking · Suối Nóng Onsen · Sông Băng Vĩnh Cửu',
    tag: 'Thế Giới IV · 4 Vùng',
  },
  sunset_mirage: {
    name: 'Hải Thị Hoàng Hôn',
    emoji: '🌅',
    accent: '#fb923c',
    accent2: '#f472b6',
    sub: 'Biển Gương Hoàng Hôn · Cổng Mặt Trời Chìm',
    tag: 'Thế Giới V · 2 Vùng (Khung Giờ)',
  },
  starfall_abyss: {
    name: 'Vực Sao Rơi',
    emoji: '🌌',
    accent: '#818cf8',
    accent2: '#22d3ee',
    sub: 'Bến Thiên Hà Trôi · Hố Đen Pha Lê Sao Băng',
    tag: 'Thế Giới VI · 2 Vùng (Khung Giờ)',
  },
};

const SEASON_META: { id: string; label: string; emoji: string }[] = [
  { id: 'spring', label: 'Xuân', emoji: '🌸' },
  { id: 'summer', label: 'Hạ', emoji: '☀️' },
  { id: 'autumn', label: 'Thu', emoji: '🍁' },
  { id: 'winter', label: 'Đông', emoji: '❄️' },
];

const BAIT_SHORT_NAME: Record<string, string> = {
  bait_worm: 'Mồi Giun',
  bait_dough: 'Mồi Cám',
  bait_cricket: 'Mồi Dế',
  bait_shrimp: 'Mồi Tôm Bạc',
  bait_squid: 'Mồi Mực Ống',
  bait_glow: 'Sứa Dạ Quang',
  bait_lure_silver: 'Cá Giả Bạc',
  bait_gold: 'Mồi Kim Thiền',
  bait_dragon_blood: 'Mồi Huyết Long',
  bait_abyss: 'Mồi Long Châu',
};

function shortBaitName(id: string): string {
  return BAIT_SHORT_NAME[id] ?? BAIT_BY_ID[id]?.name ?? id;
}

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
    // Bỏ qua lỗi bộ nhớ cục bộ
  }
}

function getPassportRank(discovered: number): { label: string; emoji: string } {
  if (discovered >= 150) return { label: 'Huyền Thoại 6 Thế Giới', emoji: '👑' };
  if (discovered >= 100) return { label: 'Bách Khoa Hải Vương', emoji: '🐉' };
  if (discovered >= 50) return { label: 'Sứ Giả Cổ Trấn', emoji: '🏮' };
  if (discovered >= 25) return { label: 'Nhà Hàng Hải San Hô', emoji: '⛵' };
  if (discovered >= 10) return { label: 'Hoa Tiêu Vịnh Xanh', emoji: '🧭' };
  if (discovered >= 3) return { label: 'Dấu Mộc Khởi Hành', emoji: '🌱' };
  return { label: 'Cần Thủ Tân Binh', emoji: '🎣' };
}

function formatFallbackWorldName(mapId: string): string {
  return mapId
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

interface WorldPassportSummary {
  mapId: string;
  name: string;
  emoji: string;
  accent: string;
  accent2: string;
  sub: string;
  tag: string;
  zones: {
    zone: FishingZoneDef;
    total: number;
    discovered: number;
  }[];
  total: number;
  discovered: number;
}

type QuestTabId = 'daily' | 'checkin' | 'passport' | 'ach' | 'gift';

// ============================================================================
// 📜 COMPONENT CHÍNH: QuestsView (ZERO-SCROLL EDITORIAL LUXURY HUB · 1240px)
// ============================================================================

export function QuestsView() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const act = useGame((s) => s.act);
  const maxPoints = CHESTS[CHESTS.length - 1].points;
  const [tab, setTab] = useState<QuestTabId>('daily');

  const liveEvent = getActiveLakeEvent(now);
  const loginSt = loginState(g, now);

  // Hộ chiếu Ngư Thủ: tính loài đã khám phá thực tế từ g.fishing.best + g.fishing.fishBag
  const pKey = passportPlayerKey(g);
  const [passportClaimed, setPassportClaimed] = useState<string[]>(() => loadPassportClaims(pKey));

  useEffect(() => {
    setPassportClaimed(loadPassportClaims(pKey));
  }, [pKey]);

  const discoveredSet = useMemo(() => {
    const set = new Set<string>(Object.keys(g.fishing?.best ?? {}));
    for (const f of g.fishing?.fishBag ?? []) set.add(f.id);
    return set;
  }, [g.fishing?.best, g.fishing?.fishBag]);

  const totalDiscovered = useMemo(
    () => ALL_FISH_SPECIES.filter((f) => discoveredSet.has(f.id)).length,
    [discoveredSet],
  );

  // Số phần thưởng có thể nhận ở từng tab
  const dailyReadyCount = useMemo(() => {
    const qReady = g.daily.quests.filter((q) => {
      const def = DAILY_BY_ID[q.id];
      return def && !q.claimed && q.progress >= def.target;
    }).length;
    const cReady = CHESTS.filter((c, i) => !g.daily.chests.includes(i) && g.daily.points >= c.points).length;
    return qReady + cReady;
  }, [g.daily.quests, g.daily.chests, g.daily.points]);

  const checkinReadyCount = loginSt.canClaim ? 1 : 0;

  const passportReadyCount = useMemo(
    () => PASSPORT_MILESTONES.filter((m) => totalDiscovered >= m.target && !passportClaimed.includes(m.id)).length,
    [totalDiscovered, passportClaimed],
  );

  const achN = fishingAchClaimableCount(g);
  const giftN = onlineGiftReadyCount(g) + (wheelFree(g, now) ? 1 : 0);

  const claimedLoginDays = Math.max(0, loginSt.doneUpTo + 1);

  const claimPassportMilestone = (m: PassportMilestoneDef) => {
    if (totalDiscovered < m.target || passportClaimed.includes(m.id)) return;
    const ok = useGame.getState().act((state) => {
      giveReward(state, m.reward);
      return `🗺️ Hộ Chiếu 6 Thế Giới (${m.target} loài · ${m.title}): Đã nhận ${rewardText(m.reward)}!`;
    });
    if (!ok) return;
    const next = [...passportClaimed, m.id];
    setPassportClaimed(next);
    savePassportClaims(pKey, next);
    useGame.getState().saveNow();
    sfx.levelUp();
  };

  const openEventsHub = () => {
    sfx.open();
    bus.emit('panel', 'events');
  };

  const navItems: { id: QuestTabId; icon: string; label: string; badge: number }[] = [
    { id: 'daily', icon: '⚔️', label: 'Nhiệm Vụ Ngày', badge: dailyReadyCount },
    { id: 'checkin', icon: '📅', label: 'Điểm Danh 7 Ngày', badge: checkinReadyCount },
    { id: 'passport', icon: '🗺️', label: 'Hộ Chiếu 6 Thế Giới', badge: passportReadyCount },
    { id: 'ach', icon: '🏅', label: 'Thành Tựu', badge: achN },
    { id: 'gift', icon: '🎁', label: 'Quà Online', badge: giftN },
  ];

  const completedDailyQuests = g.daily.quests.filter((q) => q.claimed).length;

  return (
    <div className="qv-root">
      <style>{QUESTS_VIEW_CSS}</style>

      {/* ==================== 1. SLEEK COMPACT ILLUSTRATED TOP HERO (~114px) ==================== */}
      <header className="qv-hero">
        <div className="qv-hero-art" aria-hidden="true" />
        <div className="qv-hero-scrim" aria-hidden="true" />
        <div className="qv-hero-filigree" aria-hidden="true" />
        <div className="qv-hero-content">
          <div className="qv-hero-left">
            <div className="qv-hero-pills">
              <span className={`qv-frenzy-pill ${liveEvent.active ? 'is-live' : ''}`}>
                <i className="qv-pulse-dot" />
                {liveEvent.active
                  ? `SỐT CÁ VÀNG · VÙNG ${liveEvent.zoneId} · ${formatEventCountdown(liveEvent.remainingMs)}`
                  : `SẮP SỐT CÁ · VÙNG ${liveEvent.zoneId} · ${formatEventCountdown(liveEvent.remainingMs)}`}
              </span>
              <span className="qv-season-pill">✦ BATTLE-PASS HOÀNG KIM</span>
            </div>

            <h1 className="qv-hero-title">HÀNH TRÌNH NGƯ THỦ · 6 THẾ GIỚI</h1>

            <p className="qv-hero-sub qv-num">
              <span>⚡ Năng động <b>{g.daily.points}/{maxPoints}</b></span>
              <i>•</i>
              <span>📅 Điểm danh <b>{claimedLoginDays}/7</b></span>
              <i>•</i>
              <span>🐟 Hộ chiếu <b>{totalDiscovered}/{ALL_FISH_SPECIES.length}</b> loài</span>
            </p>
          </div>

          <div className="qv-hero-right">
            <div className="qv-wallet-row qv-num">
              <span className="qv-wallet-chip gold">
                <b>🪙</b> {fmt(g.gold)}
              </span>
              <span className="qv-wallet-chip gem">
                <b>💎</b> {fmt(g.gems)}
              </span>
            </div>

            <button type="button" className="qv-festival-cta" onClick={openEventsHub}>
              <span>🎉 Đại Lễ Hội</span>
              <em>→</em>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== 2. SLEEK GILDED 5-TAB NAVIGATION BAR ==================== */}
      <nav className="qv-nav" role="tablist" aria-label="Danh mục Hành Trình Ngư Thủ">
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`qv-nav-btn ${active ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setTab(item.id);
              }}
            >
              <span className="qv-nav-ico">{item.icon}</span>
              <span className="qv-nav-lbl">{item.label}</span>
              {item.badge > 0 && <b className="qv-nav-badge qv-num">{item.badge}</b>}
            </button>
          );
        })}
      </nav>

      {/* ==================== TAB 1: ⚔️ NHIỆM VỤ NGÀY (2-COL BATTLE-PASS SPLIT 48/52) ==================== */}
      {tab === 'daily' && (
        <div className="qv-stage">
          {loginSt.canClaim && (
            <div className="qv-checkin-nudge">
              <div className="qv-nudge-left">
                <span className="qv-nudge-ico">📅</span>
                <div className="qv-nudge-inline">
                  <b>Điểm Danh Ngày {loginSt.nextIndex + 1} đang chờ:</b>
                  <small>{rewardText(LOGIN_REWARDS[loginSt.nextIndex])}</small>
                </div>
              </div>
              <button
                type="button"
                className="qv-nudge-btn"
                onClick={() => {
                  sfx.click();
                  setTab('checkin');
                }}
              >
                ✨ Nhận Ngay →
              </button>
            </div>
          )}

          <div className="qvd-split">
            {/* LEFT COLUMN (48%): Bảng Nhiệm Vụ Câu Cá Hằng Ngày */}
            <section className="qv-card qvd-left-col">
              <div className="qv-sec-head">
                <div className="qv-sec-title">
                  <span className="qv-sec-badge cyan">⚔️ NHIỆM VỤ</span>
                  <div>
                    <h2>Bảng Nhiệm Vụ Câu Cá Hằng Ngày</h2>
                    <p>Mỗi nhiệm vụ thưởng ngay +{fmt(QUEST_GOLD)} 🪙 &amp; +25 ⚡ Battle-Pass</p>
                  </div>
                </div>
                <span className="qv-timer-pill qv-num">
                  {completedDailyQuests}/{g.daily.quests.length} hoàn thành
                </span>
              </div>

              <div className="qvd-quest-stack">
                {g.daily.quests.map((q) => {
                  const def = DAILY_BY_ID[q.id];
                  if (!def) return null;
                  const cur = Math.min(q.progress, def.target);
                  const ratio = Math.min(1, cur / def.target);
                  const pct = Math.round(ratio * 100);
                  const done = q.progress >= def.target;
                  const icon = def.event === 'sell' ? '💰' : '🎣';

                  return (
                    <article
                      key={q.id}
                      className={`qvd-quest-card ${q.claimed ? 'is-claimed' : done ? 'is-ready' : ''}`}
                    >
                      <div className="qvd-q-top">
                        <span className="qvd-q-ico">{icon}</span>
                        <div className="qvd-q-info">
                          <h3>{def.text}</h3>
                        </div>
                        <div className="qvd-q-badges qv-num">
                          <span className="qvd-gold-tag">+{fmt(QUEST_GOLD)} 🪙</span>
                          <span className="qvd-pts-tag">+{def.points} ⚡</span>
                        </div>
                      </div>

                      <div className="qvd-q-bottom">
                        <div className="qvd-q-prog">
                          <div className="qvd-bar">
                            <div
                              className={`qvd-bar-fill ${q.claimed ? 'green' : done ? 'gold' : 'aqua-gold'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="qvd-q-prog-meta qv-num">
                            <span>Tiến độ {pct}%</span>
                            <b>
                              {fmt(cur)} / {fmt(def.target)}
                            </b>
                          </div>
                        </div>

                        <div className="qvd-q-action">
                          {q.claimed ? (
                            <span className="qvd-state-pill compact claimed">✓ Đã nhận</span>
                          ) : done ? (
                            <button
                              type="button"
                              className="qvd-claim-btn compact"
                              onClick={() => {
                                if (act((state) => claimQuest(state, q.id))) sfx.coin();
                              }}
                            >
                              ✨ Nhận Thưởng
                            </button>
                          ) : (
                            <span className="qvd-state-pill compact locked qv-num">
                              Còn {fmt(Math.max(0, def.target - cur))}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* RIGHT COLUMN (52%): Kho Báu Battle-Pass Ngày (0 -> 100 ⚡) */}
            <section className="qv-card qv-bp-card qvd-right-col">
              <div className="qv-sec-head">
                <div className="qv-sec-title">
                  <span className="qv-sec-badge gold">⚡ BATTLE-PASS</span>
                  <div>
                    <h2>Kho Báu Battle-Pass Ngày (0 → {maxPoints} ⚡)</h2>
                    <p>Tích lũy điểm năng động mở 4 Rương Kho Báu Hoàng Kim</p>
                  </div>
                </div>
                <div className="qv-head-pills">
                  <span className="qv-pts-pill qv-num">
                    ⚡ <b>{g.daily.points}</b>/{maxPoints}
                  </span>
                  <span className="qv-timer-pill qv-num">
                    ⏱️ {fmtTime(nextMidnight(now) - now)}
                  </span>
                </div>
              </div>

              {/* Glowing Segmented Progress Rail (0 -> 25 -> 50 -> 75 -> 100 ⚡) */}
              <div className="qvd-seg-rail">
                {CHESTS.map((c, idx) => {
                  const prevPts = idx === 0 ? 0 : CHESTS[idx - 1].points;
                  const span = Math.max(1, c.points - prevPts);
                  const segPct = Math.min(100, Math.max(0, ((g.daily.points - prevPts) / span) * 100));
                  const reached = g.daily.points >= c.points;
                  const claimed = g.daily.chests.includes(idx);
                  const ready = !claimed && reached;
                  const isFinal = idx === CHESTS.length - 1;

                  return (
                    <div key={c.points} className="qvd-seg-unit">
                      <div className="qvd-seg-track">
                        <div
                          className={`qvd-seg-fill ${isFinal ? 'final' : ''}`}
                          style={{ width: `${segPct}%` }}
                        />
                      </div>
                      <span
                        className={`qvd-seg-node qv-num ${
                          claimed ? 'claimed' : ready ? 'ready' : reached ? 'reached' : ''
                        } ${isFinal ? 'final' : ''}`}
                        title={`Mốc ${c.points}⚡`}
                      >
                        {claimed ? '✓' : `${c.points}⚡`}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* 2×2 Luxury Grid of all 4 Activity Chests */}
              <div className="qvd-chests-grid">
                {CHESTS.map((c, i) => {
                  const claimed = g.daily.chests.includes(i);
                  const ready = !claimed && g.daily.points >= c.points;
                  const rw = chestReward(g, i);
                  const baitEntries = Object.entries(rw.items ?? {});
                  const isFinal = i === CHESTS.length - 1;

                  return (
                    <div
                      key={c.points}
                      className={`qvd-chest-node ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''} ${
                        isFinal ? 'is-final' : ''
                      }`}
                    >
                      <div className="qvd-chest-top">
                        <span className={`qvd-chest-pts qv-num ${isFinal ? 'final' : ''}`}>
                          Mốc {c.points}⚡
                        </span>
                        <span className={`qvd-chest-tier ${isFinal ? 'mythic' : ''}`}>
                          {isFinal ? '👑 ĐẠI RƯƠNG' : `Rương #${i + 1}`}
                        </span>
                      </div>

                      <div className="qvd-chest-stage">
                        <div className={`qvd-chest-orb ${ready ? 'pulse' : ''} ${isFinal ? 'final' : ''}`}>
                          <span>{claimed ? '✅' : ready ? '🎁' : isFinal ? '👑' : '🧰'}</span>
                        </div>

                        <div className="qvd-chest-loot-col">
                          <div className="qvd-chest-loot qv-num">
                            {rw.gold ? <span className="qv-loot-chip gold">🪙 {fmt(rw.gold)}</span> : null}
                            {rw.gems ? <span className="qv-loot-chip gem">💎 {fmt(rw.gems)}</span> : null}
                          </div>
                          <div className="qvd-chest-baits">
                            {baitEntries.map(([baitId, qty]) => (
                              <div
                                key={baitId}
                                className="qvd-mini-bait"
                                title={`${shortBaitName(baitId)} ×${qty}`}
                              >
                                <BaitVisual baitId={baitId} size={24} />
                                <b className="qv-num">×{qty}</b>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="qvd-chest-bait-label">
                        {baitEntries.map(([baitId, qty]) => `${shortBaitName(baitId)} ×${qty}`).join(' · ')}
                      </div>

                      <div className="qvd-chest-foot">
                        {claimed ? (
                          <div className="qvd-state-pill compact claimed">✓ Đã Mở Rương</div>
                        ) : ready ? (
                          <button
                            type="button"
                            className={`qvd-claim-btn compact ${isFinal ? 'crimson' : ''}`}
                            onClick={() => {
                              if (act((state) => claimChest(state, i))) sfx.levelUp();
                            }}
                          >
                            {isFinal ? '👑 Mở Đại Rương 100⚡' : '✨ Mở Rương Ngay'}
                          </button>
                        ) : (
                          <div className="qvd-state-pill compact locked qv-num">
                            Thiếu {Math.max(0, c.points - g.daily.points)}⚡ để mở
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: 📅 ĐIỂM DANH 7 NGÀY HOÀNG KIM ==================== */}
      {tab === 'checkin' && (
        <div className="qv-stage">
          <section className="qv-card qv-checkin-shell">
            <LoginCalendar />
          </section>
        </div>
      )}

      {/* ==================== TAB 3: 🗺️ HỘ CHIẾU 6 THẾ GIỚI ==================== */}
      {tab === 'passport' && (
        <div className="qv-stage">
          <ExplorerPassportView
            game={g}
            playerName={g.profile?.name || 'Cần Thủ Thanh Bình'}
            discoveredSet={discoveredSet}
            totalDiscovered={totalDiscovered}
            claimedIds={passportClaimed}
            onClaim={claimPassportMilestone}
          />
        </div>
      )}

      {/* ==================== TAB 4: 🏅 THÀNH TỰU ==================== */}
      {tab === 'ach' && (
        <div className="qv-stage">
          <FishingAchievementsView />
        </div>
      )}

      {/* ==================== TAB 5: 🎁 QUÀ ONLINE & VÒNG QUAY ==================== */}
      {tab === 'gift' && (
        <div className="qv-stage">
          <OnlineGiftsView />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 📅 ĐIỂM DANH 7 NGÀY HOÀNG KIM — EDITORIAL 2-COLUMN SPLIT (57% / 43% THRONE)
// ============================================================================

const LOGIN_DAY_META: {
  label: string;
  featured?: boolean;
  rarity: RodRarity;
  accent: string;
  title: string;
}[] = [
  { label: 'Ngày 1', rarity: 'R', accent: '#38bdf8', title: 'Mồi Tôm Bạc ×15' },
  { label: 'Ngày 2', rarity: 'SR', accent: '#a855f7', title: 'Sứa Dạ Quang ×10' },
  { label: 'Ngày 3', featured: true, rarity: 'SR', accent: '#f472b6', title: 'Phao Hoa Sen Hồng' },
  { label: 'Ngày 4', rarity: 'SSR', accent: '#f59e0b', title: 'Mồi Kim Thiền ×6' },
  { label: 'Ngày 5', featured: true, rarity: 'SR', accent: '#14b8a6', title: 'Guồng San Hô Ngọc Bích' },
  { label: 'Ngày 6', rarity: 'MYTHIC', accent: '#ec4899', title: 'Mồi Long Châu ×3' },
  { label: 'Ngày 7', featured: true, rarity: 'SSR', accent: '#fbbf24', title: 'Đại Thưởng Hoàng Kim' },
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

  const handleClaim = () => {
    if (!s.canClaim) return;
    const claimingIdx = s.nextIndex;
    if (act((state, t) => claimLogin(state, t))) {
      if (claimingIdx === 2 || claimingIdx === 4 || claimingIdx === 6) {
        sfx.levelUp();
      } else {
        sfx.coin();
      }
      onClaimed?.();
    }
  };

  const day7 = LOGIN_REWARDS[6];
  const day7Done = 6 <= s.doneUpTo;
  const day7Today = s.nextIndex === 6 && s.canClaim;
  const day7Rod = ROD_BY_ID[day7.rod ?? 'rod_gold'];
  const day7Wings = COSMETIC_BY_ID[day7.cosmetic ?? 'wings_sakura'];
  const ownsGoldRod = g.fishingGear?.rods?.includes(day7.rod ?? 'rod_gold');
  const ownsSakuraWings = g.cosmetics?.owned?.includes(day7.cosmetic ?? 'wings_sakura');

  return (
    <div className={`qvl-wrap ${compact ? 'is-compact' : ''}`}>
      <style>{LOGIN_CALENDAR_CSS}</style>

      <div className="qvl-split">
        {/* ==================== LEFT COLUMN (57%): HEADER + 3×2 DAYS 1-6 ==================== */}
        <div className="qvl-left-col">
          <div className="qvl-head">
            <div className="qvl-head-left">
              <span className="qvl-kicker">✦ PHÚC LỢI 7 NGÀY HOÀNG KIM</span>
              <h2>📅 Điểm Danh 7 Ngày Nhận Bảo Vật</h2>
            </div>

            <div className="qvl-streak-dots" aria-label={`Chuỗi ${claimedCount}/7 ngày`}>
              {LOGIN_REWARDS.map((_, idx) => {
                const done = idx <= s.doneUpTo;
                const today = idx === s.nextIndex && s.canClaim;
                return (
                  <span
                    key={idx}
                    className={`qvl-dot ${done ? 'done' : today ? 'today' : ''} ${idx === 6 ? 'grand' : ''}`}
                    title={`Ngày ${idx + 1}`}
                  >
                    {done ? '✓' : idx === 6 ? '👑' : idx + 1}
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
              const baitEntries = Object.entries(r.items ?? {});
              const firstBaitId = baitEntries[0]?.[0];
              const firstBaitQty = baitEntries[0]?.[1];
              const bobberDef = r.bobber ? BOBBER_BY_ID[r.bobber] : undefined;
              const reelDef = r.reel ? REEL_BY_ID[r.reel] : undefined;
              const alreadyOwnedGear =
                (r.bobber && g.fishingGear?.bobbers?.includes(r.bobber)) ||
                (r.reel && g.fishingGear?.reels?.includes(r.reel));

              return (
                <div
                  key={i}
                  onClick={today ? handleClaim : undefined}
                  style={{ ['--qvl-accent' as string]: meta.accent } as CSSProperties}
                  className={`qvl-card ${done ? 'is-done' : today ? 'is-today' : 'is-locked'} ${
                    meta.featured ? 'is-featured' : ''
                  }`}
                  title={
                    alreadyOwnedGear && !done
                      ? 'Bạn đã sở hữu trang bị này — khi nhận sẽ tự động quy đổi thêm Kim Cương!'
                      : rewardText(r)
                  }
                >
                  {/* Card Top Strip */}
                  <div className="qvl-card-top">
                    <span className="qvl-day-pill">{meta.label}</span>
                    {meta.featured ? (
                      <span className="qvl-feat-pill">★ SR ĐẶC BIỆT</span>
                    ) : (
                      <span className="qvl-rar-pill" style={{ color: RARITY_COLOR[meta.rarity] }}>
                        {meta.rarity}
                      </span>
                    )}
                  </div>

                  {/* Prize Visual Showcase */}
                  <div className="qvl-visual-stage">
                    <div className="qvl-visual-halo" aria-hidden="true" />
                    {r.bobber ? (
                      <BobberVisual bobberId={r.bobber} size={compact ? 46 : 52} animated={!done} />
                    ) : r.reel ? (
                      <div className="qvl-reel-combo">
                        <ReelVisual reelId={r.reel} size={compact ? 48 : 54} />
                        {firstBaitId && (
                          <span
                            className="qvl-sub-bait"
                            title={`${shortBaitName(firstBaitId)} ×${firstBaitQty}`}
                          >
                            <BaitVisual baitId={firstBaitId} size={22} />
                            <b className="qv-num">×{firstBaitQty}</b>
                          </span>
                        )}
                      </div>
                    ) : firstBaitId ? (
                      <div className="qvl-bait-center">
                        <BaitVisual baitId={firstBaitId} size={compact ? 44 : 48} />
                        {firstBaitQty && <span className="qvl-qty-pill qv-num">×{firstBaitQty}</span>}
                      </div>
                    ) : null}
                  </div>

                  {/* Item Name */}
                  <div className="qvl-item-name">
                    {bobberDef ? bobberDef.name : reelDef ? 'Guồng San Hô' : meta.title}
                  </div>

                  {/* Bold 🪙 + 💎 Chips */}
                  <div className="qvl-chips qv-num">
                    {r.gold ? <span className="qvl-chip gold">🪙 {fmt(r.gold)}</span> : null}
                    {r.gems ? <span className="qvl-chip gem">💎 {fmt(r.gems)}</span> : null}
                    {r.reel && firstBaitId && firstBaitQty ? (
                      <span className="qvl-chip fire">🔥 ×{firstBaitQty}</span>
                    ) : null}
                  </div>

                  {/* Status Footer */}
                  <div className="qvl-card-foot">
                    {done ? (
                      <span className="qvl-stamp-done">✓ Đã nhận</span>
                    ) : today ? (
                      <button
                        type="button"
                        className="qvl-stamp-claim"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClaim();
                        }}
                      >
                        ✨ NHẬN NGAY
                      </button>
                    ) : (
                      <span className="qvl-stamp-lock">🔒 {meta.label}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ==================== RIGHT COLUMN (43%): FULL-HEIGHT DAY 7 GRAND PRIZE THRONE ==================== */}
        <aside
          className={`qvl-throne ${day7Done ? 'is-done' : day7Today ? 'is-today' : 'is-locked'}`}
          title={
            (ownsGoldRod || ownsSakuraWings) && !day7Done
              ? 'Trang bị đã sở hữu sẽ tự động quy đổi thêm Kim Cương!'
              : rewardText(day7)
          }
        >
          <div className="qvl-throne-bg" aria-hidden="true" />
          <div className="qvl-throne-scrim" aria-hidden="true" />
          <div className="qvl-throne-rays" aria-hidden="true" />
          <div className="qvl-throne-filigree" aria-hidden="true" />

          <div className="qvl-throne-inner">
            {/* Header Ribbon */}
            <div className="qvl-throne-top">
              <div className="qvl-throne-ribbon">👑 ĐẠI THƯỞNG NGÀY 7 · HUYỀN THOẠI</div>
              <div className="qvl-throne-sub-pills">
                <span className="qvl-day7-ssr">SSR MYTHIC BUNDLE</span>
                {day7Done ? (
                  <span className="qvl-throne-tag done">✓ Đã nhận</span>
                ) : day7Today ? (
                  <span className="qvl-throne-tag ready">✨ Sẵn sàng</span>
                ) : (
                  <span className="qvl-throne-tag lock qv-num">Còn {Math.max(1, 7 - claimedCount)} ngày</span>
                )}
              </div>
            </div>

            {/* Centerpiece Stage: Rod Hoàng Kim [SSR] (170x64) + Cánh Hoa Anh Đào */}
            <div className="qvl-throne-stage">
              <div className="qvl-throne-rod-pedestal">
                <div className="qvl-throne-spotlight" aria-hidden="true" />
                <RodVisual rodId="rod_gold" rarity="SSR" width={170} height={64} animated={!day7Done} />
                <div className="qvl-throne-rod-cap">
                  <span className="qvl-d7-rar ssr">SSR · THẦN CẦN HOÀNG KIM</span>
                  <b>{day7Rod?.name ?? 'Cần Hoàng Kim Phú Quý'} [SSR]</b>
                </div>
              </div>

              <div className="qvl-throne-wings-row">
                <div className="qvl-throne-wings-ico">
                  <CosmeticIcon kind="wings" id="wings_sakura" size={compact ? 48 : 54} />
                </div>
                <div className="qvl-d7-meta">
                  <span className="qvl-d7-rar sr">SR · CÁNH TIÊN ĐỘC QUYỀN</span>
                  <b>🪽 Cánh Hoa Anh Đào</b>
                  <small>{day7Wings?.desc ?? 'Cánh tiên hồng phấn · +10% tốc chạy'}</small>
                </div>
              </div>
            </div>

            {/* Bold Luxury Reward Strip: 💎 +250 Kim Cương & 🪙 +25.000 Vàng */}
            <div className="qvl-throne-vault qv-num">
              <div className="qvl-vault-pill gem">
                <span className="qvl-vault-ico">💎</span>
                <div>
                  <b>+{fmt(day7.gems ?? 250)}</b>
                  <small>Kim Cương</small>
                </div>
              </div>
              <div className="qvl-vault-pill gold">
                <span className="qvl-vault-ico">🪙</span>
                <div>
                  <b>+{fmt(day7.gold ?? 25000)}</b>
                  <small>Vàng</small>
                </div>
              </div>
            </div>

            {/* Progress Tracker + Shimmering Golden Claim Button */}
            <div className="qvl-throne-footer">
              <div className="qvl-throne-prog-head qv-num">
                <span>
                  Chuỗi hiện tại: <b>{claimedCount}/7 ngày</b>
                </span>
                <em>{streakPct}%</em>
              </div>
              <div className="qvl-throne-bar">
                <div style={{ width: `${streakPct}%` }} />
              </div>

              <button
                type="button"
                className={`qvl-master-btn ${s.canClaim ? 'is-ready' : 'is-done'}`}
                disabled={!s.canClaim}
                onClick={handleClaim}
              >
                {s.canClaim ? (
                  <>
                    <span>{day7Today ? '👑' : '✨'}</span>
                    <span>
                      {day7Today
                        ? 'NHẬN ĐẠI THƯỞNG NGÀY 7 NGAY!'
                        : `NHẬN QUÀ NGÀY ${s.nextIndex + 1} NGAY`}
                    </span>
                  </>
                ) : day7Done ? (
                  <>
                    <span>👑</span>
                    <span>Đã Hoàn Tất &amp; Nhận Đại Thưởng 7 Ngày!</span>
                  </>
                ) : (
                  <>
                    <span>✅</span>
                    <span>Hôm nay đã điểm danh ({claimedCount}/7)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function LoginModal({ onClose }: { onClose: () => void }) {
  const g = useGame((s) => s.game);
  const isNewAngler = (g.stats?.fish ?? 0) === 0 && (g.login?.index ?? -1) < 0;
  return (
    <Modal title="👑 Điểm Danh 7 Ngày Hoàng Kim" onClose={onClose} className="qvl-modal-sheet">
      <div className="qvl-modal-banner">
        <div className="qvl-modal-banner-art" aria-hidden="true" />
        <div className="qvl-modal-banner-scrim" aria-hidden="true" />
        <div className="qvl-modal-banner-body">
          <span className="qvl-modal-kicker">
            {isNewAngler ? '✦ CHÀO MỪNG CẦN THỦ MỚI!' : '✦ CHÀO MỪNG TRỞ LẠI HỒ THANH BÌNH'}
          </span>
          <strong>
            Sở hữu ngay Cần Hoàng Kim [SSR] · Cánh Hoa Anh Đào · Phao Hoa Sen · Guồng San Hô!
          </strong>
        </div>
      </div>
      <LoginCalendar onClaimed={onClose} compact />
    </Modal>
  );
}

// ============================================================================
// 🗺️ HỘ CHIẾU 6 THẾ GIỚI — 2-COLUMN PASSPORT BOOK SPLIT (42% / 58%)
// ============================================================================

function ExplorerPassportView({
  game,
  playerName,
  discoveredSet,
  totalDiscovered,
  claimedIds,
  onClaim,
}: {
  game: GameState;
  playerName: string;
  discoveredSet: Set<string>;
  totalDiscovered: number;
  claimedIds: string[];
  onClaim: (m: PassportMilestoneDef) => void;
}) {
  const totalSpecies = ALL_FISH_SPECIES.length;
  const totalPct = totalSpecies > 0 ? Math.round((totalDiscovered / totalSpecies) * 100) : 0;
  const rank = getPassportRank(totalDiscovered);

  const worldSummaries = useMemo<WorldPassportSummary[]>(() => {
    const speciesByZone = new Map<number, FishSpeciesDef[]>();
    for (const sp of ALL_FISH_SPECIES) {
      const arr = speciesByZone.get(sp.zoneId) ?? [];
      arr.push(sp);
      speciesByZone.set(sp.zoneId, arr);
    }

    const zonesByMap = new Map<string, FishingZoneDef[]>();
    for (const z of FISHING_ZONES) {
      const key: string = z.mapId;
      const arr = zonesByMap.get(key) ?? [];
      arr.push(z);
      zonesByMap.set(key, arr);
    }

    const list: WorldPassportSummary[] = [];
    for (const [mapId, zones] of zonesByMap.entries()) {
      const meta = KNOWN_WORLD_META[mapId] ?? {
        name: formatFallbackWorldName(mapId),
        emoji: zones[0]?.emoji ?? '🗺️',
        accent: zones[0]?.color ?? '#38bdf8',
        accent2: '#fbbf24',
        sub: `${zones.length} vùng câu khám phá`,
        tag: `${zones.length} Vùng`,
      };
      const zoneItems = zones.map((zone) => {
        const spList = speciesByZone.get(zone.id) ?? [];
        const disc = spList.filter((s) => discoveredSet.has(s.id)).length;
        return { zone, total: spList.length, discovered: disc };
      });
      const total = zoneItems.reduce((s, z) => s + z.total, 0);
      const discovered = zoneItems.reduce((s, z) => s + z.discovered, 0);
      list.push({
        mapId,
        name: meta.name,
        emoji: meta.emoji,
        accent: meta.accent,
        accent2: meta.accent2,
        sub: meta.sub,
        tag: meta.tag,
        zones: zoneItems,
        total,
        discovered,
      });
    }
    return list;
  }, [discoveredSet]);

  const seasonalSummary = useMemo(() => {
    const allSeasonal = ALL_FISH_SPECIES.filter((s) => s.zoneId === 0);
    const seasons = SEASON_META.map((sm) => {
      const sp = allSeasonal.filter((s) => s.season === sm.id);
      const disc = sp.filter((s) => discoveredSet.has(s.id)).length;
      return { ...sm, total: sp.length, discovered: disc };
    });
    return {
      total: allSeasonal.length,
      discovered: allSeasonal.filter((s) => discoveredSet.has(s.id)).length,
      seasons,
    };
  }, [discoveredSet]);

  const readyCount = PASSPORT_MILESTONES.filter(
    (m) => totalDiscovered >= m.target && !claimedIds.includes(m.id),
  ).length;

  return (
    <div className="qvp-split">
      {/* ==================== LEFT COLUMN (42%): COMPACT LUXURY 4-WORLD STAMP BOOK ==================== */}
      <section className="qv-card qvp-book-col">
        {/* Book Crest Header */}
        <div className="qvp-cover">
          <div className="qvp-cover-top">
            <div className="qvp-cover-left">
              <div className="qvp-pill-row">
                <span className="qvp-stamp-pill">🗺️ HỘ CHIẾU 6 THẾ GIỚI</span>
                <span className="qvp-rank-pill">
                  {rank.emoji} {rank.label}
                </span>
              </div>
              <h2>{playerName}</h2>
            </div>

            <div className="qvp-cover-stat qv-num">
              <b>
                {totalDiscovered}
                <span>/{totalSpecies}</span>
              </b>
              <em>{totalPct}% Bách Khoa</em>
            </div>
          </div>

          <div className="qvd-bar">
            <div className="qvd-bar-fill gold" style={{ width: `${totalPct}%` }} />
          </div>

          <div className="qvp-cover-foot">
            <span className="qvp-meta-note qv-num">
              🏅 <b>{claimedIds.length}/{PASSPORT_MILESTONES.length}</b> mốc
              {readyCount > 0 && <> · <em className="qvp-ready-hl">{readyCount} sẵn sàng!</em></>}
            </span>
            <div className="qvp-btn-row">
              <button
                type="button"
                className="qvp-ghost-btn"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'fishbag');
                }}
              >
                📖 Cẩm Nang
              </button>
              <button
                type="button"
                className="qvp-nav-btn"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'map');
                }}
              >
                🗺️ Hải Đồ
              </button>
            </div>
          </div>
        </div>

        {/* 4 Worlds Compact Stamp Stack */}
        <div className="qvp-worlds-stack">
          {worldSummaries.map((w) => {
            const pct = w.total > 0 ? Math.round((w.discovered / w.total) * 100) : 0;
            const complete = w.total > 0 && w.discovered >= w.total;
            return (
              <div
                key={w.mapId}
                className={`qvp-world-card ${complete ? 'is-complete' : ''}`}
                style={
                  {
                    ['--qvp-accent' as string]: w.accent,
                    ['--qvp-accent2' as string]: w.accent2,
                  } as CSSProperties
                }
                title={w.sub}
              >
                <div className="qvp-world-head">
                  <div className="qvp-world-id">
                    <span className="qvp-world-ico">{w.emoji}</span>
                    <div className="qvp-world-txt">
                      <b>{w.name}</b>
                      <span className="qvp-world-tag">{w.tag}</span>
                    </div>
                  </div>
                  <div className="qvp-world-score qv-num">
                    <b>
                      {w.discovered}
                      <span>/{w.total}</span>
                    </b>
                    <span className={`qvp-world-stamp ${complete ? 'done' : ''}`}>
                      {complete ? '✓ ĐỦ' : `${pct}%`}
                    </span>
                  </div>
                </div>

                <div className="qvp-world-bar">
                  <div style={{ width: `${pct}%` }} />
                </div>

                <div className="qvp-zone-chips">
                  {w.zones.map(({ zone, total, discovered }) => {
                    const zDone = total > 0 && discovered >= total;
                    return (
                      <span
                        key={zone.id}
                        className={`qvp-zone-chip qv-num ${zDone ? 'done' : discovered > 0 ? 'started' : ''}`}
                        title={`${zone.name} (${zone.sub}): ${discovered}/${total} loài`}
                      >
                        {zone.emoji} V{zone.id} {discovered}/{total}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact 1-Line 4-Season Footer */}
        {seasonalSummary.total > 0 && (
          <div className="qvp-season-strip">
            <span className="qvp-season-title">🌸 Cá 4 Mùa:</span>
            <div className="qvp-zone-chips">
              {seasonalSummary.seasons.map((s) => {
                const sDone = s.total > 0 && s.discovered >= s.total;
                return (
                  <span
                    key={s.id}
                    className={`qvp-zone-chip qv-num ${sDone ? 'done' : s.discovered > 0 ? 'started' : ''}`}
                    title={`Cá mùa ${s.label}: ${s.discovered}/${s.total}`}
                  >
                    {s.emoji} {s.discovered}/{s.total}
                  </span>
                );
              })}
            </div>
            <span className="qvp-world-stamp qv-num">
              {seasonalSummary.discovered}/{seasonalSummary.total}
            </span>
          </div>
        )}
      </section>

      {/* ==================== RIGHT COLUMN (58%): 6 ĐẠI MỐC THƯỞNG HỘ CHIẾU (2×3 GRID) ==================== */}
      <section className="qv-card qvp-miles-col">
        <div className="qv-sec-head">
          <div className="qv-sec-title">
            <span className="qv-sec-badge gold">🏆 ĐẠI MỐC HỘ CHIẾU</span>
            <div>
              <h2>6 Đại Mốc Thưởng Hộ Chiếu Độc Quyền</h2>
              <p>Sưu tầm loài mới nhận Phao Sao Biển, Cáo Lửa, Cần Cực Quang, Cánh Băng Giá, Rồng Thần &amp; Cần Lôi Đình!</p>
            </div>
          </div>
          <span className="qv-pts-pill qv-num">
            🐟 <b>{totalDiscovered}</b>/{PASSPORT_MILESTONES[PASSPORT_MILESTONES.length - 1].target}
          </span>
        </div>

        <div className="qvp-milestones-grid">
          {PASSPORT_MILESTONES.map((m) => {
            const claimed = claimedIds.includes(m.id);
            const ready = !claimed && totalDiscovered >= m.target;
            const cur = Math.min(totalDiscovered, m.target);
            const pct = Math.min(100, Math.round((cur / m.target) * 100));
            const rw = m.reward;
            const baitEntries = Object.entries(rw.items ?? {});
            const rodDef = rw.rod ? ROD_BY_ID[rw.rod] : undefined;
            const cosDef = rw.cosmetic ? COSMETIC_BY_ID[rw.cosmetic] : undefined;
            const hasOwnedDuplicate =
              (rw.rod && game.fishingGear?.rods?.includes(rw.rod)) ||
              (rw.bobber && game.fishingGear?.bobbers?.includes(rw.bobber)) ||
              (rw.cosmetic && game.cosmetics?.owned?.includes(rw.cosmetic));

            return (
              <article
                key={m.id}
                className={`qvp-mile-card tier-${m.tier.toLowerCase()} ${
                  claimed ? 'is-claimed' : ready ? 'is-ready' : ''
                }`}
                title={
                  hasOwnedDuplicate && !claimed
                    ? 'Món đã sở hữu sẽ tự động quy đổi thêm Kim Cương khi nhận!'
                    : rewardText(rw)
                }
              >
                <div className="qvp-mile-top">
                  <div className="qvp-mile-meta-row">
                    <span className="qvp-mile-badge">{m.badge}</span>
                    <span
                      className="qvp-mile-tier"
                      style={{ color: RARITY_COLOR[m.tier], borderColor: `${RARITY_COLOR[m.tier]}55` }}
                    >
                      {m.tier}
                    </span>
                    <span className="qvp-mile-target qv-num">{m.target} 🐟</span>
                  </div>
                  <div className="qvp-mile-title">
                    <b>{m.title}</b>
                  </div>
                </div>

                {/* Real Gear / Pet / Wings / Bait Visual Stage */}
                <div className="qvp-mile-visual">
                  {rw.rod && (
                    <div className="qvp-vis-item rod">
                      <RodVisual
                        rodId={rw.rod}
                        rarity={rodDef?.rarity ?? 'SR'}
                        width={m.target >= 150 ? 94 : 104}
                        height={40}
                        animated={!claimed}
                      />
                    </div>
                  )}
                  {rw.bobber && (
                    <div className="qvp-vis-item">
                      <BobberVisual bobberId={rw.bobber} size={42} animated={!claimed} />
                    </div>
                  )}
                  {rw.cosmetic && cosDef && (
                    <div className="qvp-vis-item cos">
                      <CosmeticIcon kind={cosDef.kind} id={cosDef.id} size={rw.rod ? 38 : 42} />
                    </div>
                  )}
                  {baitEntries.map(([baitId, qty]) => (
                    <div key={baitId} className="qvp-vis-item bait">
                      <BaitVisual baitId={baitId} size={rw.cosmetic || rw.rod ? 30 : 38} />
                      <em className="qv-num">×{qty}</em>
                    </div>
                  ))}
                </div>

                {/* Featured Prize Label */}
                <div className="qvp-mile-featured" title={m.featuredLabel}>
                  {m.featuredLabel}
                </div>

                {/* Currency Chips */}
                <div className="qvp-mile-chips qv-num">
                  {rw.gold ? <span className="qv-loot-chip gold">🪙 {fmt(rw.gold)}</span> : null}
                  {rw.gems ? <span className="qv-loot-chip gem">💎 {fmt(rw.gems)}</span> : null}
                </div>

                {/* Progress Bar */}
                <div className="qvp-mile-prog">
                  <div className="qvd-bar">
                    <div
                      className={`qvd-bar-fill ${claimed ? 'green' : ready ? 'gold' : 'aqua-gold'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="qvd-q-prog-meta qv-num">
                    <span>{pct}%</span>
                    <b>
                      {cur}/{m.target}
                    </b>
                  </div>
                </div>

                {/* Action Button */}
                {claimed ? (
                  <span className="qvd-state-pill compact claimed">✓ Đã nhận</span>
                ) : ready ? (
                  <button type="button" className="qvd-claim-btn compact" onClick={() => onClaim(m)}>
                    🎁 Nhận Quà Mốc {m.target}
                  </button>
                ) : (
                  <span className="qvd-state-pill compact locked qv-num">
                    Thiếu {m.target - totalDiscovered} loài
                  </span>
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
// 🏅 THÀNH TỰU CÂU CÁ — CRISP 2-COLUMN GILDED GLASS LAYOUT (ZERO CLIPPING)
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
  const diamondCount = FISHING_ACHIEVEMENTS.filter((a) => achNextTier(g, a.id) < 0).length;
  const starPct = totalStars > 0 ? Math.round((earnedStars / totalStars) * 100) : 0;

  return (
    <section className="qv-card qva-wrap">
      <div className="qv-sec-head">
        <div className="qv-sec-title">
          <span className="qv-sec-badge gold">🏅 VINH DANH</span>
          <div>
            <h2>Thành Tựu Ngư Thủ 4 Bậc Sao</h2>
            <p>
              Chinh phục 4 bậc {ACH_TIERS.map((t) => `${t.emoji} ${t.gems}💎`).join(' → ')} · Bậc Kim Cương mở{' '}
              <b>Danh Hiệu Sử Thi</b>!
            </p>
          </div>
        </div>
        <span className="qv-pts-pill qv-num">
          ⭐ <b>{earnedStars}</b>/{totalStars} bậc
        </span>
      </div>

      <div className="qva-grid">
        {list.map((a) => {
          const t = achNextTier(g, a.id);
          const val = a.stat(g);
          const done = t < 0;
          const goal = done ? a.goals[3] : a.goals[t];
          const ready = achClaimable(g, a.id);
          const pct = Math.min(100, Math.round((Math.min(val, goal) / Math.max(1, goal)) * 100));
          const tierCount = g.achievements[a.id] ?? 0;

          return (
            <article key={a.id} className={`qva-card ${done ? 'is-done' : ready ? 'is-ready' : ''}`}>
              <div className="qva-top">
                <span className="qva-ico">{a.emoji}</span>
                <div className="qva-meta">
                  <div className="qva-title-row">
                    <h3>{a.name}</h3>
                    <div className="qva-stars" aria-label={`Đạt ${tierCount}/4 bậc`}>
                      {ACH_TIERS.map((tt, idx) => (
                        <span
                          key={tt.name}
                          className={`qva-star ${idx < tierCount ? 'on' : idx === t && ready ? 'next' : ''}`}
                          title={`${tt.name}: ${fmt(a.goals[idx])} (+${tt.gems} 💎)`}
                        >
                          {tt.emoji}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="qva-desc">{a.desc.replace('{n}', fmt(goal))}</p>
                </div>
              </div>

              <div className="qva-bottom">
                <div className="qva-prog">
                  <div className="qvd-bar">
                    <div
                      className={`qvd-bar-fill ${done ? 'green' : ready ? 'gold' : 'aqua-gold'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="qvd-q-prog-meta qv-num">
                    <span className="qva-title-hint">🏷️ « {a.title} »</span>
                    <b>
                      {fmt(Math.min(val, goal))} / {fmt(goal)}
                    </b>
                  </div>
                </div>

                <div className="qva-action">
                  {done ? (
                    <span className="qvd-state-pill compact claimed">✓ Kim Cương</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="qvd-claim-btn compact"
                      onClick={() => {
                        if (act((state) => claimAchievement(state, a.id))) sfx.levelUp();
                      }}
                    >
                      ✨ {ACH_TIERS[t].emoji} +{ACH_TIERS[t].gems} 💎
                    </button>
                  ) : (
                    <span className="qvd-state-pill compact locked qv-num">
                      {ACH_TIERS[t].emoji} +{ACH_TIERS[t].gems} 💎
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        {/* Symmetrical 8th Slot: Royal Prestige Hall of Honor Summary */}
        <article className="qva-card qva-summary-card">
          <div className="qva-top">
            <span className="qva-ico crown">👑</span>
            <div className="qva-meta">
              <div className="qva-title-row">
                <h3>Điện Vinh Danh Ngư Thủ</h3>
                <span className="qva-sum-pct qv-num">{starPct}%</span>
              </div>
              <p className="qva-desc">
                Đã mở <b className="qv-num">{diamondCount}/{FISHING_ACHIEVEMENTS.length}</b> Danh Hiệu Sử Thi ·{' '}
                <b className="qv-num">{earnedStars}/{totalStars}</b> bậc sao
              </p>
            </div>
          </div>

          <div className="qva-bottom">
            <div className="qva-prog">
              <div className="qvd-bar">
                <div className="qvd-bar-fill gold" style={{ width: `${starPct}%` }} />
              </div>
              <div className="qvd-q-prog-meta">
                <span className="qva-title-hint">Trang bị danh hiệu tại Hồ Sơ Cần Thủ</span>
              </div>
            </div>
            <div className="qva-action">
              <button
                type="button"
                className="qvp-nav-btn qva-profile-btn"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'character');
                }}
              >
                👤 Hồ Sơ →
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

// ============================================================================
// 🎁 QUÀ ONLINE & VÒNG QUAY — CRISP 2-COLUMN GILDED GLASS SPLIT (ZERO CLIPPING)
// ============================================================================

function OnlineGiftsView() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const mins = Math.floor(g.online.ms / 60_000);
  const maxMin = ONLINE_GIFTS[ONLINE_GIFTS.length - 1].min;
  const totalPct = Math.min(100, Math.round((g.online.ms / (maxMin * 60_000)) * 100));

  return (
    <div className="qvg-split">
      {/* LEFT COLUMN (46%): 4 Online Gifts in Sleek 2×2 Gilded Glass Grid */}
      <section className="qv-card qvg-online-col">
        <div className="qv-sec-head">
          <div className="qv-sec-title">
            <span className="qv-sec-badge gold">⏰ ONLINE</span>
            <div>
              <h2>Quà Online Thả Câu Hôm Nay</h2>
              <p>Làm mới 0h mỗi ngày · Tặng Vàng, Kim Cương &amp; Mồi Long Châu</p>
            </div>
          </div>
          <span className="qv-pts-pill qv-num">
            ⏱️ <b>{mins}</b>/{maxMin}p
          </span>
        </div>

        <div className="qvg-timeline">
          <div className="qvd-bar">
            <div className="qvd-bar-fill gold" style={{ width: `${totalPct}%` }} />
          </div>
        </div>

        <div className="qvg-grid">
          {ONLINE_GIFTS.map((x, i) => {
            const claimed = g.online.claimed.includes(i);
            const ready = onlineGiftReady(g, i);
            const rw = onlineGiftReward(g, i);
            const baitEntries = Object.entries(rw.items ?? {});
            const targetMs = x.min * 60_000;
            const pct = Math.min(100, Math.round((g.online.ms / targetMs) * 100));
            const remMin = Math.max(1, Math.ceil((targetMs - g.online.ms) / 60_000));
            const isGrand = i === ONLINE_GIFTS.length - 1;

            return (
              <article
                key={x.min}
                className={`qvg-card ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''} ${
                  isGrand ? 'is-grand' : ''
                }`}
              >
                <div className="qvg-top">
                  <div className="qvg-time-badge qv-num">
                    <span>{claimed ? '✅' : ready ? '🎁' : isGrand ? '👑' : '⏰'}</span>
                    <div>
                      <b>Mốc {x.min} Phút</b>
                      <small>{isGrand ? 'Đại Quà Online' : `Đủ ${x.min} phút`}</small>
                    </div>
                  </div>
                  <span className={`qvg-pct-pill qv-num ${claimed ? 'done' : ready ? 'ready' : ''}`}>
                    {claimed ? '✓ Xong' : ready ? 'Mở!' : `${pct}%`}
                  </span>
                </div>

                {/* Visual Bait + Currency Showcase */}
                <div className="qvg-loot-row">
                  <div className="qvg-baits">
                    {baitEntries.map(([baitId, qty]) => (
                      <div key={baitId} className="qvg-bait-pill" title={`${shortBaitName(baitId)} ×${qty}`}>
                        <BaitVisual baitId={baitId} size={28} />
                        <b className="qv-num">×{qty}</b>
                      </div>
                    ))}
                  </div>
                  <div className="qvg-currencies qv-num">
                    {rw.gold ? <span className="qv-loot-chip gold">🪙 {fmt(rw.gold)}</span> : null}
                    {rw.gems ? <span className="qv-loot-chip gem">💎 {fmt(rw.gems)}</span> : null}
                  </div>
                </div>

                <div className="qvg-bait-caption">
                  {baitEntries.map(([baitId, qty]) => `${shortBaitName(baitId)} ×${qty}`).join(' · ')}
                </div>

                <div className="qvd-bar">
                  <div
                    className={`qvd-bar-fill ${claimed ? 'green' : ready ? 'gold' : 'aqua-gold'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="qvg-foot">
                  {claimed ? (
                    <span className="qvd-state-pill compact claimed">✓ Đã nhận</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="qvd-claim-btn compact"
                      onClick={() => {
                        if (act((state) => claimOnlineGift(state, i))) sfx.levelUp();
                      }}
                    >
                      ✨ Nhận Quà {x.min}p
                    </button>
                  ) : (
                    <span className="qvd-state-pill compact locked qv-num">
                      Còn ~{remMin} phút nữa
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* RIGHT COLUMN (54%): Companion Lucky Wheel */}
      <section className="qv-card qvg-wheel-card">
        <LuckyWheel />
      </section>
    </div>
  );
}

// ============================================================================
// 🎨 STYLES — LOGIN CALENDAR & MODAL (Tự nhúng để LoginModal chạy độc lập)
// ============================================================================

const LOGIN_CALENDAR_CSS = `
@keyframes qvlPulseGlow {
  0%, 100% {
    box-shadow: 0 0 0 1px rgba(253, 224, 71, 0.72), 0 8px 24px rgba(245, 158, 11, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35);
  }
  50% {
    box-shadow: 0 0 0 2px rgba(254, 240, 138, 0.96), 0 12px 32px rgba(251, 191, 36, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.52);
  }
}

@keyframes qvlShimmer {
  0% { transform: translateX(-135%) skewX(-18deg); }
  100% { transform: translateX(240%) skewX(-18deg); }
}

@keyframes qvlRayRotate {
  from { transform: translate(-50%, -50%) rotate(0deg); }
  to { transform: translate(-50%, -50%) rotate(360deg); }
}

/* Wider Luxury Container for Daily Welcome LoginModal */
.sheet.modal.qvl-modal-sheet {
  width: min(980px, 94vw);
  max-width: min(980px, 94vw);
  padding: 14px 18px 16px;
  border: 1.5px solid rgba(234, 179, 8, 0.45);
  box-shadow: 0 28px 70px rgba(2, 6, 23, 0.72), 0 0 40px rgba(245, 158, 11, 0.14), inset 0 1px 0 rgba(254, 240, 138, 0.28);
}

.sheet.modal.qvl-modal-sheet .sheet-head {
  padding-bottom: 9px;
  margin-bottom: 10px;
}

.qvl-modal-banner {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  min-height: 58px;
  margin-bottom: 10px;
  border: 1px solid rgba(251, 191, 36, 0.48);
  box-shadow: 0 10px 24px rgba(2, 6, 23, 0.45), inset 0 1px 0 rgba(254, 240, 138, 0.28);
}

.qvl-modal-banner-art {
  position: absolute;
  inset: 0;
  background: url('/assets/events/banner_quests.jpg') right center / cover no-repeat;
  transform: scale(1.03);
}

.qvl-modal-banner-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    96deg,
    rgba(5, 10, 28, 0.96) 0%,
    rgba(11, 22, 48, 0.84) 55%,
    rgba(11, 22, 48, 0.30) 100%
  );
}

.qvl-modal-banner-body {
  position: relative;
  z-index: 1;
  padding: 10px 15px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-width: 82%;
}

.qvl-modal-kicker {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.12em;
  color: #fde68a;
}

.qvl-modal-banner-body strong {
  font-size: 13.5px;
  font-weight: 800;
  color: #fffbeb;
  text-shadow: 0 2px 10px rgba(2, 6, 23, 0.8);
}

/* ==================== 2-COLUMN EDITORIAL SPLIT (57% / 43%) ==================== */
.qvl-wrap {
  width: 100%;
}

.qvl-split {
  display: grid;
  grid-template-columns: 57fr 43fr;
  gap: 13px;
  align-items: stretch;
}

.qvl-left-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.qvl-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.qvl-head-left {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.qvl-kicker {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.12em;
  color: #fbbf24;
}

.qvl-head-left h2 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 900;
  color: #fef9e7;
}

.qvl-streak-dots {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid rgba(251, 191, 36, 0.30);
}

.qvl-dot {
  width: 21px;
  height: 21px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 800;
  background: rgba(30, 41, 59, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #94a3b8;
}

.qvl-dot.done {
  background: linear-gradient(135deg, #10b981, #059669);
  border-color: #6ee7b7;
  color: #022c22;
}

.qvl-dot.today {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: #fef9c3;
  color: #1c1004;
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.72);
}

.qvl-dot.grand:not(.done):not(.today) {
  border-color: rgba(253, 224, 71, 0.65);
  background: rgba(88, 28, 135, 0.55);
  color: #fde68a;
  font-size: 10.5px;
}

/* 3x2 Luxury Metallic Cards (Days 1-6) */
.qvl-grid-6 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 9px;
  flex: 1;
}

.qvl-card {
  position: relative;
  border-radius: 15px;
  padding: 9px 10px 9px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 24%, color-mix(in srgb, var(--qvl-accent, #38bdf8) 22%, transparent), transparent 64%),
    linear-gradient(162deg, rgba(22, 31, 52, 0.90) 0%, rgba(10, 15, 30, 0.96) 100%);
  border: 1px solid color-mix(in srgb, var(--qvl-accent, #38bdf8) 38%, rgba(255, 255, 255, 0.14));
  box-shadow: 0 8px 22px rgba(2, 6, 23, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.16);
  transition: transform 0.16s ease, border-color 0.16s ease, filter 0.16s ease;
}

.qvl-card.is-featured {
  background:
    radial-gradient(circle at 50% 20%, color-mix(in srgb, var(--qvl-accent, #f472b6) 32%, transparent), transparent 66%),
    linear-gradient(155deg, rgba(52, 24, 68, 0.78) 0%, rgba(11, 16, 34, 0.96) 100%);
  border-color: color-mix(in srgb, var(--qvl-accent, #f472b6) 60%, rgba(254, 240, 138, 0.28));
}

.qvl-card.is-today {
  cursor: pointer;
  border-color: rgba(253, 224, 71, 0.92);
  background:
    radial-gradient(circle at 50% 22%, rgba(251, 191, 36, 0.34), transparent 64%),
    linear-gradient(160deg, rgba(72, 46, 14, 0.78) 0%, rgba(13, 18, 36, 0.96) 100%);
  animation: qvlPulseGlow 2.1s ease-in-out infinite;
}

.qvl-card.is-today:hover {
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.qvl-card.is-done {
  background:
    radial-gradient(circle at 50% 22%, rgba(16, 185, 129, 0.20), transparent 64%),
    linear-gradient(160deg, rgba(14, 46, 40, 0.72) 0%, rgba(10, 16, 32, 0.92) 100%);
  border-color: rgba(52, 211, 153, 0.48);
}

.qvl-card.is-locked {
  opacity: 0.9;
}

.qvl-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.qvl-day-pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #e2e8f0;
  font-size: 10px;
  font-weight: 800;
}

.qvl-feat-pill {
  padding: 2px 6px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(244, 114, 182, 0.28), rgba(251, 191, 36, 0.28));
  border: 1px solid rgba(253, 224, 71, 0.56);
  color: #fef08a;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.qvl-rar-pill {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.05em;
}

.qvl-visual-stage {
  position: relative;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 1px 0;
}

.qvl-wrap.is-compact .qvl-visual-stage {
  height: 48px;
}

.qvl-visual-halo {
  position: absolute;
  width: 52px;
  height: 52px;
  border-radius: 999px;
  background: radial-gradient(circle, color-mix(in srgb, var(--qvl-accent, #38bdf8) 44%, transparent), transparent 72%);
  pointer-events: none;
}

.qvl-bait-center,
.qvl-reel-combo {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qvl-qty-pill {
  position: absolute;
  right: -10px;
  bottom: -2px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.90);
  border: 1px solid rgba(251, 191, 36, 0.62);
  color: #fde68a;
  font-size: 10px;
  font-weight: 900;
}

.qvl-sub-bait {
  position: absolute;
  right: -16px;
  bottom: -3px;
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 1px 5px 1px 3px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.94);
  border: 1px solid rgba(251, 113, 133, 0.58);
}

.qvl-sub-bait b {
  font-size: 9.5px;
  color: #fda4af;
}

.qvl-item-name {
  text-align: center;
  font-size: 12px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvl-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
}

.qvl-chip {
  padding: 2px 6px;
  border-radius: 7px;
  font-size: 10.5px;
  font-weight: 800;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.qvl-chip.gold {
  background: rgba(251, 191, 36, 0.16);
  border-color: rgba(251, 191, 36, 0.42);
  color: #fde68a;
}

.qvl-chip.gem {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.42);
  color: #bae6fd;
}

.qvl-chip.fire {
  background: rgba(244, 63, 94, 0.18);
  border-color: rgba(251, 113, 133, 0.44);
  color: #fecdd3;
}

.qvl-card-foot {
  margin-top: auto;
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

.qvl-stamp-done,
.qvl-stamp-claim,
.qvl-stamp-lock {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 5px 8px;
  border-radius: 9px;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.02em;
}

.qvl-stamp-done {
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.52);
  color: #6ee7b7;
}

.qvl-stamp-claim {
  position: relative;
  overflow: hidden;
  cursor: pointer;
  background: linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #f97316 100%);
  border: 1px solid rgba(254, 249, 195, 0.85);
  color: #1c1004;
  box-shadow: 0 5px 16px rgba(245, 158, 11, 0.42);
}

.qvl-stamp-claim::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 42%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.52), transparent);
  animation: qvlShimmer 2.4s ease-in-out infinite;
}

.qvl-stamp-lock {
  background: rgba(2, 6, 23, 0.54);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #94a3b8;
}

/* ==================== RIGHT COLUMN (43%): DAY 7 GRAND PRIZE THRONE ==================== */
.qvl-throne {
  position: relative;
  border-radius: 18px;
  overflow: hidden;
  border: 1.5px solid rgba(253, 224, 71, 0.72);
  box-shadow:
    0 18px 44px rgba(2, 6, 23, 0.62),
    0 0 32px rgba(245, 158, 11, 0.22),
    inset 0 1px 0 rgba(254, 249, 195, 0.42);
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.qvl-throne.is-today {
  animation: qvlPulseGlow 2s ease-in-out infinite;
}

.qvl-throne.is-done {
  border-color: rgba(52, 211, 153, 0.68);
}

.qvl-throne-bg {
  position: absolute;
  inset: 0;
  background: url('/assets/events/stage_fortune_palace.jpg') center / cover no-repeat;
  transform: scale(1.03);
}

.qvl-throne-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 34%, rgba(251, 191, 36, 0.24), transparent 56%),
    radial-gradient(circle at 50% 62%, rgba(244, 114, 182, 0.16), transparent 52%),
    linear-gradient(
      180deg,
      rgba(6, 10, 28, 0.76) 0%,
      rgba(10, 14, 38, 0.54) 36%,
      rgba(8, 12, 32, 0.84) 72%,
      rgba(5, 8, 22, 0.96) 100%
    );
}

.qvl-throne-rays {
  position: absolute;
  left: 50%;
  top: 38%;
  width: 520px;
  height: 520px;
  background: repeating-conic-gradient(
    from 0deg,
    rgba(253, 224, 71, 0.11) 0deg 10deg,
    transparent 10deg 26deg,
    rgba(244, 114, 182, 0.07) 26deg 34deg,
    transparent 34deg 52deg
  );
  pointer-events: none;
  animation: qvlRayRotate 34s linear infinite;
}

.qvl-throne-filigree {
  position: absolute;
  inset: 5px;
  border-radius: 13px;
  border: 1px solid rgba(254, 240, 138, 0.22);
  pointer-events: none;
}

.qvl-throne-inner {
  position: relative;
  z-index: 1;
  padding: 13px 14px 13px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 9px;
  height: 100%;
}

.qvl-throne-top {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.qvl-throne-ribbon {
  width: 100%;
  text-align: center;
  padding: 5px 10px;
  border-radius: 10px;
  background: linear-gradient(135deg, #fef08a 0%, #f59e0b 52%, #d97706 100%);
  color: #1c1004;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.05em;
  box-shadow: 0 5px 18px rgba(245, 158, 11, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.65);
}

.qvl-throne-sub-pills {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
}

.qvl-day7-ssr {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(244, 114, 182, 0.24);
  border: 1px solid rgba(244, 114, 182, 0.58);
  color: #fbcfe8;
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
}

.qvl-throne-tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 800;
}

.qvl-throne-tag.done {
  background: rgba(16, 185, 129, 0.26);
  border: 1px solid rgba(52, 211, 153, 0.56);
  color: #6ee7b7;
}

.qvl-throne-tag.ready {
  background: rgba(251, 191, 36, 0.28);
  border: 1px solid rgba(253, 224, 71, 0.72);
  color: #fef08a;
}

.qvl-throne-tag.lock {
  background: rgba(2, 6, 23, 0.66);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #cbd5e1;
}

/* Centerpiece Showcase: Rod + Sakura Wings */
.qvl-throne-stage {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.qvl-throne-rod-pedestal {
  position: relative;
  padding: 10px 12px 9px;
  border-radius: 14px;
  background:
    radial-gradient(circle at 50% 42%, rgba(253, 224, 71, 0.24), transparent 68%),
    rgba(6, 10, 26, 0.74);
  border: 1px solid rgba(253, 224, 71, 0.50);
  backdrop-filter: blur(8px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.30);
}

.qvl-throne-spotlight {
  position: absolute;
  width: 180px;
  height: 70px;
  top: 8px;
  border-radius: 999px;
  background: radial-gradient(ellipse, rgba(251, 191, 36, 0.32), transparent 72%);
  pointer-events: none;
}

.qvl-throne-rod-cap {
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.qvl-throne-rod-cap b {
  font-size: 13.5px;
  font-weight: 900;
  color: #fffbeb;
  text-shadow: 0 2px 8px rgba(2, 6, 23, 0.85);
}

.qvl-throne-wings-row {
  padding: 8px 11px;
  border-radius: 13px;
  background:
    linear-gradient(135deg, rgba(244, 114, 182, 0.18), rgba(8, 12, 30, 0.80));
  border: 1px solid rgba(244, 114, 182, 0.48);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  gap: 10px;
}

.qvl-throne-wings-ico {
  width: 54px;
  height: 54px;
  border-radius: 12px;
  background: radial-gradient(circle, rgba(244, 114, 182, 0.28), rgba(2, 6, 23, 0.65));
  border: 1px solid rgba(249, 168, 212, 0.44);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.qvl-wrap.is-compact .qvl-throne-wings-ico {
  width: 48px;
  height: 48px;
}

.qvl-d7-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.qvl-d7-rar {
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.qvl-d7-rar.ssr {
  color: #fde047;
}

.qvl-d7-rar.sr {
  color: #f9a8d4;
}

.qvl-d7-meta b {
  font-size: 13px;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.2;
}

.qvl-d7-meta small {
  font-size: 10.5px;
  color: #e2e8f0;
  line-height: 1.25;
}

/* Bold Luxury Reward Strip */
.qvl-throne-vault {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.qvl-vault-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 12px;
  backdrop-filter: blur(8px);
}

.qvl-vault-pill.gem {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.26), rgba(6, 12, 32, 0.84));
  border: 1px solid rgba(56, 189, 248, 0.56);
  box-shadow: 0 4px 16px rgba(14, 165, 233, 0.20);
}

.qvl-vault-pill.gold {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.26), rgba(16, 12, 24, 0.84));
  border: 1px solid rgba(253, 224, 71, 0.56);
  box-shadow: 0 4px 16px rgba(245, 158, 11, 0.22);
}

.qvl-vault-ico {
  font-size: 20px;
  line-height: 1;
}

.qvl-vault-pill b {
  display: block;
  font-size: 14px;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.1;
}

.qvl-vault-pill small {
  display: block;
  font-size: 10px;
  color: #cbd5e1;
  font-weight: 700;
}

/* Throne Footer: Progress Tracker + Shimmering Golden Claim CTA */
.qvl-throne-footer {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.qvl-throne-prog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #e2e8f0;
  font-weight: 700;
}

.qvl-throne-prog-head b {
  color: #fde68a;
}

.qvl-throne-prog-head em {
  font-style: normal;
  font-weight: 900;
  color: #fef08a;
}

.qvl-throne-bar {
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(253, 224, 71, 0.28);
  overflow: hidden;
}

.qvl-throne-bar > div {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b 0%, #fde047 65%, #fef9c3 100%);
  box-shadow: 0 0 12px rgba(253, 224, 71, 0.65);
  transition: width 0.35s ease;
}

.qvl-master-btn {
  position: relative;
  overflow: hidden;
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 900;
  letter-spacing: 0.03em;
  transition: transform 0.15s ease, filter 0.15s ease;
}

.qvl-master-btn.is-ready {
  cursor: pointer;
  background: linear-gradient(135deg, #fef08a 0%, #fbbf24 46%, #f97316 100%);
  border-color: rgba(254, 249, 195, 0.88);
  color: #1c1004;
  box-shadow: 0 10px 26px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.65);
}

.qvl-master-btn.is-ready::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 42%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.52), transparent);
  animation: qvlShimmer 2.6s ease-in-out infinite;
}

.qvl-master-btn.is-ready:hover {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.qvl-master-btn.is-done {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.42);
  color: #a7f3d0;
  cursor: default;
}

@media (max-width: 900px) {
  .qvl-split {
    grid-template-columns: 1fr;
  }
  .qvl-modal-banner-body {
    max-width: 100%;
  }
}

@media (max-width: 560px) {
  .qvl-grid-6 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto;
  }
  .qvl-card-top {
    flex-wrap: wrap;
    gap: 4px;
  }
  .qvl-stamp-claim {
    min-height: 34px;
    padding: 6px 10px;
  }
}
@media (max-width: 420px) {
  .qvl-throne-vault {
    grid-template-columns: 1fr;
  }
}
`;

// ============================================================================
// 🎨 STYLES — MAIN QUESTS VIEW (MUSEUM-GRADE ZERO-SCROLL EDITORIAL LUXURY HUB)
// ============================================================================

const QUESTS_VIEW_CSS = `
@keyframes qvPulseGold {
  0%, 100% {
    box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.58), 0 8px 22px rgba(245, 158, 11, 0.22);
  }
  50% {
    box-shadow: 0 0 0 2px rgba(254, 240, 138, 0.90), 0 12px 28px rgba(251, 191, 36, 0.42);
  }
}

@keyframes qvPulseCrimson {
  0%, 100% {
    box-shadow: 0 0 0 1px rgba(251, 113, 133, 0.65), 0 8px 24px rgba(225, 29, 72, 0.28);
  }
  50% {
    box-shadow: 0 0 0 2px rgba(253, 224, 71, 0.88), 0 12px 32px rgba(244, 63, 94, 0.44);
  }
}

@keyframes qvBlinkDot {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.42; transform: scale(0.78); }
}

.qv-root {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.qv-num {
  font-variant-numeric: tabular-nums;
}

/* ==================== 1. SLEEK COMPACT ILLUSTRATED TOP HERO (~114px) ==================== */
.qv-hero {
  position: relative;
  min-height: 112px;
  border-radius: 18px;
  overflow: hidden;
  border: 1.5px solid rgba(234, 179, 8, 0.52);
  box-shadow:
    0 14px 36px rgba(2, 6, 23, 0.52),
    0 0 26px rgba(245, 158, 11, 0.12),
    inset 0 1px 0 rgba(254, 249, 195, 0.32);
  display: flex;
  align-items: stretch;
}

.qv-hero-art {
  position: absolute;
  inset: 0;
  background: url('/assets/events/banner_quests.jpg') right center / cover no-repeat;
  transform: scale(1.02);
}

.qv-hero-scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      96deg,
      rgba(5, 10, 28, 0.96) 0%,
      rgba(9, 19, 44, 0.86) 44%,
      rgba(10, 21, 46, 0.34) 76%,
      rgba(6, 12, 28, 0.24) 100%
    ),
    linear-gradient(180deg, rgba(251, 191, 36, 0.10) 0%, transparent 42%, rgba(2, 6, 23, 0.52) 100%);
}

.qv-hero-filigree {
  position: absolute;
  inset: 4px;
  border-radius: 13px;
  border: 1px solid rgba(254, 240, 138, 0.18);
  pointer-events: none;
}

.qv-hero-content {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: 12px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.qv-hero-left {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  flex: 1;
}

.qv-hero-pills {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.qv-frenzy-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.24);
  border: 1px solid rgba(56, 189, 248, 0.56);
  backdrop-filter: blur(8px);
  color: #e0f2fe;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
}

.qv-frenzy-pill.is-live {
  background: rgba(245, 158, 11, 0.28);
  border-color: rgba(253, 224, 71, 0.78);
  color: #fef08a;
}

.qv-pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
  box-shadow: 0 0 10px currentColor;
  animation: qvBlinkDot 1.35s ease-in-out infinite;
}

.qv-season-pill {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(251, 191, 36, 0.38);
  color: #fde68a;
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.qv-hero-title {
  margin: 0;
  font-size: clamp(18px, 2.2vw, 23px);
  font-weight: 900;
  letter-spacing: 0.015em;
  line-height: 1.12;
  background: linear-gradient(180deg, #ffffff 0%, #fef3c7 52%, #f59e0b 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 10px rgba(2, 6, 23, 0.85));
}

.qv-hero-sub {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: #e2e8f0;
  text-shadow: 0 1px 6px rgba(2, 6, 23, 0.85);
}

.qv-hero-sub b {
  color: #fde68a;
}

.qv-hero-sub i {
  font-style: normal;
  color: rgba(148, 163, 184, 0.65);
}

.qv-hero-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 7px;
  flex-shrink: 0;
}

.qv-wallet-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qv-wallet-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  backdrop-filter: blur(12px);
  font-size: 12px;
  font-weight: 800;
  box-shadow: 0 5px 16px rgba(2, 6, 23, 0.45);
}

.qv-wallet-chip.gold {
  background: rgba(12, 18, 36, 0.82);
  border: 1px solid rgba(251, 191, 36, 0.58);
  color: #fde68a;
}

.qv-wallet-chip.gem {
  background: rgba(12, 18, 36, 0.82);
  border: 1px solid rgba(56, 189, 248, 0.58);
  color: #bae6fd;
}

.qv-festival-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 11px;
  border: 1px solid rgba(254, 249, 195, 0.78);
  background: linear-gradient(135deg, #fef08a 0%, #f59e0b 52%, #f97316 100%);
  color: #1c1004;
  font-size: 12.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 8px 22px rgba(249, 115, 22, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.6);
  transition: transform 0.14s ease, filter 0.14s ease;
}

.qv-festival-cta em {
  font-style: normal;
  font-size: 14px;
}

.qv-festival-cta:hover {
  transform: translateY(-1px);
  filter: brightness(1.07);
}

/* ==================== 2. SLEEK GILDED 5-TAB BAR ==================== */
.qv-nav {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  padding: 4px;
  border-radius: 14px;
  background: rgba(6, 11, 26, 0.82);
  border: 1px solid rgba(234, 179, 8, 0.24);
  box-shadow: 0 8px 22px rgba(2, 6, 23, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.qv-nav-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 8px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
  min-width: 0;
}

.qv-nav-btn:hover {
  background: rgba(30, 41, 59, 0.62);
  color: #f1f5f9;
}

.qv-nav-btn.on {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.22) 0%, rgba(14, 165, 233, 0.24) 100%);
  border-color: rgba(253, 224, 71, 0.62);
  color: #fffbeb;
  box-shadow: 0 5px 16px rgba(245, 158, 11, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.26);
}

.qv-nav-ico {
  font-size: 13.5px;
  flex-shrink: 0;
}

.qv-nav-lbl {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qv-nav-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f43f5e 0%, #f59e0b 100%);
  border: 1px solid rgba(254, 240, 138, 0.78);
  color: #ffffff;
  font-size: 10px;
  font-weight: 900;
  box-shadow: 0 2px 10px rgba(244, 63, 94, 0.58);
  flex-shrink: 0;
}

/* ==================== SHARED STAGE & GILDED OBSIDIAN CARDS ==================== */
.qv-stage {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.qv-card {
  padding: 12px 14px;
  border-radius: 16px;
  background: linear-gradient(160deg, rgba(12, 19, 38, 0.88) 0%, rgba(9, 14, 30, 0.80) 100%);
  border: 1px solid rgba(234, 179, 8, 0.22);
  box-shadow: 0 10px 28px rgba(2, 6, 23, 0.34), inset 0 1px 0 rgba(254, 249, 195, 0.12);
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.qv-checkin-shell {
  padding: 13px 14px;
  background:
    radial-gradient(circle at 86% 14%, rgba(251, 191, 36, 0.14), transparent 44%),
    linear-gradient(160deg, rgba(13, 20, 40, 0.90) 0%, rgba(8, 13, 28, 0.86) 100%);
  border-color: rgba(251, 191, 36, 0.34);
}

.qv-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.qv-sec-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.qv-sec-title h2 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 900;
  color: #fef9e7;
  line-height: 1.2;
}

.qv-sec-title p {
  margin: 1px 0 0;
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.25;
}

.qv-sec-badge {
  padding: 3px 8px;
  border-radius: 8px;
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
  white-space: nowrap;
  flex-shrink: 0;
}

.qv-sec-badge.gold {
  background: rgba(251, 191, 36, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.50);
  color: #fde68a;
}

.qv-sec-badge.cyan {
  background: rgba(14, 165, 233, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.50);
  color: #bae6fd;
}

.qv-head-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.qv-pts-pill {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.48);
  color: #fde68a;
  font-size: 11.5px;
  font-weight: 800;
  white-space: nowrap;
}

.qv-pts-pill b {
  color: #ffffff;
  font-weight: 900;
}

.qv-timer-pill {
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(22, 31, 52, 0.80);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #bae6fd;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.qv-loot-chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.qv-loot-chip.gold {
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.40);
  color: #fde68a;
}

.qv-loot-chip.gem {
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.40);
  color: #bae6fd;
}

/* Compact 1-Line Check-In Reminder Banner */
.qv-checkin-nudge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 12px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.22) 0%, rgba(244, 114, 182, 0.14) 55%, rgba(12, 18, 36, 0.88) 100%);
  border: 1px solid rgba(253, 224, 71, 0.56);
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.16);
}

.qv-nudge-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.qv-nudge-ico {
  font-size: 16px;
  flex-shrink: 0;
}

.qv-nudge-inline {
  display: flex;
  align-items: baseline;
  gap: 7px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.qv-nudge-inline b {
  font-size: 12px;
  color: #fef08a;
  flex-shrink: 0;
}

.qv-nudge-inline small {
  font-size: 11.5px;
  color: #e2e8f0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qv-nudge-btn {
  padding: 5px 12px;
  border-radius: 9px;
  border: 1px solid rgba(254, 249, 195, 0.78);
  background: linear-gradient(135deg, #fde047 0%, #f59e0b 100%);
  color: #1c1004;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

/* ==================== TAB 1: 2-COLUMN BATTLE-PASS SPLIT (48% / 52%) ==================== */
.qvd-split {
  display: grid;
  grid-template-columns: 48fr 52fr;
  gap: 12px;
  align-items: stretch;
}

.qvd-left-col,
.qvd-right-col {
  height: 100%;
}

.qv-bp-card {
  background:
    radial-gradient(circle at 88% 14%, rgba(251, 191, 36, 0.16), transparent 46%),
    linear-gradient(160deg, rgba(13, 20, 40, 0.90) 0%, rgba(9, 14, 30, 0.84) 100%);
  border-color: rgba(251, 191, 36, 0.34);
}

/* Left Column: Daily Quest Stack */
.qvd-quest-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  justify-content: space-between;
}

.qvd-quest-card {
  padding: 10px 12px;
  border-radius: 13px;
  background: linear-gradient(155deg, rgba(17, 24, 46, 0.88) 0%, rgba(10, 15, 30, 0.94) 100%);
  border: 1px solid rgba(255, 255, 255, 0.10);
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  flex: 1;
  justify-content: center;
}

.qvd-quest-card.is-ready {
  background: linear-gradient(155deg, rgba(251, 191, 36, 0.18), rgba(16, 23, 44, 0.92));
  border-color: rgba(253, 224, 71, 0.68);
  animation: qvPulseGold 2.2s ease-in-out infinite;
}

.qvd-quest-card.is-claimed {
  background: linear-gradient(155deg, rgba(16, 185, 129, 0.14), rgba(10, 16, 32, 0.82));
  border-color: rgba(52, 211, 153, 0.38);
  opacity: 0.86;
}

.qvd-q-top {
  display: flex;
  align-items: center;
  gap: 9px;
}

.qvd-q-ico {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 17px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(251, 191, 36, 0.22);
  flex-shrink: 0;
}

.qvd-q-info {
  min-width: 0;
  flex: 1;
}

.qvd-q-info h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvd-q-badges {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.qvd-gold-tag {
  padding: 2px 7px;
  border-radius: 7px;
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.42);
  color: #fde68a;
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
}

.qvd-pts-tag {
  padding: 2px 7px;
  border-radius: 7px;
  background: rgba(14, 165, 233, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.44);
  color: #bae6fd;
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
}

.qvd-q-bottom {
  display: flex;
  align-items: center;
  gap: 10px;
}

.qvd-q-prog {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qvd-q-action {
  flex-shrink: 0;
  min-width: 118px;
}

/* Right Column: Glowing Segmented Progress Rail (0 -> 100 ⚡) */
.qvd-seg-rail {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  padding: 6px 8px;
  border-radius: 12px;
  background: rgba(4, 8, 22, 0.68);
  border: 1px solid rgba(251, 191, 36, 0.20);
}

.qvd-seg-unit {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qvd-seg-track {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.90);
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.55);
}

.qvd-seg-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0ea5e9 0%, #2dd4bf 55%, #fbbf24 100%);
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.52);
  transition: width 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}

.qvd-seg-fill.final {
  background: linear-gradient(90deg, #f59e0b 0%, #f43f5e 60%, #fde047 100%);
  box-shadow: 0 0 14px rgba(244, 63, 94, 0.58);
}

.qvd-seg-node {
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #64748b;
  font-size: 9.5px;
  font-weight: 900;
  white-space: nowrap;
  flex-shrink: 0;
}

.qvd-seg-node.reached {
  border-color: rgba(251, 191, 36, 0.55);
  color: #fde68a;
}

.qvd-seg-node.ready {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: #fef9c3;
  color: #1c1004;
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.65);
}

.qvd-seg-node.claimed {
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(52, 211, 153, 0.55);
  color: #6ee7b7;
}

.qvd-seg-node.final:not(.claimed):not(.ready) {
  border-color: rgba(251, 113, 133, 0.45);
  color: #fda4af;
}

/* 2×2 Activity Chests Grid */
.qvd-chests-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 9px;
  flex: 1;
}

.qvd-chest-node {
  padding: 10px 11px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(18, 26, 48, 0.88) 0%, rgba(10, 15, 30, 0.94) 100%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10);
  transition: transform 0.15s ease, border-color 0.15s ease;
}

/* Mốc 100 ⚡ ĐẠI RƯƠNG — Glowing Crimson-Gold Royal Frame */
.qvd-chest-node.is-final {
  background:
    radial-gradient(circle at 86% 16%, rgba(244, 63, 94, 0.30), transparent 56%),
    radial-gradient(circle at 14% 84%, rgba(251, 191, 36, 0.22), transparent 56%),
    linear-gradient(155deg, rgba(64, 16, 36, 0.90) 0%, rgba(16, 13, 34, 0.96) 100%);
  border: 1.5px solid rgba(251, 113, 133, 0.65);
  box-shadow: 0 8px 24px rgba(225, 29, 72, 0.22), inset 0 1px 0 rgba(254, 240, 138, 0.34);
}

.qvd-chest-node.is-ready {
  border-color: rgba(253, 224, 71, 0.88);
  background:
    radial-gradient(circle at 50% 20%, rgba(251, 191, 36, 0.26), transparent 65%),
    linear-gradient(160deg, rgba(64, 40, 12, 0.78) 0%, rgba(14, 20, 38, 0.94) 100%);
  animation: qvPulseGold 2s ease-in-out infinite;
}

.qvd-chest-node.is-final.is-ready {
  animation: qvPulseCrimson 1.9s ease-in-out infinite;
}

.qvd-chest-node.is-claimed {
  border-color: rgba(52, 211, 153, 0.44);
  background: linear-gradient(160deg, rgba(14, 54, 46, 0.56) 0%, rgba(10, 16, 32, 0.88) 100%);
}

.qvd-chest-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.qvd-chest-pts {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(251, 191, 36, 0.30);
  color: #fde68a;
  font-size: 10px;
  font-weight: 800;
}

.qvd-chest-pts.final {
  background: rgba(225, 29, 72, 0.30);
  border-color: rgba(253, 224, 71, 0.58);
  color: #fef08a;
}

.qvd-chest-tier {
  font-size: 10px;
  font-weight: 800;
  color: #94a3b8;
}

.qvd-chest-tier.mythic {
  color: #fde047;
  text-shadow: 0 0 10px rgba(244, 63, 94, 0.65);
}

.qvd-chest-stage {
  display: flex;
  align-items: center;
  gap: 9px;
}

.qvd-chest-orb {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  font-size: 21px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}

.qvd-chest-orb.final {
  background: linear-gradient(135deg, rgba(225, 29, 72, 0.34), rgba(245, 158, 11, 0.28));
  border-color: rgba(253, 224, 71, 0.58);
  box-shadow: 0 0 14px rgba(244, 63, 94, 0.36);
}

.qvd-chest-orb.pulse {
  border-color: rgba(253, 224, 71, 0.80);
  box-shadow: 0 0 16px rgba(251, 191, 36, 0.50);
}

.qvd-chest-loot-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.qvd-chest-loot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.qvd-chest-baits {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qvd-mini-bait {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.qvd-mini-bait b {
  position: absolute;
  right: -5px;
  bottom: -4px;
  padding: 0 4px;
  border-radius: 6px;
  background: #0f172a;
  border: 1px solid rgba(251, 191, 36, 0.56);
  color: #fde68a;
  font-size: 8.5px;
  font-weight: 900;
}

.qvd-chest-bait-label {
  font-size: 10.5px;
  color: #e2e8f0;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvd-chest-foot {
  margin-top: auto;
}

/* Shared Progress Bar & Action Controls */
.qvd-bar {
  height: 6.5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.qvd-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}

.qvd-bar-fill.aqua-gold {
  background: linear-gradient(90deg, #0ea5e9 0%, #2dd4bf 58%, #fbbf24 100%);
  box-shadow: 0 0 8px rgba(45, 212, 191, 0.35);
}

.qvd-bar-fill.gold {
  background: linear-gradient(90deg, #f59e0b, #fbbf24, #fde047);
  box-shadow: 0 0 10px rgba(251, 191, 36, 0.50);
}

.qvd-bar-fill.green {
  background: linear-gradient(90deg, #059669, #10b981, #34d399);
}

.qvd-q-prog-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10.5px;
  color: #94a3b8;
}

.qvd-q-prog-meta b {
  color: #f1f5f9;
  font-weight: 800;
}

.qvd-claim-btn {
  width: 100%;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid rgba(254, 249, 195, 0.78);
  background: linear-gradient(135deg, #fde047 0%, #f59e0b 55%, #f97316 100%);
  color: #1c1004;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.55);
  transition: transform 0.14s ease, filter 0.14s ease;
}

.qvd-claim-btn.compact {
  padding: 6px 9px;
  font-size: 11px;
}

.qvd-claim-btn.crimson {
  background: linear-gradient(135deg, #fde047 0%, #f43f5e 62%, #be123c 100%);
  color: #ffffff;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  box-shadow: 0 8px 22px rgba(225, 29, 72, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.qvd-claim-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.07);
}

.qvd-state-pill {
  display: block;
  width: 100%;
  text-align: center;
  padding: 6px 8px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.qvd-state-pill.compact {
  padding: 5.5px 8px;
  font-size: 10.5px;
}

.qvd-state-pill.claimed {
  background: rgba(16, 185, 129, 0.20);
  border: 1px solid rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
}

.qvd-state-pill.locked {
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #94a3b8;
}

/* ==================== TAB 3: 2-COLUMN PASSPORT BOOK SPLIT (42% / 58%) ==================== */
.qvp-split {
  display: grid;
  grid-template-columns: 42fr 58fr;
  gap: 12px;
  align-items: stretch;
}

.qvp-book-col,
.qvp-miles-col {
  height: 100%;
}

.qvp-cover {
  padding: 10px 12px;
  border-radius: 13px;
  background:
    radial-gradient(circle at 92% 16%, rgba(56, 189, 248, 0.22), transparent 50%),
    radial-gradient(circle at 12% 92%, rgba(251, 191, 36, 0.16), transparent 48%),
    linear-gradient(135deg, rgba(14, 23, 44, 0.94) 0%, rgba(14, 34, 52, 0.88) 100%);
  border: 1px solid rgba(251, 191, 36, 0.34);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.qvp-cover-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.qvp-cover-left {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.qvp-pill-row {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.qvp-stamp-pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.22);
  border: 1px solid rgba(56, 189, 248, 0.48);
  color: #bae6fd;
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.qvp-rank-pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.46);
  color: #fde68a;
  font-size: 9.5px;
  font-weight: 800;
}

.qvp-cover-left h2 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 900;
  color: #fef9e7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvp-cover-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
}

.qvp-cover-stat b {
  font-size: 19px;
  line-height: 1.05;
  font-weight: 900;
  color: #ffffff;
}

.qvp-cover-stat b span {
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 700;
}

.qvp-cover-stat em {
  font-style: normal;
  font-size: 10px;
  font-weight: 800;
  color: #2dd4bf;
}

.qvp-cover-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.qvp-meta-note {
  font-size: 11px;
  color: #cbd5e1;
  font-weight: 600;
}

.qvp-meta-note b {
  color: #f8fafc;
}

.qvp-ready-hl {
  font-style: normal;
  font-weight: 900;
  color: #fde047;
}

.qvp-btn-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qvp-ghost-btn,
.qvp-nav-btn {
  padding: 5px 10px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease;
}

.qvp-ghost-btn {
  background: rgba(30, 41, 59, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
}

.qvp-nav-btn {
  background: linear-gradient(135deg, #0ea5e9 0%, #14b8a6 100%);
  border: 1px solid rgba(125, 211, 252, 0.55);
  color: #031521;
}

.qvp-ghost-btn:hover,
.qvp-nav-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.07);
}

/* 4-World Compact Stack */
.qvp-worlds-stack {
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: 1;
  justify-content: space-between;
}

.qvp-world-card {
  padding: 8px 10px;
  border-radius: 12px;
  background:
    radial-gradient(circle at 96% 14%, color-mix(in srgb, var(--qvp-accent2, #fbbf24) 18%, transparent), transparent 48%),
    linear-gradient(145deg, color-mix(in srgb, var(--qvp-accent, #38bdf8) 18%, rgba(14, 21, 40, 0.90)), rgba(10, 15, 30, 0.86));
  border: 1px solid color-mix(in srgb, var(--qvp-accent, #38bdf8) 42%, rgba(255, 255, 255, 0.12));
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.qvp-world-card.is-complete {
  border-color: rgba(52, 211, 153, 0.64);
}

.qvp-world-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.qvp-world-id {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.qvp-world-ico {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-size: 15px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid color-mix(in srgb, var(--qvp-accent, #38bdf8) 46%, rgba(255, 255, 255, 0.16));
  flex-shrink: 0;
}

.qvp-world-txt {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

.qvp-world-txt b {
  font-size: 12.5px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
}

.qvp-world-tag {
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--qvp-accent, #38bdf8);
  white-space: nowrap;
}

.qvp-world-score {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.qvp-world-score b {
  font-size: 12.5px;
  color: #ffffff;
}

.qvp-world-score b span {
  font-size: 10.5px;
  color: #94a3b8;
}

.qvp-world-stamp {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.60);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #bae6fd;
  font-size: 9.5px;
  font-weight: 800;
  white-space: nowrap;
}

.qvp-world-stamp.done {
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(52, 211, 153, 0.52);
  color: #6ee7b7;
}

.qvp-world-bar {
  height: 4.5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  overflow: hidden;
}

.qvp-world-bar > div {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--qvp-accent, #38bdf8), var(--qvp-accent2, #fbbf24));
  transition: width 0.35s ease;
}

.qvp-zone-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.qvp-zone-chip {
  padding: 1.5px 6px;
  border-radius: 6px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #94a3b8;
  font-size: 9.5px;
  font-weight: 700;
}

.qvp-zone-chip.started {
  color: #e0f2fe;
  border-color: rgba(56, 189, 248, 0.40);
}

.qvp-zone-chip.done {
  background: rgba(16, 185, 129, 0.20);
  border-color: rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
}

.qvp-season-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 9px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(232, 121, 249, 0.14), rgba(12, 18, 36, 0.84));
  border: 1px solid rgba(232, 121, 249, 0.34);
  flex-wrap: wrap;
}

.qvp-season-title {
  font-size: 10.5px;
  font-weight: 800;
  color: #f5d0fe;
  white-space: nowrap;
}

/* Right Column: 6 Passport Milestones (Sleek 2×3 Grid = 3 cols × 2 rows) */
.qvp-milestones-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 9px;
  flex: 1;
}

.qvp-mile-card {
  padding: 9px 10px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(20, 29, 50, 0.88) 0%, rgba(10, 15, 30, 0.94) 100%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 8px 20px rgba(2, 6, 23, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.11);
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.qvp-mile-card.tier-ssr {
  background:
    radial-gradient(circle at 50% 18%, rgba(251, 191, 36, 0.18), transparent 62%),
    linear-gradient(160deg, rgba(36, 32, 58, 0.86) 0%, rgba(12, 16, 34, 0.94) 100%);
  border-color: rgba(251, 191, 36, 0.44);
}

.qvp-mile-card.tier-mythic {
  background:
    radial-gradient(circle at 20% 25%, rgba(251, 191, 36, 0.22), transparent 56%),
    radial-gradient(circle at 84% 26%, rgba(244, 114, 182, 0.24), transparent 56%),
    linear-gradient(155deg, rgba(54, 20, 62, 0.90) 0%, rgba(12, 16, 34, 0.96) 100%);
  border-color: rgba(244, 114, 182, 0.62);
}

.qvp-mile-card.is-ready {
  border-color: rgba(253, 224, 71, 0.88);
  animation: qvPulseGold 2.1s ease-in-out infinite;
}

.qvp-mile-card.is-claimed {
  background: linear-gradient(155deg, rgba(16, 185, 129, 0.16), rgba(10, 16, 32, 0.84));
  border-color: rgba(52, 211, 153, 0.46);
}

.qvp-mile-top {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qvp-mile-meta-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.qvp-mile-badge {
  width: 22px;
  height: 22px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  font-size: 12px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}

.qvp-mile-title {
  min-width: 0;
}

.qvp-mile-title b {
  display: block;
  font-size: 11.5px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvp-mile-tier {
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.62);
  font-size: 8.5px;
  font-weight: 900;
  flex-shrink: 0;
}

.qvp-mile-target {
  margin-left: auto;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.64);
  border: 1px solid rgba(56, 189, 248, 0.38);
  color: #bae6fd;
  font-size: 9.5px;
  font-weight: 800;
  flex-shrink: 0;
}

.qvp-mile-visual {
  min-height: 54px;
  padding: 5px 6px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.qvp-vis-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qvp-vis-item.bait em {
  position: absolute;
  right: -7px;
  bottom: -2px;
  font-style: normal;
  padding: 0.5px 4px;
  border-radius: 999px;
  background: #0f172a;
  border: 1px solid rgba(251, 191, 36, 0.56);
  color: #fde68a;
  font-size: 9px;
  font-weight: 900;
}

.qvp-mile-featured {
  text-align: center;
  font-size: 10.5px;
  font-weight: 800;
  color: #fde68a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvp-mile-chips {
  display: flex;
  justify-content: center;
  gap: 5px;
  flex-wrap: wrap;
}

.qvp-mile-prog {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: auto;
}

/* ==================== TAB 4: THÀNH TỰU (CRISP 2-COLUMN GILDED GLASS) ==================== */
.qva-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}

.qva-card {
  padding: 10px 12px;
  border-radius: 14px;
  background: linear-gradient(155deg, rgba(18, 26, 48, 0.86) 0%, rgba(10, 15, 30, 0.92) 100%);
  border: 1px solid rgba(255, 255, 255, 0.11);
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09);
}

.qva-card.is-ready {
  background: linear-gradient(155deg, rgba(251, 191, 36, 0.18), rgba(18, 26, 48, 0.92));
  border-color: rgba(253, 224, 71, 0.72);
  animation: qvPulseGold 2.2s ease-in-out infinite;
}

.qva-card.is-done {
  background: linear-gradient(155deg, rgba(16, 185, 129, 0.15), rgba(10, 16, 32, 0.86));
  border-color: rgba(52, 211, 153, 0.44);
}

.qva-summary-card {
  background:
    radial-gradient(circle at 86% 18%, rgba(251, 191, 36, 0.22), transparent 55%),
    linear-gradient(155deg, rgba(44, 30, 56, 0.84), rgba(12, 18, 36, 0.94));
  border-color: rgba(251, 191, 36, 0.44);
}

.qva-top {
  display: flex;
  align-items: center;
  gap: 9px;
}

.qva-ico {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 18px;
  background: rgba(2, 6, 23, 0.66);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}

.qva-ico.crown {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.28), rgba(244, 114, 182, 0.22));
  border-color: rgba(253, 224, 71, 0.56);
}

.qva-meta {
  min-width: 0;
  flex: 1;
}

.qva-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.qva-title-row h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qva-sum-pct {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.22);
  border: 1px solid rgba(253, 224, 71, 0.52);
  color: #fde68a;
  font-size: 10.5px;
  font-weight: 900;
}

.qva-stars {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.qva-star {
  font-size: 13px;
  opacity: 0.26;
  filter: grayscale(0.8);
}

.qva-star.on {
  opacity: 1;
  filter: none;
}

.qva-star.next {
  opacity: 0.94;
  filter: drop-shadow(0 0 6px #fbbf24);
  transform: scale(1.1);
}

.qva-desc {
  margin: 2px 0 0;
  font-size: 11px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qva-desc b {
  color: #fde68a;
}

.qva-bottom {
  display: flex;
  align-items: center;
  gap: 10px;
}

.qva-prog {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qva-title-hint {
  color: #a5b4fc;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qva-action {
  flex-shrink: 0;
  min-width: 118px;
}

.qva-profile-btn {
  width: 100%;
  text-align: center;
}

/* ==================== TAB 5: QUÀ ONLINE & VÒNG QUAY (CRISP 2-COLUMN SPLIT) ==================== */
.qvg-split {
  display: grid;
  grid-template-columns: 46fr 54fr;
  gap: 12px;
  align-items: stretch;
}

.qvg-online-col,
.qvg-wheel-card {
  height: 100%;
}

.qvg-timeline {
  margin-top: -2px;
}

.qvg-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 9px;
  flex: 1;
}

.qvg-card {
  padding: 10px 11px;
  border-radius: 14px;
  background: linear-gradient(155deg, rgba(18, 26, 48, 0.88) 0%, rgba(10, 15, 30, 0.94) 100%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09);
}

.qvg-card.is-grand {
  background:
    radial-gradient(circle at 86% 18%, rgba(244, 114, 182, 0.24), transparent 56%),
    linear-gradient(155deg, rgba(50, 20, 62, 0.86), rgba(12, 16, 34, 0.96));
  border-color: rgba(244, 114, 182, 0.52);
}

.qvg-card.is-ready {
  background: linear-gradient(155deg, rgba(251, 191, 36, 0.20), rgba(18, 26, 48, 0.92));
  border-color: rgba(253, 224, 71, 0.78);
  animation: qvPulseGold 2s ease-in-out infinite;
}

.qvg-card.is-claimed {
  background: linear-gradient(155deg, rgba(16, 185, 129, 0.15), rgba(10, 16, 32, 0.84));
  border-color: rgba(52, 211, 153, 0.44);
}

.qvg-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.qvg-time-badge {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.qvg-time-badge > span {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  font-size: 16px;
  background: rgba(2, 6, 23, 0.64);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}

.qvg-time-badge b {
  display: block;
  font-size: 12.5px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.15;
}

.qvg-time-badge small {
  display: block;
  font-size: 10px;
  color: #94a3b8;
}

.qvg-pct-pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  font-size: 10px;
  font-weight: 800;
  white-space: nowrap;
}

.qvg-pct-pill.ready {
  background: rgba(251, 191, 36, 0.24);
  border-color: rgba(251, 191, 36, 0.62);
  color: #fef08a;
}

.qvg-pct-pill.done {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
}

.qvg-loot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.qvg-baits {
  display: flex;
  align-items: center;
  gap: 6px;
}

.qvg-bait-pill {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: rgba(15, 23, 42, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.qvg-bait-pill b {
  position: absolute;
  right: -5px;
  bottom: -4px;
  padding: 0 4px;
  border-radius: 6px;
  background: #0f172a;
  border: 1px solid rgba(251, 191, 36, 0.56);
  color: #fde68a;
  font-size: 9px;
  font-weight: 900;
}

.qvg-currencies {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
}

.qvg-bait-caption {
  font-size: 10.5px;
  color: #cbd5e1;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qvg-foot {
  margin-top: auto;
}

/* Scoped Compact Tuning for LuckyWheel inside Right Column (Zero Clipping) */
.qvg-wheel-card {
  background:
    radial-gradient(circle at 50% 0%, rgba(56, 189, 248, 0.15), transparent 52%),
    linear-gradient(160deg, rgba(13, 20, 40, 0.90) 0%, rgba(9, 14, 30, 0.84) 100%);
  border-color: rgba(251, 191, 36, 0.30);
  justify-content: center;
}

.qvg-wheel-card .lw-studio {
  gap: 9px;
}

.qvg-wheel-card .lw-title-group h2 {
  font-size: 15px;
}

.qvg-wheel-card .lw-grid {
  grid-template-columns: 218px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
}

.qvg-wheel-card .lw-wheel-wrap {
  width: min(214px, 68vw);
  height: min(214px, 68vw);
}

.qvg-wheel-card .lw-hub-btn {
  width: 54px;
  height: 54px;
}

.qvg-wheel-card .lw-hub-ico {
  font-size: 16px;
}

.qvg-wheel-card .lw-spin-cta {
  padding: 8px 10px;
  border-radius: 12px;
}

.qvg-wheel-card .lw-spin-main {
  font-size: 12px;
}

.qvg-wheel-card .lw-spin-sub {
  font-size: 9.5px;
}

.qvg-wheel-card .lw-jackpot-inner {
  padding: 8px 10px;
  gap: 6px;
}

.qvg-wheel-card .lw-legend-box {
  padding: 8px 9px;
}

.qvg-wheel-card .lw-legend-grid {
  gap: 5px;
}

.qvg-wheel-card .lw-legend-item {
  padding: 4px 6px;
}

/* ==================== RESPONSIVE BREAKPOINTS ==================== */
@media (max-width: 1080px) {
  .qvd-split,
  .qvp-split,
  .qvg-split {
    grid-template-columns: 1fr;
  }
  .qvp-milestones-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 820px) {
  .qv-nav {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    gap: 6px;
  }
  .qv-nav::-webkit-scrollbar { display: none; }
  .qv-nav > * { flex: 0 0 auto; white-space: nowrap; min-height: 38px; }
  .qvp-milestones-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto;
  }
  .qvg-wheel-card .lw-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 680px) {
  .qv-hero { min-height: 0; }
  .qv-hero-content {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .qv-hero-right {
    align-items: stretch;
  }
  .qv-festival-cta {
    justify-content: center;
  }
  .qvd-chests-grid,
  .qva-grid,
  .qvg-grid,
  .qvp-milestones-grid {
    grid-template-columns: 1fr;
    grid-template-rows: auto;
  }
  .qv-checkin-nudge {
    flex-direction: column;
    align-items: stretch;
  }
  .qv-nudge-inline {
    white-space: normal;
  }
  .qvp-cover-foot,
  .qvp-world-head,
  .qvd-q-top,
  .qvd-q-bottom,
  .qva-bottom {
    flex-wrap: wrap;
    gap: 6px;
  }
  .qvp-world-txt b,
  .qvp-world-tag,
  .qva-desc {
    white-space: normal;
  }
  .qv-nudge-btn,
  .qvd-claim-btn.compact,
  .qvp-ghost-btn,
  .qvp-nav-btn {
    min-height: 34px;
    padding: 6px 11px;
  }
}

@media (max-width: 520px) {
  .qvd-seg-rail {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .qvg-wheel-card {
    padding: 8px;
  }
}

@media (max-height: 500px) {
  .qv-hero { min-height: 0; padding: 8px 12px; }
  .qv-nav {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .qv-nav::-webkit-scrollbar { display: none; }
  .qv-nav > * { flex: 0 0 auto; }
}
`;
