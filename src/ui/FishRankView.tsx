import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { PlayableChibiId } from '../art/chibiSprites';
import { BaitVisual, BobberVisual, ReelVisual, RodEnchantBadge, RodVisual } from '../art/fishingVisuals';
import { heroLook } from '../art/heroLook';
import { formatEventCountdown, getHourlyDerby } from '../game/config/events';
import { FISH_BY_ID } from '../game/config/life';
import { ROD_BY_ID } from '../game/config/shops';
import {
  BOARDS,
  COUNT_TITLES,
  SIZE_TITLES,
  SUPER_FISH_TITLES,
  TIER_COLOR,
  TITLE_BY_ID,
  topTitleId,
} from '../game/config/titles';
import {
  RANKED_LEAGUES,
  TOURNAMENT_DAILY_CHECKIN_REWARD,
  WEEKLY_TOURNAMENT_TIERS,
} from '../game/config/tournaments';
import { giveReward, rewardText } from '../game/logic/core';
import { FISH_WEEK_REWARDS, fishRewardTier } from '../game/logic/fishrank';
import { claimDerbyMilestone, ensureDerbyState } from '../game/logic/life';
import { gainXp, resolveProfileChibiId } from '../game/logic/player';
import { setTitle } from '../game/logic/titles';
import {
  claimTournamentDailyCheckIn,
  claimWeeklyTournamentTier,
  ensureWeeklyTournament,
  getRankedLeagueInfo,
  getWeeklyTournamentView,
  registerWeeklyTournament,
} from '../game/logic/tournaments';
import type { CaughtFish, Reward } from '../game/types';
import { WEEK_MS, fmt, hashStr, mulberry32, weekKey, weekStart } from '../game/utils';
import { pushAllDebounced } from '../services/online';
import {
  acceptFriendRequest,
  anglerToAvatarLook,
  fetchFriendsState,
  fetchRichLeaderboard,
  removeFriend,
  searchAnglers,
  sendFriendRequest,
  toggleAnglerLike,
  type FriendsState,
  type PublicAnglerSummary,
  type RichBoardKind,
  type RichLeaderboardRow,
} from '../services/socialApi';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { PlayerInspectModal } from './PlayerInspectModal';
import { CosmeticThumb } from './WardrobeView';

const MEDALS = ['🥇', '🥈', '🥉'];

// ============================================================================
// TIỆN ÍCH ĐỒNG HỒ & ĐỊNH DẠNG
// ============================================================================

function formatDerbyClock(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatWeeklyClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m`;
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function shortPoints(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return fmt(n);
}

function persistTournamentSync() {
  useGame.getState().saveNow();
  pushAllDebounced();
}

// ============================================================================
// CẤU HÌNH 5 BẢNG XẾP HẠNG (SOCIAL LEADERBOARDS)
// ============================================================================

const BOARD_TABS: readonly {
  id: RichBoardKind;
  icon: string;
  label: string;
  accent: string;
  stageTitle: string;
}[] = [
  { id: 'points', icon: '👑', label: 'Điểm Tuần', accent: '#fbbf24', stageTitle: 'ĐỈNH CAO ĐIỂM TUẦN' },
  { id: 'biggest', icon: '🐋', label: 'Cá To Nhất', accent: '#38bdf8', stageTitle: 'KỶ LỤC CỰ NGƯ (CM)' },
  { id: 'rare', icon: '✨', label: 'Săn Cá Hiếm', accent: '#c084fc', stageTitle: 'THỢ SĂN THẦN NGƯ' },
  { id: 'species', icon: '📖', label: 'Bách Khoa', accent: '#2dd4bf', stageTitle: 'NHÀ SƯU TẬP LOÀI CÁ' },
  { id: 'level', icon: '⭐', label: 'Cấp Độ', accent: '#fb7185', stageTitle: 'CAO THỦ CẤP ĐỘ' },
];

// ============================================================================
// GIẢI ĐẤU CÂU CÁ TRỰC TIẾP 15 PHÚT (LIVE 15-MINUTE SPRINT CUP)
// ============================================================================

const DERBY_WINDOW_MS = 15 * 60_000;
const DERBY_STORAGE_KEY = 'ho-thanh-binh:fish-derby:v1';

interface DerbyThemeDef {
  id: string;
  name: string;
  icon: string;
  accent: string;
  bonusTag: string;
  targetZoneHint: string;
  favoredRivals: string[];
  scoreMult: (fish: CaughtFish) => number;
}

const DERBY_THEMES: DerbyThemeDef[] = [
  {
    id: 'big_game',
    name: 'Cúp Săn Cá Lớn',
    icon: '🐋',
    accent: '#f59e0b',
    bonusTag: '×1.25 Cá To & Khổng Lồ',
    targetZoneHint: 'Vực Thẳm & Biển Sâu',
    favoredRivals: ['ong_nam', 'thuyen_truong'],
    scoreMult: (f) => (f.tier >= 2 || f.cm >= 85 ? 1.25 : 1),
  },
  {
    id: 'coral_hunter',
    name: 'Cúp Thợ Săn San Hô',
    icon: '🪸',
    accent: '#14b8a6',
    bonusTag: '×1.30 Cá Vùng San Hô',
    targetZoneHint: 'Vùng 5 & Đảo San Hô (V7–10)',
    favoredRivals: ['thuyen_truong', 'tien_nu'],
    scoreMult: (f) => (f.zoneId === 5 || (f.zoneId >= 7 && f.zoneId <= 10) ? 1.3 : 1),
  },
  {
    id: 'lantern_cup',
    name: 'Cúp Hoa Đăng Phố Cổ',
    icon: '🏮',
    accent: '#fb7185',
    bonusTag: '×1.30 Cổ Trấn & Cá Hiếm',
    targetZoneHint: 'Cổ Trấn (V11–14) hoặc Hiếm+',
    favoredRivals: ['co_ut', 'an_si'],
    scoreMult: (f) => ((f.zoneId >= 11 && f.zoneId <= 14) || f.rarity !== 'common' ? 1.3 : 1),
  },
  {
    id: 'mythic_king',
    name: 'Cúp Ngư Vương Huyền Thoại',
    icon: '👑',
    accent: '#a855f7',
    bonusTag: '×1.35 Sử Thi / Huyền Thoại',
    targetZoneHint: 'Toàn bộ 22 Vùng Câu',
    favoredRivals: ['chi_ha', 'an_si'],
    scoreMult: (f) =>
      f.isSuperRare || f.rarity === 'mythic' || f.rarity === 'legendary' || f.rarity === 'epic'
        ? 1.35
        : f.rarity === 'rare'
          ? 1.15
          : 1,
  },
];

interface DerbyRivalDef {
  id: string;
  name: string;
  chibiId: PlayableChibiId;
  basePower: number;
}

const DERBY_RIVALS: DerbyRivalDef[] = [
  { id: 'ong_nam', name: 'Ông Năm', chibiId: 'm_angler', basePower: 0.92 },
  { id: 'chi_ha', name: 'Chị Hà Đảo Ngọc', chibiId: 'f_lotus', basePower: 0.98 },
  { id: 'thuyen_truong', name: 'Thuyền Trưởng Hải Tặc', chibiId: 'm_captain', basePower: 1.08 },
  { id: 'tien_nu', name: 'Tiên Nữ Ngọc Trai', chibiId: 'f_sailor', basePower: 1.02 },
  { id: 'co_ut', name: 'Cô Út Phố Hội', chibiId: 'f_kimono', basePower: 0.88 },
  { id: 'an_si', name: 'Ẩn Sĩ Nguyệt Hồ', chibiId: 'm_sailor', basePower: 1.12 },
];

interface DerbyTierDef {
  id: 'bronze' | 'silver' | 'gold' | 'emperor';
  name: string;
  medal: string;
  points: number;
  reward: Reward;
  xp: number;
  chips: { label: string; tone: 'gold' | 'gem' | 'rare' }[];
  visual: { kind: 'bait'; id: string } | { kind: 'bobber'; id: string };
}

const DERBY_TIERS: DerbyTierDef[] = [
  {
    id: 'bronze',
    name: 'Đồng',
    medal: '🥉',
    points: 100,
    reward: { gold: 1200, gems: 15, items: { bait_shrimp: 6 } },
    xp: 60,
    chips: [
      { label: '🪙 1.2K', tone: 'gold' },
      { label: '💎 15', tone: 'gem' },
    ],
    visual: { kind: 'bait', id: 'bait_shrimp' },
  },
  {
    id: 'silver',
    name: 'Bạc',
    medal: '🥈',
    points: 400,
    reward: { gold: 3500, gems: 40, items: { bait_gold: 4 } },
    xp: 150,
    chips: [
      { label: '🪙 3.5K', tone: 'gold' },
      { label: '💎 40', tone: 'gem' },
    ],
    visual: { kind: 'bait', id: 'bait_gold' },
  },
  {
    id: 'gold',
    name: 'Vàng',
    medal: '🥇',
    points: 1000,
    reward: { gold: 10000, gems: 100, items: { bait_dragon_blood: 3, bait_abyss: 1 } },
    xp: 350,
    chips: [
      { label: '🪙 10K', tone: 'gold' },
      { label: '💎 100', tone: 'gem' },
    ],
    visual: { kind: 'bait', id: 'bait_abyss' },
  },
  {
    id: 'emperor',
    name: 'Thần Vương',
    medal: '👑',
    points: 2000,
    reward: { gold: 25000, gems: 200, bobber: 'bobber_dragon' },
    xp: 600,
    chips: [
      { label: '🪙 25K', tone: 'gold' },
      { label: '💎 200', tone: 'gem' },
      { label: '🎈 Long Vương', tone: 'rare' },
    ],
    visual: { kind: 'bobber', id: 'bobber_dragon' },
  },
];

interface DerbyStoredRound {
  claimed: string[];
  peakScore: number;
}

type DerbyStorageMap = Record<string, DerbyStoredRound>;

function derbyStorageKey(playerKey: string, derbyId: number): string {
  return `${playerKey}::${derbyId}`;
}

function readDerbyStorage(): DerbyStorageMap {
  try {
    const raw = localStorage.getItem(DERBY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as DerbyStorageMap) : {};
  } catch {
    return {};
  }
}

function loadDerbyRound(playerKey: string, derbyId: number): DerbyStoredRound {
  const all = readDerbyStorage();
  const entry = all[derbyStorageKey(playerKey, derbyId)];
  return {
    claimed: Array.isArray(entry?.claimed) ? entry.claimed.filter((x): x is string => typeof x === 'string') : [],
    peakScore: Math.max(0, Number(entry?.peakScore) || 0),
  };
}

function saveDerbyRound(playerKey: string, derbyId: number, round: DerbyStoredRound) {
  try {
    const all = readDerbyStorage();
    all[derbyStorageKey(playerKey, derbyId)] = round;
    const keys = Object.keys(all);
    if (keys.length > 10) {
      const sorted = keys.sort((a, b) => (Number(b.split('::')[1]) || 0) - (Number(a.split('::')[1]) || 0));
      for (const k of sorted.slice(8)) delete all[k];
    }
    localStorage.setItem(DERBY_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Bỏ qua nếu môi trường chặn storage
  }
}

function computeFishDerbyPoints(fish: CaughtFish, theme: DerbyThemeDef): number {
  const rarityBonus =
    fish.rarity === 'mythic'
      ? 520
      : fish.rarity === 'legendary'
        ? 260
        : fish.rarity === 'epic'
          ? 120
          : fish.rarity === 'rare'
            ? 45
            : 12;
  const base = Math.max(
    28,
    Math.round(
      (fish.priceGold || 25) * 0.72 +
        (fish.cm || 15) * 0.85 +
        (fish.tier || 0) * 26 +
        rarityBonus +
        (fish.isSuperRare ? 450 : 0),
    ),
  );
  return Math.round(base * theme.scoreMult(fish));
}

interface DerbyBoardEntry {
  id: string;
  name: string;
  chibiId: PlayableChibiId;
  score: number;
  catches: number;
  biggestCm: number;
  isPlayer: boolean;
  hot: boolean;
}

function buildNpcDerbyEntries(derbyId: number, elapsedFrac: number, theme: DerbyThemeDef): DerbyBoardEntry[] {
  const f = Math.min(1, Math.max(0, elapsedFrac));
  return DERBY_RIVALS.map((npc) => {
    const rnd = mulberry32(hashStr(`derby-v1:${derbyId}:${npc.id}`));
    const favored = theme.favoredRivals.includes(npc.id);
    const totalCatches = 5 + Math.floor(rnd() * 6);
    const mood = 0.72 + rnd() * 0.56;
    const scale = npc.basePower * mood * (favored ? 1.18 : 1);

    let score = 0;
    let catches = 0;
    let biggestCm = 0;
    let recentBurst = false;

    for (let i = 0; i < totalCatches; i++) {
      const slotCenter = (i + 0.35 + rnd() * 0.55) / totalCatches;
      const catchAtFrac = Math.min(0.985, Math.max(0.015, slotCenter));
      const pts = Math.round((52 + rnd() * 128) * scale);
      const cm = Math.round(24 + rnd() * 118 * Math.min(1.3, scale));

      if (f >= catchAtFrac) {
        score += pts;
        catches++;
        if (cm > biggestCm) biggestCm = cm;
        if (f - catchAtFrac <= 0.09) recentBurst = true;
      }
    }

    return {
      id: npc.id,
      name: npc.name,
      chibiId: npc.chibiId,
      score,
      catches,
      biggestCm,
      isPlayer: false,
      hot: recentBurst,
    };
  });
}

// ============================================================================
// TOP 3 VISUAL PODIUM (DRESSED PAPER-DOLL + ROD + CLICK TO INSPECT)
// ============================================================================

const PODIUM_SPEC: Record<1 | 2 | 3, { roman: string; label: string; scale: number }> = {
  1: { roman: 'I', label: '👑 QUÁN QUÂN', scale: 3.0 },
  2: { roman: 'II', label: '🥈 Á QUÂN', scale: 2.5 },
  3: { roman: 'III', label: '🥉 HẠNG BA', scale: 2.4 },
};

function SocialTop3Podium({
  rows,
  stageTitle,
  sourceTag,
  onInspect,
}: {
  rows: RichLeaderboardRow[];
  stageTitle: string;
  sourceTag: string;
  onInspect: (row: RichLeaderboardRow) => void;
}) {
  const slots: { rank: 1 | 2 | 3; row: RichLeaderboardRow | null }[] = [
    { rank: 2, row: rows[1] ?? null },
    { rank: 1, row: rows[0] ?? null },
    { rank: 3, row: rows[2] ?? null },
  ];

  return (
    <section className="frx-podium" aria-label="Bục Vinh Quang Top 3">
      <div className="frx-podium-head">
        <span className="frx-podium-eyebrow">🏛️ {stageTitle}</span>
        <span className="frx-podium-hint">👆 Chạm cần thủ bất kỳ để xem đồ &amp; kết bạn · {sourceTag}</span>
      </div>

      <div className="frx-podium-grid">
        {slots.map(({ rank, row }) => {
          const spec = PODIUM_SPEC[rank];
          const isChamp = rank === 1;
          const look = row ? anglerToAvatarLook(row) : undefined;
          const rodDef = row ? ROD_BY_ID[row.rodId] : undefined;
          const titleDef = row?.activeTitle ? TITLE_BY_ID[row.activeTitle] : undefined;

          return (
            <button
              key={row ? `${row.userId}-${rank}` : `empty-${rank}`}
              type="button"
              disabled={!row}
              className={`frx-pod-col rank-${rank} ${row?.isSelf ? 'is-me' : ''} ${!row ? 'is-empty' : ''}`}
              onClick={() => {
                if (!row) return;
                sfx.click();
                onInspect(row);
              }}
              title={row ? `Xem hồ sơ ${row.name}` : undefined}
            >
              <div className={`frx-pod-avatar rank-${rank}`}>
                <span className={`frx-pod-rank-pill rank-${rank}`}>{spec.label}</span>

                <div className={`frx-pod-aura rank-${rank}`} aria-hidden="true" />

                {row && look ? (
                  <div className="frx-pod-doll">
                    <AvatarView
                      look={look}
                      chibiId={row.chibiId}
                      rodId={row.rodId}
                      scale={spec.scale}
                      pose={isChamp ? 'catch' : 'idle'}
                      showWings
                      showPet
                      animate
                    />
                  </div>
                ) : (
                  <div className="frx-pod-empty-ico">🎣</div>
                )}
              </div>

              <div className={`frx-pod-plinth rank-${rank}`}>
                <span className="frx-pod-roman" aria-hidden="true">
                  {spec.roman}
                </span>

                {row ? (
                  <div className="frx-pod-body">
                    <div className="frx-pod-name-row">
                      <b className="frx-pod-name">{row.name}</b>
                      {row.isSelf && <em className="frx-me-tag">BẠN</em>}
                    </div>

                    {titleDef ? (
                      <span
                        className="frx-pod-title"
                        style={{ color: TIER_COLOR[titleDef.tier] }}
                      >
                        🏷️ {titleDef.name}
                      </span>
                    ) : (
                      <span className="frx-pod-lv">Lv.{row.level}</span>
                    )}

                    <div className="frx-pod-score frx-num">
                      <b>{fmt(row.score)}</b>
                      <small>{row.unit}</small>
                    </div>

                    <div className="frx-pod-rod">
                      <RodVisual
                        rodId={row.rodId}
                        rarity={rodDef?.rarity ?? 'N'}
                        width={32}
                        height={18}
                        reelId={row.reelId}
                      />
                      <span className="frx-pod-rod-name">{rodDef?.name ?? 'Cần Tre'}</span>
                    </div>
                  </div>
                ) : (
                  <div className="frx-pod-body is-empty">
                    <b className="frx-pod-name">Ghế Trống</b>
                    <span className="frx-pod-lv">Chờ cao thủ</span>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ============================================================================
// MAIN VIEW: ĐẠI HỘI NGƯ VƯƠNG — 4-TAB SOCIAL LEADERBOARD & VISUAL ARENA
// ============================================================================

type MainTab = 'rank' | 'races' | 'rewards' | 'friends';

const HOURLY_MEDALS = ['🥉', '🥈', '🥇'] as const;

export function FishRankView({ onClose }: { onClose?: () => void } = {}) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [tab, setTab] = useState<MainTab>('rank');
  const [boardKind, setBoardKind] = useState<RichBoardKind>('points');
  const [rankScope, setRankScope] = useState<'all' | 'friends'>('all');
  const [liveNow, setLiveNow] = useState(() => Date.now());
  const [socialRev, setSocialRev] = useState(0);

  // Social leaderboard state
  const [boardRows, setBoardRows] = useState<RichLeaderboardRow[]>([]);
  const [boardSource, setBoardSource] = useState<'db' | 'hybrid' | 'local'>('local');
  const [boardLoading, setBoardLoading] = useState(true);

  // Friends state
  const [friendsState, setFriendsState] = useState<FriendsState>({
    friends: [],
    incoming: [],
    outgoing: [],
    source: 'local',
  });
  const [friendsLoading, setFriendsLoading] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicAnglerSummary[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Inline busy & confirm flags
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [confirmUnfriendId, setConfirmUnfriendId] = useState<string | null>(null);
  const [titlesOpen, setTitlesOpen] = useState(false);

  // Player Profile Inspector Modal target
  const [inspectTarget, setInspectTarget] = useState<{
    userId: string;
    hint?: Partial<PublicAnglerSummary>;
  } | null>(null);

  const bumpSocialRev = useCallback(() => setSocialRev((v) => v + 1), []);

  // Bảo vệ phím WASD khi unmount trong lúc focus ô tìm bạn
  useEffect(() => {
    return () => {
      bus.emit('typing', false);
    };
  }, []);

  // 1s live clock
  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentNow = Math.max(now, liveNow);
  const wk = weekKey(currentNow);
  const weekRemainingMs = Math.max(0, weekStart(currentNow) + WEEK_MS - currentNow);
  const playerLook = useMemo(() => heroLook(g), [g]);
  const hourlyDerby = useMemo(() => getHourlyDerby(currentNow), [currentNow]);

  // Đồng bộ trạng thái tuần giải đấu & giải đấu theo giờ
  useEffect(() => {
    if (g.weeklyTournament?.weekKey !== wk) {
      apply((state) => {
        ensureWeeklyTournament(state, Date.now());
      });
    }
  }, [g.weeklyTournament?.weekKey, wk, apply]);

  useEffect(() => {
    if (g.derby?.hourKey !== hourlyDerby.hourKey) {
      apply((state) => {
        ensureDerbyState(state, Date.now());
      });
    }
  }, [g.derby?.hourKey, hourlyDerby.hourKey, apply]);

  // Tải BXH giàu thông tin (`fetchRichLeaderboard`)
  useEffect(() => {
    let alive = true;
    setBoardLoading(true);
    void fetchRichLeaderboard(boardKind, wk, g)
      .then((res) => {
        if (!alive) return;
        setBoardRows(res.rows);
        setBoardSource(res.source);
        // Nếu đang xem Điểm Tuần và server có điểm tuần cao hơn cục bộ, đồng bộ nhẹ vào state
        if (boardKind === 'points' && res.source !== 'local') {
          const me = res.rows.find((r) => r.isSelf);
          if (me && (me.weekPoints > g.fishing.week.points || me.biggestCm > (g.fishing.biggest?.cm ?? 0))) {
            apply((state) => {
              if (me.weekPoints > state.fishing.week.points) {
                state.fishing.week.points = me.weekPoints;
              }
              if (me.biggestCm > (state.fishing.biggest?.cm ?? 0)) {
                state.fishing.biggest = { id: me.biggestFishId ?? 'fish_perch', cm: me.biggestCm };
              }
            });
          }
        }
      })
      .finally(() => {
        if (alive) setBoardLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [boardKind, wk, socialRev, g.fishing.week.points, g.stats.fish, g.fishing.biggest?.cm, g.player.level]);

  // Tải danh sách bạn bè & lời mời (để hiện badge ngay trên tab Bạn Bè)
  useEffect(() => {
    let alive = true;
    setFriendsLoading(true);
    void fetchFriendsState(g)
      .then((res) => {
        if (alive) setFriendsState(res);
      })
      .finally(() => {
        if (alive) setFriendsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [socialRev, tab === 'friends']);

  // Tìm kiếm cần thủ có debounce 220ms
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let alive = true;
    setSearchLoading(true);
    const timer = window.setTimeout(() => {
      void searchAnglers(q, g)
        .then((list) => {
          if (alive) setSearchResults(list);
        })
        .finally(() => {
          if (alive) setSearchLoading(false);
        });
    }, 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [searchQuery, socialRev]);

  // --- Social actions (Add Friend / Accept / Remove / Like) ---
  const setBusy = (id: string, on: boolean) => {
    setBusyIds((prev) => ({ ...prev, [id]: on }));
  };

  const handleQuickAddFriend = async (user: PublicAnglerSummary) => {
    if (busyIds[user.userId]) return;
    setBusy(user.userId, true);
    try {
      const res = await sendFriendRequest(user.userId, user);
      if (res.ok) {
        sfx.coin();
        toast(res.message);
        bumpSocialRev();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(user.userId, false);
    }
  };

  const handleQuickAcceptFriend = async (userId: string) => {
    if (busyIds[userId]) return;
    setBusy(userId, true);
    try {
      const res = await acceptFriendRequest(userId);
      if (res.ok) {
        sfx.levelUp();
        toast(res.message);
        bumpSocialRev();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(userId, false);
    }
  };

  const handleQuickRemoveFriend = async (userId: string) => {
    if (busyIds[userId]) return;
    setBusy(userId, true);
    try {
      const res = await removeFriend(userId);
      if (res.ok) {
        sfx.click();
        toast(res.message);
        setConfirmUnfriendId(null);
        bumpSocialRev();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(userId, false);
    }
  };

  const handleQuickLike = async (userId: string) => {
    if (busyIds[`like:${userId}`]) return;
    setBusy(`like:${userId}`, true);
    try {
      const res = await toggleAnglerLike(userId);
      if (res.ok) {
        sfx.coin();
        bumpSocialRev();
      }
    } finally {
      setBusy(`like:${userId}`, false);
    }
  };

  // --- Trạng thái Bảng Xếp Hạng đang lọc ---
  const activeBoardMeta = useMemo(
    () => BOARD_TABS.find((b) => b.id === boardKind) ?? BOARD_TABS[0],
    [boardKind],
  );

  const displayedRows = useMemo(() => {
    if (rankScope === 'all') return boardRows;
    return boardRows
      .filter((r) => r.isSelf || r.friendStatus === 'accepted')
      .map((r, idx) => ({ ...r, rank: idx + 1 }));
  }, [boardRows, rankScope]);

  const myBoardRow = useMemo(() => displayedRows.find((r) => r.isSelf) ?? null, [displayedRows]);
  const myAboveRow = useMemo(() => {
    if (!myBoardRow || myBoardRow.rank <= 1) return null;
    return displayedRows[myBoardRow.rank - 2] ?? null;
  }, [displayedRows, myBoardRow]);

  // --- Trạng thái Giải Tuần, Bậc Hạng & Mốc Quà Tuần ---
  const tourneyView = useMemo(() => getWeeklyTournamentView(g, currentNow), [g, currentNow]);
  const myWeeklyPoints = Math.max(0, Math.floor(g.fishing?.week?.points ?? 0));
  const leagueInfo = useMemo(() => getRankedLeagueInfo(myWeeklyPoints), [myWeeklyPoints]);

  const weeklyClaimableCount = useMemo(
    () =>
      WEEKLY_TOURNAMENT_TIERS.filter(
        (t) => myWeeklyPoints >= t.points && !tourneyView.claimedTiers.includes(t.id),
      ).length,
    [myWeeklyPoints, tourneyView.claimedTiers],
  );

  const canDailyCheckIn = tourneyView.registered && !tourneyView.checkedInToday;
  const rewardsAlertCount = (!tourneyView.registered ? 1 : 0) + (canDailyCheckIn ? 1 : 0) + weeklyClaimableCount;

  const myWeeklyRank = useMemo(() => {
    if (boardKind === 'points' && rankScope === 'all') {
      return boardRows.find((r) => r.isSelf)?.rank ?? 0;
    }
    return 0;
  }, [boardKind, rankScope, boardRows]);

  const myWeeklyTier = myWeeklyPoints > 0 && myWeeklyRank > 0 ? fishRewardTier(myWeeklyRank) : null;

  const handleRegisterWeekly = () => {
    const res = apply((state) => registerWeeklyTournament(state, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistTournamentSync();
    bumpSocialRev();
  };

  const handleDailyCheckIn = () => {
    const res = apply((state) => claimTournamentDailyCheckIn(state, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistTournamentSync();
    bumpSocialRev();
  };

  const handleClaimWeeklyTier = (tierId: string) => {
    const res = apply((state) => claimWeeklyTournamentTier(state, tierId, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistTournamentSync();
  };

  // --- Trạng thái Race 2: Thử Thách 1 Giờ (Hourly Derby) ---
  const hourlyState = useMemo(
    () =>
      g.derby?.hourKey === hourlyDerby.hourKey
        ? g.derby
        : { hourKey: hourlyDerby.hourKey, progress: 0, claimed: [] as number[] },
    [g.derby, hourlyDerby.hourKey],
  );
  const hourlyMaxTarget = hourlyDerby.tiers[2].target;
  const hourlyPct = Math.min(100, Math.round((hourlyState.progress / Math.max(1, hourlyMaxTarget)) * 100));
  const hourlyProgressText =
    hourlyDerby.kind === 'total_kg' ? hourlyState.progress.toFixed(1) : String(Math.floor(hourlyState.progress));
  const hourlyClaimableCount = hourlyDerby.tiers.filter(
    (t) => hourlyState.progress >= t.target && !hourlyState.claimed.includes(t.tier),
  ).length;

  const hourlyObjectiveShort = useMemo(() => {
    const [t1, t2, t3] = hourlyDerby.tiers.map((t) => t.target);
    if (hourlyDerby.kind === 'fish_count') return `Câu đủ ${t1} / ${t2} / ${t3} con cá bất kỳ (:00–:45)`;
    if (hourlyDerby.kind === 'total_kg') return `Đạt tổng ${t1} / ${t2} / ${t3} kg cá (:00–:45)`;
    return `Câu đủ ${t1} / ${t2} / ${t3} cá phẩm Hiếm+ (:00–:45)`;
  }, [hourlyDerby]);

  const handleClaimHourlyTier = (tierIdx: number) => {
    const res = apply((state) => claimDerbyMilestone(state, tierIdx, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistTournamentSync();
  };

  // --- Trạng thái Race 1: Đua 15 Phút (Live Sprint Cup) ---
  const playerKey = (g.profile?.name || 'angler').trim().toLowerCase() || 'angler';
  const derbyId = Math.floor(currentNow / DERBY_WINDOW_MS);
  const derbyStartMs = derbyId * DERBY_WINDOW_MS;
  const derbyEndMs = derbyStartMs + DERBY_WINDOW_MS;
  const derbyRemainingMs = Math.max(0, derbyEndMs - currentNow);
  const derbyElapsedFrac = Math.min(1, Math.max(0, (currentNow - derbyStartMs) / DERBY_WINDOW_MS));
  const theme = DERBY_THEMES[((derbyId % DERBY_THEMES.length) + DERBY_THEMES.length) % DERBY_THEMES.length];
  const derbyDisplayNo = (derbyId % 96) + 1;

  const [roundState, setRoundState] = useState<DerbyStoredRound>(() => loadDerbyRound(playerKey, derbyId));

  useEffect(() => {
    setRoundState(loadDerbyRound(playerKey, derbyId));
  }, [playerKey, derbyId]);

  const derbyCatches = useMemo(() => {
    const bag = g.fishing?.fishBag ?? [];
    return bag.filter((f) => f.caughtAt >= derbyStartMs && f.caughtAt < derbyEndMs);
  }, [g.fishing?.fishBag, derbyStartMs, derbyEndMs]);

  const rawCatchScore = useMemo(
    () => derbyCatches.reduce((sum, fish) => sum + computeFishDerbyPoints(fish, theme), 0),
    [derbyCatches, theme],
  );

  const weekTieBreaker = useMemo(() => {
    const wkPts = Math.max(0, g.fishing?.week?.points ?? 0);
    if (wkPts <= 0) return 0;
    const rawTie = Math.min(60, Math.floor(Math.sqrt(wkPts) * 0.45));
    return derbyCatches.length > 0 ? rawTie : Math.min(15, Math.floor(rawTie * 0.25));
  }, [g.fishing?.week?.points, derbyCatches.length]);

  const livePlayerScore = rawCatchScore + weekTieBreaker;
  const playerDerbyScore = Math.max(livePlayerScore, roundState.peakScore);

  useEffect(() => {
    if (livePlayerScore > roundState.peakScore) {
      const next: DerbyStoredRound = { ...roundState, peakScore: livePlayerScore };
      setRoundState(next);
      saveDerbyRound(playerKey, derbyId, next);
    }
  }, [livePlayerScore, roundState, playerKey, derbyId]);

  const derbyPlayerBiggest = useMemo(
    () => derbyCatches.reduce((max, f) => Math.max(max, f.cm), 0),
    [derbyCatches],
  );

  const derbyBoard = useMemo<DerbyBoardEntry[]>(() => {
    const npcs = buildNpcDerbyEntries(derbyId, derbyElapsedFrac, theme);
    const meEntry: DerbyBoardEntry = {
      id: 'self',
      name: g.profile?.name || 'Bạn',
      chibiId: resolveProfileChibiId(g.profile),
      score: playerDerbyScore,
      catches: derbyCatches.length,
      biggestCm: derbyPlayerBiggest,
      isPlayer: true,
      hot: derbyCatches.some((f) => currentNow - f.caughtAt <= 90_000),
    };
    return [...npcs, meEntry].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;
      return b.biggestCm - a.biggestCm;
    });
  }, [derbyId, derbyElapsedFrac, theme, g.profile, playerDerbyScore, derbyCatches, derbyPlayerBiggest, currentNow]);

  const derbyLeaderScore = Math.max(1, derbyBoard[0]?.score ?? 1);
  const playerDerbyRank = derbyBoard.findIndex((e) => e.isPlayer) + 1;
  const derbyAboveEntry = playerDerbyRank > 1 ? derbyBoard[playerDerbyRank - 2] : null;
  const derbyClaimableCount = DERBY_TIERS.filter(
    (t) => playerDerbyScore >= t.points && !roundState.claimed.includes(t.id),
  ).length;
  const totalSprintClaimable = derbyClaimableCount + hourlyClaimableCount;
  const derbyPct = Math.min(100, Math.round((playerDerbyScore / 2000) * 100));

  const derbyTop5 = useMemo(() => {
    const top5 = derbyBoard.slice(0, 5);
    if (!top5.some((e) => e.isPlayer)) {
      const me = derbyBoard.find((e) => e.isPlayer);
      if (me) return [...top5.slice(0, 4), me];
    }
    return top5;
  }, [derbyBoard]);

  const claimDerbyTier = (tier: DerbyTierDef) => {
    if (playerDerbyScore < tier.points || roundState.claimed.includes(tier.id)) return;
    const ok = act((state) => {
      giveReward(state, tier.reward);
      const ups = gainXp(state, tier.xp);
      return `🏆 Đua 15p · ${tier.name}: Nhận ${rewardText(tier.reward)} · +${tier.xp} XP!${ups > 0 ? ' ⬆️ Lên cấp!' : ''}`;
    });
    if (!ok) return;
    const next: DerbyStoredRound = {
      claimed: [...roundState.claimed, tier.id],
      peakScore: Math.max(roundState.peakScore, playerDerbyScore),
    };
    setRoundState(next);
    saveDerbyRound(playerKey, derbyId, next);
    persistTournamentSync();
    sfx.levelUp();
  };

  // --- Danh Hiệu Của Bạn (Collapsible trong Tab 3) ---
  const fishBoardDef = useMemo(() => BOARDS.find((b) => b.id === 'fish')!, []);
  const ownedTitleSet = useMemo(() => new Set(g.titles?.owned ?? []), [g.titles?.owned]);
  const allTournamentTitles = useMemo(() => {
    const top5 = fishBoardDef.titles.map((name, idx) => {
      const id = topTitleId('fish', idx + 1);
      const def = TITLE_BY_ID[id];
      return { id, name, tier: def?.tier ?? 'common', hint: `Top ${idx + 1} Tuần` };
    });
    const extra = [...COUNT_TITLES, ...SIZE_TITLES, ...SUPER_FISH_TITLES].map((t) => ({
      id: t.id,
      name: t.name,
      tier: t.tier,
      hint: TITLE_BY_ID[t.id]?.desc ?? t.name,
    }));
    return [...top5, ...extra];
  }, [fishBoardDef]);

  const ownedTitlesCount = useMemo(
    () => allTournamentTitles.filter((t) => ownedTitleSet.has(t.id)).length,
    [allTournamentTitles, ownedTitleSet],
  );
  const activeTitleDef = g.titles?.active ? TITLE_BY_ID[g.titles.active] : null;

  const handleEquipTitle = (id: string) => {
    if (!ownedTitleSet.has(id)) return;
    const target = g.titles?.active === id ? null : id;
    if (act((state) => setTitle(state, target))) {
      sfx.coin();
      persistTournamentSync();
      bumpSocialRev();
    }
  };

  // --- Quà Đua Top Tuần (4 thẻ trưng bày trực quan) ---
  const r1 = FISH_WEEK_REWARDS[0];
  const r3 = FISH_WEEK_REWARDS[1];
  const r10 = FISH_WEEK_REWARDS[2];
  const r30 = FISH_WEEK_REWARDS[3];

  const rootAccent =
    tab === 'races'
      ? theme.accent
      : tab === 'rewards'
        ? '#10b981'
        : tab === 'friends'
          ? '#38bdf8'
          : activeBoardMeta.accent;

  const sourceTag =
    boardSource === 'db' ? 'Liên Server' : boardSource === 'hybrid' ? 'Liên Server · Mở rộng' : 'Thanh Bình';

  const openInspect = (userId: string, hint?: Partial<PublicAnglerSummary>) => {
    setInspectTarget({ userId, hint });
  };

  return (
    <div
      className="fishrank-view frx-root"
      style={{ ['--frx-accent' as string]: rootAccent } as CSSProperties}
    >
      <style>{SOCIAL_ARENA_CSS}</style>

      {/* ================================================================= */}
      {/* 1. COMPACT TOP COMMAND BAR                                        */}
      {/* ================================================================= */}
      <header className="frx-cmd-bar">
        <div className="frx-cmd-left">
          <div className="frx-brand">
            <span className="frx-brand-ico" aria-hidden="true">
              👑
            </span>
            <h2>ĐẠI HỘI NGƯ VƯƠNG</h2>
          </div>

          <span
            className="frx-league-pill frx-num"
            style={{
              borderColor: `${leagueInfo.current.color}66`,
              color: leagueInfo.current.color,
            }}
            title={`Bậc hạng mùa giải: ${leagueInfo.current.name}`}
          >
            {leagueInfo.current.emblem} {leagueInfo.current.shortName} · {fmt(myWeeklyPoints)}đ
          </span>
        </div>

        <nav className="frx-tab-rail" role="tablist" aria-label="Điều hướng Đại Hội Ngư Vương">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rank'}
            className={`frx-tab-btn ${tab === 'rank' ? 'on' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('rank');
            }}
          >
            <span>🏆 Bảng Xếp Hạng</span>
            {myBoardRow && <em className="frx-tab-rank frx-num">#{myBoardRow.rank}</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'races'}
            className={`frx-tab-btn ${tab === 'races' ? 'on is-live' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('races');
            }}
          >
            <i className="frx-live-dot" aria-hidden="true" />
            <span>⚡ Đua Top Nhanh</span>
            {totalSprintClaimable > 0 && <em className="frx-tab-badge frx-num">{totalSprintClaimable}</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rewards'}
            className={`frx-tab-btn ${tab === 'rewards' ? 'on is-rewards' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('rewards');
            }}
          >
            <span>🎁 Giải Thưởng &amp; Luật</span>
            {rewardsAlertCount > 0 && (
              <em className="frx-tab-badge is-emerald frx-num">{rewardsAlertCount}</em>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'friends'}
            className={`frx-tab-btn ${tab === 'friends' ? 'on is-friends' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('friends');
            }}
          >
            <span>👥 Bạn Bè</span>
            {friendsState.incoming.length > 0 ? (
              <em className="frx-tab-badge is-rose frx-num">{friendsState.incoming.length}</em>
            ) : friendsState.friends.length > 0 ? (
              <em className="frx-tab-rank frx-num">{friendsState.friends.length}</em>
            ) : null}
          </button>
        </nav>

        <div className="frx-cmd-right">
          <span className="frx-clock-pill frx-num" title="Thời gian chốt bảng xếp hạng tuần (Chủ Nhật 24:00)">
            ⏱️ {formatWeeklyClock(weekRemainingMs)}
          </span>
          <button
            type="button"
            className="frx-moments-btn"
            onClick={() => {
              sfx.click();
              bus.emit('panel', 'moments');
            }}
            title="Mở Phòng Lưu Niệm Polaroid"
          >
            📸 Lưu Niệm
          </button>
        </div>
      </header>

      {/* ================================================================= */}
      {/* TAB 1: 🏆 BẢNG XẾP HẠNG (SOCIAL LEADERBOARD + CLICK TO INSPECT)   */}
      {/* ================================================================= */}
      {tab === 'rank' && (
        <div className="frx-body">
          {/* Category Pills + Scope Toggle */}
          <div className="frx-filter-bar">
            <div className="frx-cat-pills" role="tablist" aria-label="Hạng mục xếp hạng">
              {BOARD_TABS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={boardKind === b.id}
                  className={`frx-cat-pill ${boardKind === b.id ? 'on' : ''}`}
                  style={{ ['--cat-col' as string]: b.accent } as CSSProperties}
                  onClick={() => {
                    sfx.click();
                    setBoardKind(b.id);
                  }}
                >
                  <span>{b.icon}</span>
                  <span>{b.label}</span>
                </button>
              ))}
            </div>

            <div className="frx-scope-wrap">
              <div className="frx-scope-seg" role="group" aria-label="Phạm vi hiển thị">
                <button
                  type="button"
                  className={rankScope === 'all' ? 'on' : ''}
                  onClick={() => {
                    sfx.click();
                    setRankScope('all');
                  }}
                >
                  🌍 Toàn Server
                </button>
                <button
                  type="button"
                  className={rankScope === 'friends' ? 'on' : ''}
                  onClick={() => {
                    sfx.click();
                    setRankScope('friends');
                  }}
                >
                  👥 Bạn Bè ({friendsState.friends.length})
                </button>
              </div>
              <button
                type="button"
                className="frx-refresh-btn"
                onClick={() => {
                  sfx.click();
                  bumpSocialRev();
                }}
                title="Làm mới bảng xếp hạng"
                aria-label="Làm mới bảng xếp hạng"
              >
                ↻
              </button>
            </div>
          </div>

          {/* Top 3 Visual Podium */}
          <SocialTop3Podium
            rows={displayedRows}
            stageTitle={activeBoardMeta.stageTitle}
            sourceTag={sourceTag}
            onInspect={(row) => openInspect(row.userId, row)}
          />

          {/* Compact My Position & Rivalry Bar */}
          <div className="frx-my-strip">
            <div className="frx-my-left">
              <span className="frx-my-rank frx-num">
                {myBoardRow ? `#${myBoardRow.rank}` : '—'}
              </span>
              <div className="frx-my-info">
                <b>
                  {g.profile?.name || 'Bạn'} ·{' '}
                  <span className="frx-num">
                    {fmt(myBoardRow?.score ?? 0)}
                    {myBoardRow?.unit ?? (boardKind === 'biggest' ? 'cm' : 'đ')}
                  </span>
                </b>
                <span>
                  {myAboveRow
                    ? `🎯 Cần +${fmt(Math.max(1, myAboveRow.score - (myBoardRow?.score ?? 0) + 1))}${myAboveRow.unit} để vượt #${myAboveRow.rank} ${myAboveRow.name}`
                    : myBoardRow?.rank === 1
                      ? '👑 Bạn đang dẫn đầu bảng xếp hạng này!'
                      : '🎣 Thả câu ngay để ghi danh lên bảng vàng!'}
                </span>
              </div>
            </div>

            <div className="frx-my-actions">
              {!tourneyView.registered && (
                <button
                  type="button"
                  className="frx-cta-gold"
                  onClick={handleRegisterWeekly}
                >
                  ⚡ Ghi Danh (+15%)
                </button>
              )}
              <button
                type="button"
                className="frx-btn-ghost"
                onClick={() => {
                  sfx.click();
                  openInspect('self');
                }}
              >
                👁️ Hồ Sơ Của Tôi
              </button>
            </div>
          </div>

          {/* Clean Ranked Table */}
          <section className="frx-table-card">
            {boardLoading && displayedRows.length === 0 ? (
              <div className="frx-empty-box">
                <span className="frx-spin" aria-hidden="true" />
                <b>Đang tải bảng xếp hạng…</b>
              </div>
            ) : rankScope === 'friends' && displayedRows.length <= 1 ? (
              <div className="frx-empty-box">
                <span className="frx-empty-emoji">👥</span>
                <b>Chưa có bạn bè nào trên bảng này!</b>
                <p>Chuyển sang tab Bạn Bè hoặc nhấn ➕ ở bảng Toàn Server để kết bạn &amp; so kè thành tích.</p>
                <button
                  type="button"
                  className="frx-cta-sky"
                  onClick={() => {
                    sfx.click();
                    setTab('friends');
                  }}
                >
                  🔍 Tìm &amp; Kết Bạn Ngay
                </button>
              </div>
            ) : (
              <div className="frx-table-list" role="table" aria-label="Danh sách xếp hạng">
                {displayedRows.slice(0, 30).map((row) => {
                  const look = anglerToAvatarLook(row);
                  const rodDef = ROD_BY_ID[row.rodId];
                  const titleDef = row.activeTitle ? TITLE_BY_ID[row.activeTitle] : null;
                  const fishDef = row.biggestFishId ? FISH_BY_ID[row.biggestFishId] : null;
                  const isBusy = Boolean(busyIds[row.userId]);

                  return (
                    <div
                      key={`${row.userId}-${row.rank}`}
                      role="button"
                      tabIndex={0}
                      className={`frx-row ${row.isSelf ? 'is-me' : ''} ${row.rank <= 3 ? `is-top-${row.rank}` : ''}`}
                      onClick={() => {
                        sfx.click();
                        openInspect(row.userId, row);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          sfx.click();
                          openInspect(row.userId, row);
                        }
                      }}
                    >
                      <span className="frx-col-rank frx-num">
                        {row.rank <= 3 ? MEDALS[row.rank - 1] : `#${row.rank}`}
                      </span>

                      <div className="frx-col-avatar">
                        <AvatarView look={look} chibiId={row.chibiId} head scale={1.35} />
                      </div>

                      <div className="frx-col-identity">
                        <div className="frx-row-name-line">
                          <b className="frx-row-name" title={row.name}>
                            {row.name}
                          </b>
                          <span className="frx-row-lv frx-num">Lv.{row.level}</span>
                          {row.isSelf && <em className="frx-me-tag">BẠN</em>}
                        </div>
                        <div className="frx-row-sub-line">
                          {titleDef ? (
                            <span
                              className="frx-row-title"
                              style={{ color: TIER_COLOR[titleDef.tier] }}
                            >
                              🏷️ {titleDef.name}
                            </span>
                          ) : (
                            <span className="frx-row-muted">
                              {fishDef ? `${fishDef.emoji} ${row.biggestCm}cm` : `🐟 ${fmt(row.fishCount)} cá`}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="frx-col-rod">
                        <RodVisual
                          rodId={row.rodId}
                          rarity={rodDef?.rarity ?? 'N'}
                          width={36}
                          height={20}
                          reelId={row.reelId}
                        />
                        <div className="frx-col-rod-meta">
                          <span className="frx-row-rod-name" title={rodDef?.name}>
                            {rodDef?.name ?? 'Cần Tre'}
                          </span>
                          {row.rodEnchant && <RodEnchantBadge enchantId={row.rodEnchant} size="xs" />}
                        </div>
                      </div>

                      <div className="frx-col-score frx-num">
                        <b>
                          {fmt(row.score)}
                          <small>{row.unit}</small>
                        </b>
                        <span>
                          {row.subtitle ||
                            (boardKind === 'biggest'
                              ? `🐟 ${fmt(row.fishCount)} con`
                              : row.biggestCm > 0
                                ? `📏 ${row.biggestCm}cm`
                                : `❤️ ${row.likesCount}`)}
                        </span>
                      </div>

                      <div
                        className="frx-col-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="frx-ico-btn is-view"
                          onClick={() => {
                            sfx.click();
                            openInspect(row.userId, row);
                          }}
                          title="Xem trang bị, đồ mặc & thành tích"
                        >
                          👁️ Xem
                        </button>

                        {!row.isSelf && row.friendStatus === 'none' && (
                          <button
                            type="button"
                            className="frx-ico-btn is-add"
                            disabled={isBusy}
                            onClick={() => void handleQuickAddFriend(row)}
                            title="Gửi lời mời kết bạn"
                            aria-label={`Kết bạn với ${row.name}`}
                          >
                            ➕
                          </button>
                        )}
                        {!row.isSelf && row.friendStatus === 'pending_sent' && (
                          <span className="frx-friend-state is-pending" title="Đã gửi lời mời kết bạn">
                            ⏳
                          </span>
                        )}
                        {!row.isSelf && row.friendStatus === 'pending_received' && (
                          <button
                            type="button"
                            className="frx-ico-btn is-accept"
                            disabled={isBusy}
                            onClick={() => void handleQuickAcceptFriend(row.userId)}
                            title="Đồng ý kết bạn"
                            aria-label={`Đồng ý kết bạn với ${row.name}`}
                          >
                            ✅
                          </button>
                        )}
                        {!row.isSelf && row.friendStatus === 'accepted' && (
                          <span className="frx-friend-state is-ok" title="Đã là bạn bè">
                            💚
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: ⚡ ĐUA TOP NHANH — CRYSTAL-CLEAR VISUAL 2-RACE DASHBOARD   */}
      {/* ================================================================= */}
      {tab === 'races' && (
        <div className="frx-body">
          <div className="frx-races-grid">
            {/* ---------- RACE 1: ⚡ ĐUA 15 PHÚT (LIVE SPRINT CUP) ---------- */}
            <section
              className="frx-race-card is-sprint"
              style={{ ['--race-col' as string]: theme.accent } as CSSProperties}
            >
              <div className="frx-race-head">
                <div className="frx-race-title-wrap">
                  <span className="frx-race-big-ico">{theme.icon}</span>
                  <div>
                    <div className="frx-race-eyebrow">
                      <i className="frx-live-dot" aria-hidden="true" />
                      <span>ĐUA 15 PHÚT · LƯỢT #{derbyDisplayNo}</span>
                    </div>
                    <h3>{theme.name}</h3>
                  </div>
                </div>
                <div className="frx-race-timer frx-num">
                  <small>Còn lại</small>
                  <b>{formatDerbyClock(derbyRemainingMs)}</b>
                </div>
              </div>

              {/* 1-Line Visual Goal + Your Live Position */}
              <div className="frx-goal-strip">
                <span className="frx-goal-pill is-accent">🎯 {theme.bonusTag}</span>
                <span className="frx-goal-pill">📍 {theme.targetZoneHint}</span>
                <span className="frx-goal-pill is-score frx-num">
                  Hạng #{playerDerbyRank} · {fmt(playerDerbyScore)}đ
                </span>
              </div>

              {/* 4 Visual Milestone Gift Chests */}
              <div className="frx-chests-block">
                <div className="frx-bar-head">
                  <span>🎁 4 Rương Mốc Điểm (Nhận ngay)</span>
                  <b className="frx-num">{fmt(playerDerbyScore)} / 2.000đ</b>
                </div>
                <div className="frx-progress-rail">
                  <div className="frx-progress-fill" style={{ width: `${derbyPct}%` }} />
                </div>

                <div className="frx-chest-grid-4">
                  {DERBY_TIERS.map((tier) => {
                    const reached = playerDerbyScore >= tier.points;
                    const claimed = roundState.claimed.includes(tier.id);
                    const canClaim = reached && !claimed;

                    return (
                      <button
                        key={tier.id}
                        type="button"
                        disabled={!canClaim}
                        className={`frx-chest-tile ${claimed ? 'is-claimed' : canClaim ? 'is-ready' : 'is-locked'}`}
                        onClick={() => claimDerbyTier(tier)}
                      >
                        <div className="frx-chest-top">
                          <span>{tier.medal}</span>
                          <b className="frx-num">{shortPoints(tier.points)}đ</b>
                        </div>
                        <div className="frx-chest-art">
                          {tier.visual.kind === 'bait' ? (
                            <BaitVisual baitId={tier.visual.id} size={28} />
                          ) : (
                            <BobberVisual bobberId={tier.visual.id} size={28} animated />
                          )}
                        </div>
                        <div className="frx-chest-chips">
                          {tier.chips.slice(0, 2).map((c) => (
                            <span key={c.label} className={`frx-mini-chip tone-${c.tone}`}>
                              {c.label}
                            </span>
                          ))}
                        </div>
                        <span className="frx-chest-cta">
                          {claimed ? '✅ Đã nhận' : canClaim ? '🎁 Nhận!' : `🔒 Còn ${fmt(tier.points - playerDerbyScore)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Top 5 Live Race Board (Click any rival to inspect!) */}
              <div className="frx-mini-board">
                <div className="frx-mini-board-head">
                  <span>🏁 Bảng Đua Trực Tiếp (Top 5)</span>
                  <small>Chạm đối thủ để xem đồ!</small>
                </div>

                <div className="frx-mini-board-list">
                  {derbyTop5.map((entry) => {
                    const rank = derbyBoard.findIndex((x) => x.id === entry.id) + 1;
                    const barW = Math.max(6, Math.round((entry.score / derbyLeaderScore) * 100));
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        className={`frx-sprint-row ${entry.isPlayer ? 'is-me' : ''}`}
                        onClick={() => {
                          sfx.click();
                          openInspect(entry.id, {
                            userId: entry.id,
                            name: entry.name,
                            chibiId: entry.chibiId,
                            biggestCm: entry.biggestCm,
                          });
                        }}
                      >
                        <span className="frx-sr-rank frx-num">
                          {rank <= 3 ? MEDALS[rank - 1] : `#${rank}`}
                        </span>
                        <span className="frx-sr-ava">
                          <AvatarView
                            chibiId={entry.chibiId}
                            look={entry.isPlayer ? playerLook : undefined}
                            head
                            scale={1.1}
                          />
                        </span>
                        <div className="frx-sr-mid">
                          <div className="frx-sr-name-row">
                            <b>{entry.name}</b>
                            {entry.isPlayer && <em className="frx-me-tag">BẠN</em>}
                            {entry.hot && <em className="frx-hot-tag">🔥</em>}
                          </div>
                          <div className="frx-sr-track">
                            <div className="frx-sr-fill" style={{ width: `${barW}%` }} />
                          </div>
                        </div>
                        <span className="frx-sr-pts frx-num">{fmt(entry.score)}đ</span>
                        <span className="frx-sr-eye" aria-hidden="true">
                          👁️
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="frx-race-foot">
                <span className="frx-race-gap">
                  {derbyAboveEntry
                    ? `🎯 Cần +${fmt(Math.max(1, derbyAboveEntry.score - playerDerbyScore + 1))}đ vượt ${derbyAboveEntry.name}`
                    : '👑 Bạn đang dẫn đầu lượt đua 15 phút!'}
                </span>
                <button
                  type="button"
                  className="frx-cta-gold"
                  onClick={() => {
                    sfx.click();
                    onClose?.();
                  }}
                >
                  🎣 Đi Câu Ngay
                </button>
              </div>
            </section>

            {/* ---------- RACE 2: ⏱️ THỬ THÁCH 1 GIỜ (HOURLY DERBY) ---------- */}
            <section className="frx-race-card is-hourly">
              <div className="frx-race-head">
                <div className="frx-race-title-wrap">
                  <span className="frx-race-big-ico">{hourlyDerby.emoji}</span>
                  <div>
                    <div className="frx-race-eyebrow is-emerald">
                      <span>THỬ THÁCH 1 GIỜ · MỖI GIỜ :00–:45</span>
                    </div>
                    <h3>{hourlyDerby.title}</h3>
                  </div>
                </div>
                <div className="frx-race-timer is-emerald frx-num">
                  <small>{hourlyDerby.active ? 'Đang mở' : 'Sắp mở'}</small>
                  <b>{formatEventCountdown(hourlyDerby.remainingMs)}</b>
                </div>
              </div>

              {/* 1-Line Objective Pill */}
              <div className="frx-goal-strip">
                <span className="frx-goal-pill is-emerald">🎯 {hourlyObjectiveShort}</span>
              </div>

              {/* Big Visual Progress Bar */}
              <div className="frx-hourly-meter">
                <div className="frx-hourly-big-num frx-num">
                  <strong>{hourlyProgressText}</strong>
                  <span>
                    / {hourlyMaxTarget} {hourlyDerby.unit}
                  </span>
                  <em>{hourlyPct}%</em>
                </div>
                <div className="frx-progress-rail is-thick is-emerald">
                  <div className="frx-progress-fill" style={{ width: `${hourlyPct}%` }} />
                </div>
              </div>

              {/* 3 Clickable Hourly Chest Cards */}
              <div className="frx-hourly-chests">
                {hourlyDerby.tiers.map((tier, idx) => {
                  const reached = hourlyState.progress >= tier.target;
                  const claimed = hourlyState.claimed.includes(tier.tier);
                  const canClaim = reached && !claimed;

                  return (
                    <div
                      key={tier.tier}
                      className={`frx-hchest-row ${claimed ? 'is-claimed' : canClaim ? 'is-ready' : ''}`}
                    >
                      <div className="frx-hchest-left">
                        <span className="frx-hchest-medal">{HOURLY_MEDALS[idx] ?? '🎁'}</span>
                        <div className="frx-hchest-info">
                          <div className="frx-hchest-top">
                            <b>{tier.label}</b>
                            <span className="frx-hchest-goal frx-num">
                              Mốc {tier.target} {hourlyDerby.unit}
                            </span>
                          </div>
                          <div className="frx-chest-chips">
                            {tier.reward.gold ? (
                              <span className="frx-mini-chip tone-gold">🪙 {fmt(tier.reward.gold)}</span>
                            ) : null}
                            {tier.reward.gems ? (
                              <span className="frx-mini-chip tone-gem">💎 {fmt(tier.reward.gems)}</span>
                            ) : null}
                            {tier.reward.shells ? (
                              <span className="frx-mini-chip tone-shell">🐚 {fmt(tier.reward.shells)}</span>
                            ) : null}
                            {tier.titleReward ? (
                              <span className="frx-mini-chip tone-rare">🏷️ Quán Quân Giờ</span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="frx-hchest-right">
                        {claimed ? (
                          <span className="frx-hchest-done">✅ Đã nhận</span>
                        ) : canClaim ? (
                          <button
                            type="button"
                            className="frx-btn-claim"
                            onClick={() => handleClaimHourlyTier(tier.tier)}
                          >
                            🎁 Nhận Quà
                          </button>
                        ) : (
                          <span className="frx-hchest-lock frx-num">
                            🔒 {hourlyProgressText}/{tier.target}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="frx-race-foot">
                <span className="frx-race-gap">💡 Tự động tính điểm khi bạn câu cá ở mọi vùng!</span>
                <button
                  type="button"
                  className="frx-cta-emerald"
                  onClick={() => {
                    sfx.click();
                    onClose?.();
                  }}
                >
                  🎣 Ra Hồ Câu
                </button>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: 🎁 GIẢI THƯỞNG & LUẬT — 3-SECOND VISUAL INFOGRAPHIC        */}
      {/* ================================================================= */}
      {tab === 'rewards' && (
        <div className="frx-body">
          {/* ROW 1: 3 VISUAL STEP CARDS */}
          <section className="frx-steps-grid" aria-label="3 bước tham gia giải đấu tuần">
            <div className={`frx-step-card ${tourneyView.registered ? 'is-done' : 'is-highlight'}`}>
              <div className="frx-step-head">
                <span className="frx-step-num">1️⃣</span>
                <div>
                  <h3>Ghi Danh Mùa Tuần</h3>
                  <small>+15% điểm tuần + 5 Mồi + 1 Xô Mồi</small>
                </div>
              </div>
              <div className="frx-step-actions">
                {!tourneyView.registered ? (
                  <button type="button" className="frx-cta-gold is-full" onClick={handleRegisterWeekly}>
                    ⚡ Ghi Danh Miễn Phí (+100đ)
                  </button>
                ) : (
                  <>
                    <span className="frx-step-ok">✅ Đã Ghi Danh (+15% Điểm)</span>
                    <button
                      type="button"
                      disabled={!canDailyCheckIn}
                      className={canDailyCheckIn ? 'frx-btn-claim is-full' : 'frx-btn-muted is-full'}
                      onClick={handleDailyCheckIn}
                    >
                      {canDailyCheckIn
                        ? `📅 Điểm Danh (+${TOURNAMENT_DAILY_CHECKIN_REWARD.points}đ · 🪙${TOURNAMENT_DAILY_CHECKIN_REWARD.gold})`
                        : '✅ Đã Điểm Danh Hôm Nay'}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="frx-step-card">
              <div className="frx-step-head">
                <span className="frx-step-num">2️⃣</span>
                <div>
                  <h3>Câu Cá Tích Điểm</h3>
                  <small>Câu ở bất kỳ vùng nào cũng lên Top</small>
                </div>
              </div>
              <div className="frx-formula-pills">
                <span>🐟 Cá Hiếm · Điểm cao</span>
                <span>📏 Cá To · +Cỡ cm</span>
                <span>✨ Đột Biến / Hoàn Hảo · ×2</span>
              </div>
              <div className="frx-step-stat frx-num">
                Điểm tuần của bạn: <b>{fmt(myWeeklyPoints)}đ</b>
              </div>
            </div>

            <div className="frx-step-card is-countdown">
              <div className="frx-step-head">
                <span className="frx-step-num">3️⃣</span>
                <div>
                  <h3>Lãnh Quà Chủ Nhật</h3>
                  <small>Tự động chốt bảng &amp; gửi quà Top 1–30</small>
                </div>
              </div>
              <div className="frx-big-clock frx-num">⏱️ {formatWeeklyClock(weekRemainingMs)}</div>
              <div className="frx-step-stat">
                {myWeeklyTier ? `Mốc hiện tại: ${myWeeklyTier.badge}` : '🎣 Câu thêm để vào Top 30!'}
              </div>
            </div>
          </section>

          {/* ROW 2: 5 RƯƠNG MỐC ĐIỂM TUẦN TỰ NHẬN */}
          <section className="frx-section-card">
            <div className="frx-sec-head">
              <h4>🧰 5 Rương Mốc Điểm Tuần (Nhận ngay khi đạt)</h4>
              <span className="frx-num">
                {fmt(myWeeklyPoints)} / 18.000đ
              </span>
            </div>

            <div className="frx-wk-chests">
              {WEEKLY_TOURNAMENT_TIERS.map((tier) => {
                const reached = myWeeklyPoints >= tier.points;
                const claimed = tourneyView.claimedTiers.includes(tier.id);
                const canClaim = reached && !claimed;

                return (
                  <button
                    key={tier.id}
                    type="button"
                    disabled={!canClaim}
                    className={`frx-wk-chest ${claimed ? 'is-claimed' : canClaim ? 'is-ready' : 'is-locked'}`}
                    onClick={() => handleClaimWeeklyTier(tier.id)}
                  >
                    <div className="frx-wk-chest-top">
                      <span className="frx-wk-ico">{tier.icon}</span>
                      <b className="frx-num">{shortPoints(tier.points)}đ</b>
                    </div>
                    <div className="frx-chest-chips">
                      {tier.chips.slice(0, 3).map((c) => (
                        <span key={c.label} className={`frx-mini-chip tone-${c.tone === 'mythic' ? 'rare' : c.tone}`}>
                          {c.label}
                        </span>
                      ))}
                    </div>
                    <span className="frx-chest-cta">
                      {claimed ? '✅ Đã nhận' : canClaim ? '🎁 Nhận ngay' : `🔒 ${shortPoints(tier.points)}đ`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ROW 3: BẢNG QUÀ ĐUA TOP TUẦN (4 VISUAL SHOWCASE CARDS) */}
          <section className="frx-section-card">
            <div className="frx-sec-head">
              <h4>🏆 Bảng Quà Đua Top Tuần (Phát mỗi Chủ Nhật)</h4>
              <span>Chốt theo Bảng Điểm Tuần</span>
            </div>

            <div className="frx-top-prizes">
              {/* Hạng 1 */}
              <div className={`frx-prize-card is-gold ${myWeeklyRank === 1 && myWeeklyPoints > 0 ? 'is-cur' : ''}`}>
                <div className="frx-prize-head">
                  <b>🥇 Hạng 1 · Quán Quân</b>
                  {myWeeklyRank === 1 && myWeeklyPoints > 0 && <em className="frx-cur-tag">📍 Của bạn</em>}
                </div>
                <div className="frx-prize-arts">
                  <RodVisual rodId="rod_diamond" rarity="MYTHIC" width={68} height={34} animated />
                  <CosmeticThumb kind="wings" id="wings_phoenix" size={38} />
                </div>
                <div className="frx-chest-chips">
                  <span className="frx-mini-chip tone-gem">💎 {fmt(r1.gems)}</span>
                  <span className="frx-mini-chip tone-gold">🪙 {fmt(r1.gold)}</span>
                  <span className="frx-mini-chip tone-rare">🎣 Cần Kim Cương</span>
                  <span className="frx-mini-chip tone-rare">🪽 Cánh Phượng</span>
                  <span className="frx-mini-chip tone-shell">🏷️ Top 1 Ngư Vương</span>
                </div>
              </div>

              {/* Hạng 2–3 */}
              <div
                className={`frx-prize-card is-silver ${myWeeklyRank >= 2 && myWeeklyRank <= 3 && myWeeklyPoints > 0 ? 'is-cur' : ''}`}
              >
                <div className="frx-prize-head">
                  <b>🥈 Hạng 2–3 · Á Quân</b>
                  {myWeeklyRank >= 2 && myWeeklyRank <= 3 && myWeeklyPoints > 0 && (
                    <em className="frx-cur-tag">📍 Của bạn</em>
                  )}
                </div>
                <div className="frx-prize-arts">
                  <ReelVisual reelId="reel_dragon" size={38} spinning />
                  <BaitVisual baitId="bait_abyss" size={34} />
                </div>
                <div className="frx-chest-chips">
                  <span className="frx-mini-chip tone-gem">💎 {fmt(r3.gems)}</span>
                  <span className="frx-mini-chip tone-gold">🪙 {fmt(r3.gold)}</span>
                  <span className="frx-mini-chip tone-rare">⚙️ Máy Long Châu</span>
                  <span className="frx-mini-chip tone-rare">🐉 ×3 Long Châu</span>
                  <span className="frx-mini-chip tone-shell">🏷️ Top 2–3</span>
                </div>
              </div>

              {/* Top 4–10 */}
              <div
                className={`frx-prize-card is-bronze ${myWeeklyRank >= 4 && myWeeklyRank <= 10 && myWeeklyPoints > 0 ? 'is-cur' : ''}`}
              >
                <div className="frx-prize-head">
                  <b>🥉 Top 4–10 · Cao Thủ</b>
                  {myWeeklyRank >= 4 && myWeeklyRank <= 10 && myWeeklyPoints > 0 && (
                    <em className="frx-cur-tag">📍 Của bạn</em>
                  )}
                </div>
                <div className="frx-prize-arts">
                  <BaitVisual baitId="bait_dragon_blood" size={38} />
                </div>
                <div className="frx-chest-chips">
                  <span className="frx-mini-chip tone-gem">💎 {fmt(r10.gems)}</span>
                  <span className="frx-mini-chip tone-gold">🪙 {fmt(r10.gold)}</span>
                  <span className="frx-mini-chip tone-rare">🔥 ×6 Huyết Long</span>
                  <span className="frx-mini-chip tone-shell">🏷️ Top 5</span>
                </div>
              </div>

              {/* Top 11–30 */}
              <div
                className={`frx-prize-card is-star ${myWeeklyRank >= 11 && myWeeklyRank <= 30 && myWeeklyPoints > 0 ? 'is-cur' : ''}`}
              >
                <div className="frx-prize-head">
                  <b>⭐ Top 11–30 · Vinh Danh</b>
                  {myWeeklyRank >= 11 && myWeeklyRank <= 30 && myWeeklyPoints > 0 && (
                    <em className="frx-cur-tag">📍 Của bạn</em>
                  )}
                </div>
                <div className="frx-prize-arts">
                  <BaitVisual baitId="bait_gold" size={38} />
                </div>
                <div className="frx-chest-chips">
                  <span className="frx-mini-chip tone-gem">💎 {fmt(r30.gems)}</span>
                  <span className="frx-mini-chip tone-gold">🪙 {fmt(r30.gold)}</span>
                  <span className="frx-mini-chip tone-rare">✨ ×6 Kim Thiền</span>
                </div>
              </div>
            </div>
          </section>

          {/* ROW 4: BẬC HẠNG MÙA + DANH HIỆU CỦA BẠN (COLLAPSIBLE) */}
          <section className="frx-section-card">
            <div className="frx-sec-head">
              <h4>🎖️ Bậc Hạng Mùa Giải</h4>
              <span>
                {leagueInfo.next
                  ? `Cần thêm ${fmt(Math.max(0, leagueInfo.next.minPoints - myWeeklyPoints))}đ lên ${leagueInfo.next.emblem} ${leagueInfo.next.shortName}`
                  : '👑 Đã chạm đỉnh Truyền Kỳ Ngư Vương!'}
              </span>
            </div>

            <div className="frx-league-ladder">
              {RANKED_LEAGUES.map((lg) => {
                const isCur = lg.id === leagueInfo.current.id;
                const passed = myWeeklyPoints >= lg.minPoints;
                return (
                  <div
                    key={lg.id}
                    className={`frx-lg-node ${isCur ? 'is-cur' : passed ? 'is-passed' : ''}`}
                    style={{ ['--lg-col' as string]: lg.color } as CSSProperties}
                  >
                    <span className="frx-lg-emblem">{lg.emblem}</span>
                    <b>{lg.shortName}</b>
                    <small className="frx-num">{shortPoints(lg.minPoints)}đ</small>
                  </div>
                );
              })}
            </div>

            <div className="frx-titles-accordion">
              <button
                type="button"
                className="frx-titles-toggle"
                onClick={() => {
                  sfx.click();
                  setTitlesOpen((v) => !v);
                }}
                aria-expanded={titlesOpen}
              >
                <span>
                  🏷️ Danh Hiệu Của Bạn ({ownedTitlesCount}/{allTournamentTitles.length}) ·{' '}
                  <b>{activeTitleDef ? `Đang đeo: ${activeTitleDef.name}` : 'Chưa đeo danh hiệu'}</b>
                </span>
                <span>{titlesOpen ? '▲ Thu gọn' : '▼ Chọn đeo'}</span>
              </button>

              {titlesOpen && (
                <div className="frx-titles-grid">
                  {allTournamentTitles.map((t) => {
                    const owned = ownedTitleSet.has(t.id);
                    const active = g.titles?.active === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!owned}
                        className={`frx-title-chip ${active ? 'is-active' : owned ? 'is-owned' : 'is-locked'}`}
                        style={{ ['--tc' as string]: TIER_COLOR[t.tier] } as CSSProperties}
                        title={t.hint}
                        onClick={() => handleEquipTitle(t.id)}
                      >
                        <span>{active ? '✅' : owned ? '🏷️' : '🔒'}</span>
                        <b>{t.name}</b>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: 👥 BẠN BÈ — SEARCH, REQUESTS & FRIENDS SHOWCASE HUB        */}
      {/* ================================================================= */}
      {tab === 'friends' && (
        <div className="frx-body">
          {/* Search Bar */}
          <section className="frx-search-card">
            <div className="frx-search-input-wrap">
              <span className="frx-search-ico" aria-hidden="true">
                🔍
              </span>
              <input
                type="text"
                className="frx-search-input"
                value={searchQuery}
                placeholder="Tìm cần thủ theo tên (VD: Ông Năm, Chị Hà, Thuyền Trưởng…)"
                onFocus={() => bus.emit('typing', true)}
                onBlur={() => bus.emit('typing', false)}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Tìm cần thủ theo tên"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="frx-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa"
                >
                  ✕
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <div className="frx-search-results">
                {searchLoading ? (
                  <div className="frx-search-empty">Đang tìm cần thủ…</div>
                ) : searchResults.length === 0 ? (
                  <div className="frx-search-empty">
                    Không tìm thấy cần thủ nào khớp "{searchQuery.trim()}".
                  </div>
                ) : (
                  searchResults.map((u) => {
                    const rodDef = ROD_BY_ID[u.rodId];
                    const busy = Boolean(busyIds[u.userId]);
                    return (
                      <div key={u.userId} className="frx-search-row">
                        <div
                          className="frx-search-left"
                          onClick={() => {
                            sfx.click();
                            openInspect(u.userId, u);
                          }}
                        >
                          <AvatarView look={anglerToAvatarLook(u)} chibiId={u.chibiId} head scale={1.2} />
                          <div>
                            <b>
                              {u.name} <small>Lv.{u.level}</small>
                            </b>
                            <span>
                              🎣 {rodDef?.name ?? 'Cần Tre'} · 📏 {u.biggestCm}cm
                            </span>
                          </div>
                        </div>

                        <div className="frx-search-actions">
                          <button
                            type="button"
                            className="frx-ico-btn is-view"
                            onClick={() => {
                              sfx.click();
                              openInspect(u.userId, u);
                            }}
                          >
                            👁️ Xem
                          </button>

                          {!u.isSelf && u.friendStatus === 'none' && (
                            <button
                              type="button"
                              className="frx-btn-claim"
                              disabled={busy}
                              onClick={() => void handleQuickAddFriend(u)}
                            >
                              ➕ Kết Bạn
                            </button>
                          )}
                          {!u.isSelf && u.friendStatus === 'pending_sent' && (
                            <span className="frx-friend-pill is-pending">⏳ Đã gửi</span>
                          )}
                          {!u.isSelf && u.friendStatus === 'pending_received' && (
                            <button
                              type="button"
                              className="frx-btn-claim"
                              disabled={busy}
                              onClick={() => void handleQuickAcceptFriend(u.userId)}
                            >
                              ✅ Đồng ý
                            </button>
                          )}
                          {!u.isSelf && u.friendStatus === 'accepted' && (
                            <span className="frx-friend-pill is-ok">💚 Bạn bè</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>

          {/* Pending Requests Strip (Only shown if incoming or outgoing > 0) */}
          {(friendsState.incoming.length > 0 || friendsState.outgoing.length > 0) && (
            <section className="frx-pending-card">
              {friendsState.incoming.length > 0 && (
                <div className="frx-pending-group">
                  <h4>💌 Lời Mời Kết Bạn Chờ Duyệt ({friendsState.incoming.length})</h4>
                  <div className="frx-pending-list">
                    {friendsState.incoming.map((req) => {
                      const busy = Boolean(busyIds[req.userId]);
                      return (
                        <div key={req.userId} className="frx-pending-row">
                          <button
                            type="button"
                            className="frx-pending-user"
                            onClick={() => {
                              sfx.click();
                              openInspect(req.userId, req);
                            }}
                          >
                            <AvatarView look={anglerToAvatarLook(req)} chibiId={req.chibiId} head scale={1.15} />
                            <div>
                              <b>{req.name}</b>
                              <small>
                                Lv.{req.level} · 📏 {req.biggestCm}cm
                              </small>
                            </div>
                          </button>
                          <div className="frx-pending-btns">
                            <button
                              type="button"
                              className="frx-btn-claim"
                              disabled={busy}
                              onClick={() => void handleQuickAcceptFriend(req.userId)}
                            >
                              ✅ Đồng ý
                            </button>
                            <button
                              type="button"
                              className="frx-btn-danger-sm"
                              disabled={busy}
                              onClick={() => void handleQuickRemoveFriend(req.userId)}
                            >
                              ✕ Từ chối
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {friendsState.outgoing.length > 0 && (
                <div className="frx-pending-group">
                  <h4>📤 Lời Mời Đã Gửi ({friendsState.outgoing.length})</h4>
                  <div className="frx-outgoing-chips">
                    {friendsState.outgoing.map((out) => (
                      <div key={out.userId} className="frx-out-chip">
                        <AvatarView look={anglerToAvatarLook(out)} chibiId={out.chibiId} head scale={0.95} />
                        <b>{out.name}</b>
                        <button
                          type="button"
                          disabled={Boolean(busyIds[out.userId])}
                          onClick={() => void handleQuickRemoveFriend(out.userId)}
                        >
                          Hủy
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Friends 2-Column Grid */}
          <section className="frx-section-card">
            <div className="frx-sec-head">
              <h4>💚 Danh Sách Bạn Bè ({friendsState.friends.length})</h4>
              <span>Chạm vào bạn bè để xem đồ &amp; so kè kỷ lục</span>
            </div>

            {friendsLoading && friendsState.friends.length === 0 ? (
              <div className="frx-empty-box">
                <span className="frx-spin" aria-hidden="true" />
                <b>Đang tải danh sách bạn bè…</b>
              </div>
            ) : friendsState.friends.length === 0 ? (
              <div className="frx-empty-box">
                <span className="frx-empty-emoji">🤝</span>
                <b>Bạn chưa kết bạn với cần thủ nào!</b>
                <p>Tìm tên ở ô phía trên hoặc ghé Bảng Xếp Hạng để kết bạn &amp; thả tim cho đối thủ yêu thích.</p>
                <button
                  type="button"
                  className="frx-cta-gold"
                  onClick={() => {
                    sfx.click();
                    setTab('rank');
                  }}
                >
                  🏆 Xem Bảng Xếp Hạng
                </button>
              </div>
            ) : (
              <div className="frx-friends-grid">
                {friendsState.friends.map((f) => {
                  const rodDef = ROD_BY_ID[f.rodId];
                  const titleDef = f.activeTitle ? TITLE_BY_ID[f.activeTitle] : null;
                  const isConfirm = confirmUnfriendId === f.userId;
                  const busyLike = Boolean(busyIds[`like:${f.userId}`]);
                  const busyRm = Boolean(busyIds[f.userId]);

                  return (
                    <article key={f.userId} className="frx-friend-card">
                      <div
                        className="frx-fc-top"
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          sfx.click();
                          openInspect(f.userId, f);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            sfx.click();
                            openInspect(f.userId, f);
                          }
                        }}
                      >
                        <div className="frx-fc-ava">
                          <AvatarView look={anglerToAvatarLook(f)} chibiId={f.chibiId} head scale={1.55} />
                        </div>
                        <div className="frx-fc-meta">
                          <div className="frx-fc-name-row">
                            <b title={f.name}>{f.name}</b>
                            <span className="frx-row-lv frx-num">Lv.{f.level}</span>
                          </div>
                          {titleDef && (
                            <span
                              className="frx-row-title"
                              style={{ color: TIER_COLOR[titleDef.tier] }}
                            >
                              🏷️ {titleDef.name}
                            </span>
                          )}
                          <div className="frx-fc-gear">
                            <RodVisual
                              rodId={f.rodId}
                              rarity={rodDef?.rarity ?? 'N'}
                              width={34}
                              height={18}
                              reelId={f.reelId}
                            />
                            <span>{rodDef?.name ?? 'Cần Tre'}</span>
                            {f.rodEnchant && <RodEnchantBadge enchantId={f.rodEnchant} size="xs" />}
                          </div>
                          <div className="frx-fc-stats frx-num">
                            <span>📏 {f.biggestCm}cm</span>
                            <span>🐟 {fmt(f.fishCount)}</span>
                            <span>❤️ {fmt(f.likesCount)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="frx-fc-actions">
                        <button
                          type="button"
                          className="frx-btn-ghost is-sm"
                          onClick={() => {
                            sfx.click();
                            openInspect(f.userId, f);
                          }}
                        >
                          👁️ Xem Hồ Sơ
                        </button>

                        <button
                          type="button"
                          disabled={busyLike}
                          className={`frx-btn-like ${f.isLikedByMe ? 'is-liked' : ''}`}
                          onClick={() => void handleQuickLike(f.userId)}
                        >
                          {f.isLikedByMe ? '💖 Đã Thích' : '❤️ Thả Tim'}
                        </button>

                        {isConfirm ? (
                          <button
                            type="button"
                            disabled={busyRm}
                            className="frx-btn-danger-sm"
                            onClick={() => void handleQuickRemoveFriend(f.userId)}
                          >
                            Xác nhận hủy?
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="frx-btn-unfriend"
                            onClick={() => setConfirmUnfriendId(f.userId)}
                          >
                            Hủy bạn
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* PLAYER INSPECT MODAL (DRESSED HERO DOLL + GEAR + RIVALRY + SOCIAL)*/}
      {/* ================================================================= */}
      {inspectTarget && (
        <PlayerInspectModal
          targetId={inspectTarget.userId}
          fallbackHint={inspectTarget.hint}
          onClose={() => setInspectTarget(null)}
          onSocialChange={bumpSocialRev}
        />
      )}
    </div>
  );
}

// ============================================================================
// SCOPED CSS — ALL SELECTORS STRICTLY UNDER .frx-root
// ============================================================================

const SOCIAL_ARENA_CSS = `
.frx-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #f1f5f9;
  font-family: var(--font-body, 'Be Vietnam Pro', system-ui, sans-serif);
  min-width: 0;
  max-width: 100%;
  overflow-x: hidden;
  padding-bottom: 6px;
}

.frx-root *,
.frx-root *::before,
.frx-root *::after {
  box-sizing: border-box;
}

.frx-root .frx-num {
  font-variant-numeric: tabular-nums;
}

/* ---------- 1. TOP COMMAND BAR ---------- */
.frx-root .frx-cmd-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(15, 29, 58, 0.92), rgba(9, 18, 38, 0.94));
  border: 1px solid rgba(250, 204, 21, 0.22);
  box-shadow: 0 8px 24px rgba(2, 6, 23, 0.38), inset 0 1px 0 rgba(254, 240, 138, 0.14);
}

.frx-root .frx-cmd-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.frx-root .frx-brand {
  display: flex;
  align-items: center;
  gap: 7px;
}

.frx-root .frx-brand-ico {
  font-size: 18px;
  filter: drop-shadow(0 2px 6px rgba(251, 191, 36, 0.55));
}

.frx-root .frx-brand h2 {
  margin: 0;
  font-family: var(--font-display, inherit);
  font-size: 14.5px;
  font-weight: 900;
  letter-spacing: 0.04em;
  background: linear-gradient(180deg, #fef08a 0%, #fbbf24 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  white-space: nowrap;
}

.frx-root .frx-league-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(251, 191, 36, 0.35);
  white-space: nowrap;
}

.frx-root .frx-tab-rail {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px;
  border-radius: 13px;
  background: rgba(4, 10, 24, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.16);
  flex-wrap: wrap;
}

.frx-root .frx-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.16s ease;
  white-space: nowrap;
}

.frx-root .frx-tab-btn:hover {
  color: #ffffff;
  background: rgba(148, 163, 184, 0.12);
}

.frx-root .frx-tab-btn.on {
  color: #0f172a;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: rgba(254, 240, 138, 0.65);
  box-shadow: 0 3px 12px rgba(245, 158, 11, 0.35);
}

.frx-root .frx-tab-btn.on.is-live {
  background: linear-gradient(135deg, #fb923c, #f43f5e);
  color: #ffffff;
  border-color: rgba(253, 186, 116, 0.55);
  box-shadow: 0 3px 12px rgba(244, 63, 94, 0.35);
}

.frx-root .frx-tab-btn.on.is-rewards {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
  border-color: rgba(167, 243, 208, 0.65);
  box-shadow: 0 3px 12px rgba(16, 185, 129, 0.35);
}

.frx-root .frx-tab-btn.on.is-friends {
  background: linear-gradient(135deg, #38bdf8, #0ea5e9);
  color: #082f49;
  border-color: rgba(186, 230, 253, 0.65);
  box-shadow: 0 3px 12px rgba(14, 165, 233, 0.35);
}

.frx-root .frx-live-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 8px #4ade80;
  animation: frxPulse 1.5s infinite;
}

@keyframes frxPulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.3); opacity: 0.55; }
}

.frx-root .frx-tab-badge,
.frx-root .frx-tab-rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
}

.frx-root .frx-tab-rank {
  background: rgba(15, 23, 42, 0.45);
  color: #fde68a;
}

.frx-root .frx-tab-btn.on .frx-tab-rank {
  background: rgba(15, 23, 42, 0.24);
  color: inherit;
}

.frx-root .frx-tab-badge {
  background: #f59e0b;
  color: #0f172a;
}

.frx-root .frx-tab-badge.is-emerald {
  background: #10b981;
  color: #052e16;
}

.frx-root .frx-tab-badge.is-rose {
  background: #f43f5e;
  color: #ffffff;
}

.frx-root .frx-cmd-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.frx-root .frx-clock-pill {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.28);
  white-space: nowrap;
}

.frx-root .frx-moments-btn {
  padding: 6px 11px;
  border-radius: 10px;
  border: 1px solid rgba(251, 191, 36, 0.34);
  background: rgba(251, 191, 36, 0.12);
  color: #fde68a;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.frx-root .frx-moments-btn:hover {
  background: rgba(251, 191, 36, 0.22);
  transform: translateY(-1px);
}

.frx-root .frx-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* ---------- 2. FILTER BAR (TAB 1) ---------- */
.frx-root .frx-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.frx-root .frx-cat-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.frx-root .frx-cat-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.65);
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.frx-root .frx-cat-pill:hover {
  border-color: var(--cat-col, #fbbf24);
  color: #ffffff;
}

.frx-root .frx-cat-pill.on {
  background: color-mix(in srgb, var(--cat-col, #fbbf24) 22%, rgba(15, 23, 42, 0.92));
  border-color: var(--cat-col, #fbbf24);
  color: #ffffff;
  box-shadow: 0 0 14px color-mix(in srgb, var(--cat-col, #fbbf24) 30%, transparent);
}

.frx-root .frx-scope-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.frx-root .frx-scope-seg {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: rgba(7, 14, 30, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.frx-root .frx-scope-seg button {
  padding: 5px 10px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.frx-root .frx-scope-seg button.on {
  background: rgba(56, 189, 248, 0.24);
  color: #e0f2fe;
}

.frx-root .frx-refresh-btn {
  width: 31px;
  height: 31px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
}

.frx-root .frx-refresh-btn:hover {
  color: #fde68a;
  border-color: rgba(251, 191, 36, 0.45);
}

/* ---------- 3. TOP 3 VISUAL PODIUM ---------- */
.frx-root .frx-podium {
  position: relative;
  border-radius: 18px;
  padding: 13px 16px 14px;
  background:
    radial-gradient(ellipse 56% 52% at 50% 10%, rgba(250, 204, 21, 0.16), transparent 70%),
    radial-gradient(ellipse 42% 40% at 15% 90%, rgba(56, 189, 248, 0.12), transparent 68%),
    linear-gradient(180deg, rgba(13, 27, 56, 0.92), rgba(7, 15, 34, 0.96));
  border: 1px solid rgba(250, 204, 21, 0.22);
  overflow: hidden;
}

.frx-root .frx-podium-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-bottom: 8px;
  margin-bottom: 14px;
  border-bottom: 1px solid rgba(250, 204, 21, 0.14);
}

.frx-root .frx-podium-eyebrow {
  font-size: 11.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: #fde68a;
}

.frx-root .frx-podium-hint {
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 600;
}

.frx-root .frx-podium-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.14fr) minmax(0, 0.96fr);
  align-items: end;
  gap: 12px;
  padding-top: 6px;
}

.frx-root .frx-pod-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: transparent;
  border: none;
  padding: 0;
  color: inherit;
  cursor: pointer;
  min-width: 0;
  transition: transform 0.18s ease;
}

.frx-root .frx-pod-col:not(:disabled):hover {
  transform: translateY(-4px);
}

.frx-root .frx-pod-col:disabled {
  cursor: default;
  opacity: 0.65;
}

.frx-root .frx-pod-avatar {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  min-height: 142px;
  height: auto;
  padding-top: 2px;
  margin-bottom: -4px;
  z-index: 2;
}

.frx-root .frx-pod-avatar.rank-1 {
  min-height: 164px;
}

.frx-root .frx-pod-rank-pill {
  position: relative;
  z-index: 3;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.frx-root .frx-pod-rank-pill.rank-1 {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.28), rgba(245, 158, 11, 0.24));
  color: #fef08a;
  border: 1px solid rgba(250, 204, 21, 0.58);
  box-shadow: 0 2px 10px rgba(250, 204, 21, 0.22);
}

.frx-root .frx-pod-rank-pill.rank-2 {
  background: rgba(226, 232, 240, 0.18);
  color: #e2e8f0;
  border: 1px solid rgba(226, 232, 240, 0.35);
}

.frx-root .frx-pod-rank-pill.rank-3 {
  background: rgba(251, 146, 60, 0.18);
  color: #fed7aa;
  border: 1px solid rgba(251, 146, 60, 0.36);
}

.frx-root .frx-pod-aura {
  position: absolute;
  bottom: 4px;
  width: 84px;
  height: 22px;
  border-radius: 50%;
  filter: blur(8px);
  z-index: 0;
}

.frx-root .frx-pod-aura.rank-1 {
  width: 104px;
  background: rgba(250, 204, 21, 0.55);
}

.frx-root .frx-pod-aura.rank-2 {
  background: rgba(203, 213, 225, 0.42);
}

.frx-root .frx-pod-aura.rank-3 {
  background: rgba(251, 146, 60, 0.42);
}

.frx-root .frx-pod-doll {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.frx-root .frx-pod-empty-ico {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px dashed rgba(148, 163, 184, 0.3);
}

.frx-root .frx-pod-plinth {
  position: relative;
  width: 100%;
  border-radius: 14px;
  padding: 12px 10px 10px;
  text-align: center;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.22);
}

.frx-root .frx-pod-plinth.rank-1 {
  min-height: 118px;
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.24), rgba(146, 64, 14, 0.26) 55%, rgba(15, 23, 42, 0.9));
  border-color: rgba(250, 204, 21, 0.52);
  box-shadow: 0 8px 24px rgba(245, 158, 11, 0.18);
}

.frx-root .frx-pod-plinth.rank-2 {
  min-height: 104px;
  background: linear-gradient(180deg, rgba(203, 213, 225, 0.18), rgba(30, 41, 59, 0.72));
  border-color: rgba(203, 213, 225, 0.36);
}

.frx-root .frx-pod-plinth.rank-3 {
  min-height: 100px;
  background: linear-gradient(180deg, rgba(251, 146, 60, 0.18), rgba(67, 20, 7, 0.45));
  border-color: rgba(251, 146, 60, 0.36);
}

.frx-root .frx-pod-col.is-me .frx-pod-plinth {
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.65), 0 8px 22px rgba(14, 165, 233, 0.24);
}

.frx-root .frx-pod-roman {
  position: absolute;
  right: 10px;
  top: 4px;
  font-size: 30px;
  font-weight: 900;
  opacity: 0.09;
  pointer-events: none;
}

.frx-root .frx-pod-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.frx-root .frx-pod-name-row {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  max-width: 100%;
}

.frx-root .frx-pod-name {
  font-size: 13.5px;
  font-weight: 900;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 170px;
}

.frx-root .frx-me-tag {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 5px;
  background: #38bdf8;
  color: #082f49;
  font-style: normal;
  font-size: 9.5px;
  font-weight: 900;
  flex-shrink: 0;
}

.frx-root .frx-pod-title,
.frx-root .frx-pod-lv {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.frx-root .frx-pod-score {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  margin-top: 2px;
}

.frx-root .frx-pod-score b {
  font-size: 18px;
  font-weight: 900;
  color: #fef08a;
}

.frx-root .frx-pod-score small {
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
}

.frx-root .frx-pod-rod {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.5);
  border: 1px solid rgba(148, 163, 184, 0.18);
  max-width: 100%;
}

.frx-root .frx-pod-rod-name {
  font-size: 10.5px;
  font-weight: 700;
  color: #cbd5e1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 120px;
}

/* ---------- 4. MY POSITION STRIP ---------- */
.frx-root .frx-my-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 14px;
  background: linear-gradient(90deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.85));
  border: 1px solid rgba(56, 189, 248, 0.3);
}

.frx-root .frx-my-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.frx-root .frx-my-rank {
  min-width: 42px;
  height: 36px;
  padding: 0 8px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 15px;
  font-weight: 900;
  background: rgba(56, 189, 248, 0.22);
  color: #e0f2fe;
  border: 1px solid rgba(56, 189, 248, 0.42);
}

.frx-root .frx-my-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.frx-root .frx-my-info b {
  font-size: 13px;
  color: #ffffff;
}

.frx-root .frx-my-info span {
  font-size: 11.5px;
  color: #bae6fd;
  font-weight: 600;
}

.frx-root .frx-my-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* ---------- 5. RANKED TABLE ---------- */
.frx-root .frx-table-card {
  border-radius: 16px;
  background: rgba(9, 18, 36, 0.86);
  border: 1px solid rgba(148, 163, 184, 0.18);
  padding: 8px;
  min-width: 0;
}

.frx-root .frx-table-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.frx-root .frx-row {
  display: grid;
  grid-template-columns: 42px 42px minmax(150px, 1.35fr) minmax(145px, 1.1fr) minmax(92px, 0.72fr) auto;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 12px;
  background: rgba(15, 28, 52, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.12);
  cursor: pointer;
  transition: all 0.14s ease;
  min-width: 0;
}

.frx-root .frx-row:hover {
  background: rgba(30, 50, 88, 0.85);
  border-color: rgba(251, 191, 36, 0.34);
  transform: translateX(2px);
}

.frx-root .frx-row.is-me {
  background: linear-gradient(90deg, rgba(14, 165, 233, 0.22), rgba(15, 28, 52, 0.82));
  border-color: rgba(56, 189, 248, 0.45);
}

.frx-root .frx-row.is-top-1 {
  border-color: rgba(250, 204, 21, 0.34);
}

.frx-root .frx-col-rank {
  text-align: center;
  font-size: 14px;
  font-weight: 900;
  color: #cbd5e1;
}

.frx-root .frx-col-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.28);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.frx-root .frx-col-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.frx-root .frx-row-name-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.frx-root .frx-row-name {
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frx-root .frx-row-lv {
  font-size: 10.5px;
  font-weight: 800;
  color: #94a3b8;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(148, 163, 184, 0.12);
  flex-shrink: 0;
}

.frx-root .frx-row-sub-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.frx-root .frx-row-title,
.frx-root .frx-row-muted {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frx-root .frx-col-rod {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.frx-root .frx-col-rod-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.frx-root .frx-row-rod-name {
  font-size: 11.5px;
  font-weight: 700;
  color: #e2e8f0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frx-root .frx-col-score {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
}

.frx-root .frx-col-score b {
  font-size: 14px;
  font-weight: 900;
  color: #fde68a;
}

.frx-root .frx-col-score small {
  font-size: 10.5px;
  font-weight: 700;
  margin-left: 2px;
  color: #cbd5e1;
}

.frx-root .frx-col-score span {
  font-size: 10.5px;
  color: #94a3b8;
  font-weight: 600;
}

.frx-root .frx-col-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  justify-content: flex-end;
}

.frx-root .frx-ico-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 29px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}

.frx-root .frx-ico-btn.is-view:hover {
  border-color: #38bdf8;
  color: #e0f2fe;
  background: rgba(14, 165, 233, 0.22);
}

.frx-root .frx-ico-btn.is-add {
  padding: 0 8px;
  border-color: rgba(52, 211, 153, 0.42);
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
}

.frx-root .frx-ico-btn.is-add:hover {
  background: rgba(16, 185, 129, 0.32);
}

.frx-root .frx-ico-btn.is-accept {
  padding: 0 8px;
  border-color: rgba(250, 204, 21, 0.55);
  background: rgba(250, 204, 21, 0.2);
}

.frx-root .frx-friend-state {
  display: inline-grid;
  place-items: center;
  width: 29px;
  height: 29px;
  border-radius: 8px;
  font-size: 13px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.frx-root .frx-friend-state.is-ok {
  border-color: rgba(52, 211, 153, 0.38);
  background: rgba(16, 185, 129, 0.14);
}

/* ---------- 6. TAB 2: VISUAL 2-RACE DASHBOARD ---------- */
.frx-root .frx-races-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 12px;
  align-items: start;
}

.frx-root .frx-race-card {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(13, 27, 54, 0.94), rgba(8, 16, 34, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.2);
  min-width: 0;
}

.frx-root .frx-race-card.is-sprint {
  border-color: color-mix(in srgb, var(--race-col, #f59e0b) 42%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--race-col, #f59e0b) 28%, transparent);
}

.frx-root .frx-race-card.is-hourly {
  border-color: rgba(52, 211, 153, 0.36);
  box-shadow: inset 0 1px 0 rgba(52, 211, 153, 0.22);
}

.frx-root .frx-race-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.frx-root .frx-race-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.frx-root .frx-race-big-ico {
  width: 44px;
  height: 44px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}

.frx-root .frx-race-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.05em;
  color: var(--race-col, #fbbf24);
}

.frx-root .frx-race-eyebrow.is-emerald {
  color: #34d399;
}

.frx-root .frx-race-head h3 {
  margin: 2px 0 0;
  font-size: 16px;
  font-weight: 900;
  color: #ffffff;
}

.frx-root .frx-race-timer {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 5px 11px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--race-col, #f59e0b) 16%, rgba(2, 6, 23, 0.8));
  border: 1px solid color-mix(in srgb, var(--race-col, #f59e0b) 40%, transparent);
  flex-shrink: 0;
}

.frx-root .frx-race-timer.is-emerald {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.42);
}

.frx-root .frx-race-timer small {
  font-size: 10px;
  font-weight: 700;
  color: #cbd5e1;
}

.frx-root .frx-race-timer b {
  font-size: 16px;
  font-weight: 900;
  color: #ffffff;
}

.frx-root .frx-goal-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.frx-root .frx-goal-pill {
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
}

.frx-root .frx-goal-pill.is-accent {
  background: color-mix(in srgb, var(--race-col, #f59e0b) 20%, rgba(15, 23, 42, 0.85));
  border-color: color-mix(in srgb, var(--race-col, #f59e0b) 48%, transparent);
  color: #fef08a;
}

.frx-root .frx-goal-pill.is-emerald {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.4);
  color: #a7f3d0;
}

.frx-root .frx-goal-pill.is-score {
  margin-left: auto;
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.42);
  color: #e0f2fe;
}

.frx-root .frx-chests-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.frx-root .frx-bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 800;
  color: #cbd5e1;
}

.frx-root .frx-bar-head b {
  color: #fde68a;
}

.frx-root .frx-progress-rail {
  height: 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
  overflow: hidden;
}

.frx-root .frx-progress-rail.is-thick {
  height: 11px;
}

.frx-root .frx-progress-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #f59e0b, #fde047);
  transition: width 0.3s ease;
}

.frx-root .frx-progress-rail.is-emerald .frx-progress-fill {
  background: linear-gradient(90deg, #10b981, #34d399, #a7f3d0);
}

.frx-root .frx-chest-grid-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.frx-root .frx-chest-tile,
.frx-root .frx-wk-chest {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 8px 6px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.18);
  color: #e2e8f0;
  cursor: default;
  transition: all 0.15s ease;
  min-width: 0;
}

.frx-root .frx-chest-tile.is-ready,
.frx-root .frx-wk-chest.is-ready {
  cursor: pointer;
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.24), rgba(15, 23, 42, 0.9));
  border-color: rgba(250, 204, 21, 0.72);
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.24);
}

.frx-root .frx-chest-tile.is-ready:hover,
.frx-root .frx-wk-chest.is-ready:hover {
  transform: translateY(-2px);
}

.frx-root .frx-chest-tile.is-claimed,
.frx-root .frx-wk-chest.is-claimed {
  opacity: 0.72;
  border-color: rgba(52, 211, 153, 0.34);
  background: rgba(6, 78, 59, 0.22);
}

.frx-root .frx-chest-top,
.frx-root .frx-wk-chest-top {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 900;
}

.frx-root .frx-chest-art {
  height: 30px;
  display: grid;
  place-items: center;
}

.frx-root .frx-chest-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
}

.frx-root .frx-mini-chip {
  padding: 2px 6px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
  white-space: nowrap;
}

.frx-root .frx-mini-chip.tone-gold {
  color: #fde68a;
  border-color: rgba(250, 204, 21, 0.3);
}

.frx-root .frx-mini-chip.tone-gem {
  color: #bae6fd;
  border-color: rgba(56, 189, 248, 0.32);
}

.frx-root .frx-mini-chip.tone-shell {
  color: #a7f3d0;
  border-color: rgba(52, 211, 153, 0.32);
}

.frx-root .frx-mini-chip.tone-rare {
  color: #e9d5ff;
  border-color: rgba(192, 132, 252, 0.36);
}

.frx-root .frx-chest-cta {
  width: 100%;
  text-align: center;
  padding: 3px 4px;
  border-radius: 7px;
  font-size: 10.5px;
  font-weight: 900;
  background: rgba(2, 6, 23, 0.52);
  color: #94a3b8;
}

.frx-root .frx-chest-tile.is-ready .frx-chest-cta,
.frx-root .frx-wk-chest.is-ready .frx-chest-cta {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
}

.frx-root .frx-chest-tile.is-claimed .frx-chest-cta,
.frx-root .frx-wk-chest.is-claimed .frx-chest-cta {
  color: #6ee7b7;
}

/* Mini Live Race Board */
.frx-root .frx-mini-board {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(5, 11, 24, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.14);
}

.frx-root .frx-mini-board-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 800;
  color: #e2e8f0;
}

.frx-root .frx-mini-board-head small {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 600;
}

.frx-root .frx-mini-board-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.frx-root .frx-sprint-row {
  display: grid;
  grid-template-columns: 28px 32px minmax(0, 1fr) auto 20px;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 5px 8px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.12);
  background: rgba(15, 28, 52, 0.6);
  color: #f1f5f9;
  text-align: left;
  cursor: pointer;
  transition: all 0.14s ease;
}

.frx-root .frx-sprint-row:hover {
  border-color: rgba(251, 191, 36, 0.42);
  background: rgba(30, 50, 88, 0.85);
}

.frx-root .frx-sprint-row.is-me {
  background: rgba(14, 165, 233, 0.22);
  border-color: rgba(56, 189, 248, 0.45);
}

.frx-root .frx-sr-rank {
  text-align: center;
  font-size: 12.5px;
  font-weight: 900;
}

.frx-root .frx-sr-ava {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(2, 6, 23, 0.7);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.frx-root .frx-sr-mid {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.frx-root .frx-sr-name-row {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.frx-root .frx-sr-name-row b {
  font-size: 12px;
  font-weight: 800;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frx-root .frx-hot-tag {
  font-style: normal;
  font-size: 11px;
}

.frx-root .frx-sr-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.7);
  overflow: hidden;
}

.frx-root .frx-sr-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--race-col, #f59e0b), #fde047);
}

.frx-root .frx-sr-pts {
  font-size: 12.5px;
  font-weight: 900;
  color: #fde68a;
}

.frx-root .frx-sr-eye {
  font-size: 12px;
  opacity: 0.72;
}

/* Hourly Meter & Chests */
.frx-root .frx-hourly-meter {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(6, 78, 59, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.28);
}

.frx-root .frx-hourly-big-num {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.frx-root .frx-hourly-big-num strong {
  font-size: 28px;
  font-weight: 900;
  color: #6ee7b7;
  line-height: 1;
}

.frx-root .frx-hourly-big-num span {
  font-size: 13px;
  font-weight: 700;
  color: #cbd5e1;
}

.frx-root .frx-hourly-big-num em {
  margin-left: auto;
  font-style: normal;
  font-size: 14px;
  font-weight: 900;
  color: #a7f3d0;
}

.frx-root .frx-hourly-chests {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.frx-root .frx-hchest-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.frx-root .frx-hchest-row.is-ready {
  border-color: rgba(52, 211, 153, 0.65);
  background: linear-gradient(90deg, rgba(16, 185, 129, 0.2), rgba(15, 23, 42, 0.88));
}

.frx-root .frx-hchest-row.is-claimed {
  opacity: 0.72;
}

.frx-root .frx-hchest-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.frx-root .frx-hchest-medal {
  font-size: 24px;
  flex-shrink: 0;
}

.frx-root .frx-hchest-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.frx-root .frx-hchest-info .frx-chest-chips {
  justify-content: flex-start;
}

.frx-root .frx-hchest-top {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.frx-root .frx-hchest-top b {
  font-size: 13px;
  color: #ffffff;
}

.frx-root .frx-hchest-goal {
  font-size: 11px;
  font-weight: 800;
  color: #6ee7b7;
}

.frx-root .frx-hchest-done {
  font-size: 12px;
  font-weight: 800;
  color: #6ee7b7;
  white-space: nowrap;
}

.frx-root .frx-hchest-lock {
  font-size: 11.5px;
  font-weight: 800;
  color: #94a3b8;
  white-space: nowrap;
}

.frx-root .frx-race-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 6px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

.frx-root .frx-race-gap {
  font-size: 11.5px;
  font-weight: 700;
  color: #cbd5e1;
}

/* ---------- 7. TAB 3: VISUAL REWARDS & RULES ---------- */
.frx-root .frx-steps-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.frx-root .frx-step-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  padding: 13px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(15, 28, 54, 0.92), rgba(8, 16, 34, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.frx-root .frx-step-card.is-highlight {
  border-color: rgba(250, 204, 21, 0.55);
  box-shadow: 0 0 18px rgba(250, 204, 21, 0.14);
}

.frx-root .frx-step-card.is-done {
  border-color: rgba(52, 211, 153, 0.36);
}

.frx-root .frx-step-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.frx-root .frx-step-num {
  font-size: 22px;
  line-height: 1;
}

.frx-root .frx-step-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 900;
  color: #ffffff;
}

.frx-root .frx-step-head small {
  font-size: 11.5px;
  color: #94a3b8;
  font-weight: 600;
}

.frx-root .frx-step-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.frx-root .frx-step-ok {
  font-size: 11.5px;
  font-weight: 800;
  color: #6ee7b7;
}

.frx-root .frx-formula-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.frx-root .frx-formula-pills span {
  padding: 4px 8px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 800;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
}

.frx-root .frx-big-clock {
  font-size: 22px;
  font-weight: 900;
  color: #fde047;
  text-align: center;
  padding: 4px 0;
}

.frx-root .frx-step-stat {
  font-size: 11.5px;
  font-weight: 700;
  color: #bae6fd;
}

.frx-root .frx-section-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 16px;
  background: rgba(9, 18, 36, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.frx-root .frx-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.frx-root .frx-sec-head h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 900;
  color: #ffffff;
}

.frx-root .frx-sec-head span {
  font-size: 11.5px;
  font-weight: 700;
  color: #94a3b8;
}

.frx-root .frx-wk-chests {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.frx-root .frx-wk-ico {
  font-size: 18px;
}

.frx-root .frx-top-prizes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

.frx-root .frx-prize-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.frx-root .frx-prize-card.is-gold {
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.18), rgba(15, 23, 42, 0.9));
  border-color: rgba(250, 204, 21, 0.45);
}

.frx-root .frx-prize-card.is-silver {
  background: linear-gradient(180deg, rgba(203, 213, 225, 0.14), rgba(15, 23, 42, 0.9));
  border-color: rgba(203, 213, 225, 0.34);
}

.frx-root .frx-prize-card.is-bronze {
  background: linear-gradient(180deg, rgba(251, 146, 60, 0.14), rgba(15, 23, 42, 0.9));
  border-color: rgba(251, 146, 60, 0.34);
}

.frx-root .frx-prize-card.is-cur {
  box-shadow: 0 0 0 2px #38bdf8;
}

.frx-root .frx-prize-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.frx-root .frx-prize-head b {
  font-size: 12.5px;
  color: #ffffff;
}

.frx-root .frx-cur-tag {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  padding: 2px 6px;
  border-radius: 999px;
  background: #38bdf8;
  color: #082f49;
}

.frx-root .frx-prize-arts {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 4px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.45);
}

/* League Ladder */
.frx-root .frx-league-ladder {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 7px;
}

.frx-root .frx-lg-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 6px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
  opacity: 0.6;
}

.frx-root .frx-lg-node.is-passed {
  opacity: 0.92;
  border-color: color-mix(in srgb, var(--lg-col) 35%, transparent);
}

.frx-root .frx-lg-node.is-cur {
  opacity: 1;
  background: color-mix(in srgb, var(--lg-col) 18%, rgba(15, 23, 42, 0.92));
  border-color: var(--lg-col);
  box-shadow: 0 0 14px color-mix(in srgb, var(--lg-col) 28%, transparent);
}

.frx-root .frx-lg-emblem {
  font-size: 20px;
}

.frx-root .frx-lg-node b {
  font-size: 11.5px;
  color: #ffffff;
}

.frx-root .frx-lg-node small {
  font-size: 10.5px;
  color: var(--lg-col);
  font-weight: 800;
}

/* Collapsible Titles */
.frx-root .frx-titles-accordion {
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  padding-top: 8px;
}

.frx-root .frx-titles-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.frx-root .frx-titles-toggle b {
  color: #fde68a;
}

.frx-root .frx-titles-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.frx-root .frx-title-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.72);
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 700;
  cursor: default;
}

.frx-root .frx-title-chip.is-owned {
  cursor: pointer;
  color: var(--tc, #f8fafc);
  border-color: color-mix(in srgb, var(--tc, #fbbf24) 45%, transparent);
}

.frx-root .frx-title-chip.is-active {
  cursor: pointer;
  color: #0f172a;
  background: var(--tc, #fbbf24);
  border-color: var(--tc, #fbbf24);
}

/* ---------- 8. TAB 4: FRIENDS HUB ---------- */
.frx-root .frx-search-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(9, 18, 36, 0.88);
  border: 1px solid rgba(56, 189, 248, 0.26);
}

.frx-root .frx-search-input-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  height: 40px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.24);
}

.frx-root .frx-search-input-wrap:focus-within {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.22);
}

.frx-root .frx-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: #f8fafc;
  font-size: 13px;
  font-weight: 600;
}

.frx-root .frx-search-clear {
  border: none;
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
}

.frx-root .frx-search-results {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.frx-root .frx-search-empty {
  padding: 10px;
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
}

.frx-root .frx-search-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 11px;
  background: rgba(15, 28, 52, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.frx-root .frx-search-left {
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  min-width: 0;
}

.frx-root .frx-search-left b {
  display: block;
  font-size: 13px;
  color: #ffffff;
}

.frx-root .frx-search-left b small {
  color: #94a3b8;
  font-weight: 700;
}

.frx-root .frx-search-left span {
  font-size: 11.5px;
  color: #cbd5e1;
}

.frx-root .frx-search-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.frx-root .frx-friend-pill {
  padding: 4px 9px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 800;
}

.frx-root .frx-friend-pill.is-pending {
  background: rgba(250, 204, 21, 0.16);
  color: #fde68a;
}

.frx-root .frx-friend-pill.is-ok {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
}

/* Pending Requests */
.frx-root .frx-pending-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(244, 63, 94, 0.14), rgba(15, 23, 42, 0.9));
  border: 1px solid rgba(251, 113, 133, 0.36);
}

.frx-root .frx-pending-group h4 {
  margin: 0 0 7px;
  font-size: 12.5px;
  font-weight: 900;
  color: #fecdd3;
}

.frx-root .frx-pending-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.frx-root .frx-pending-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(251, 113, 133, 0.24);
}

.frx-root .frx-pending-user {
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.frx-root .frx-pending-user b {
  display: block;
  font-size: 13px;
  color: #ffffff;
}

.frx-root .frx-pending-user small {
  font-size: 11px;
  color: #cbd5e1;
}

.frx-root .frx-pending-btns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.frx-root .frx-outgoing-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.frx-root .frx-out-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 12px;
}

.frx-root .frx-out-chip button {
  border: none;
  background: rgba(244, 63, 94, 0.22);
  color: #fda4af;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
}

/* Friends 2-Col Grid */
.frx-root .frx-friends-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.frx-root .frx-friend-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 9px;
  padding: 11px 12px;
  border-radius: 14px;
  background: rgba(15, 28, 52, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.2);
  transition: border-color 0.15s ease;
}

.frx-root .frx-friend-card:hover {
  border-color: rgba(56, 189, 248, 0.45);
}

.frx-root .frx-fc-top {
  display: flex;
  align-items: center;
  gap: 11px;
  cursor: pointer;
  min-width: 0;
}

.frx-root .frx-fc-ava {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(2, 6, 23, 0.7);
  border: 2px solid rgba(56, 189, 248, 0.36);
  display: grid;
  place-items: center;
  overflow: hidden;
  flex-shrink: 0;
}

.frx-root .frx-fc-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.frx-root .frx-fc-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.frx-root .frx-fc-name-row b {
  font-size: 13.5px;
  font-weight: 900;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frx-root .frx-fc-gear {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  color: #e2e8f0;
  flex-wrap: wrap;
}

.frx-root .frx-fc-stats {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
}

.frx-root .frx-fc-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 7px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

/* ---------- 9. SHARED BUTTONS & EMPTY STATES ---------- */
.frx-root .frx-cta-gold,
.frx-root .frx-cta-emerald,
.frx-root .frx-cta-sky,
.frx-root .frx-btn-claim,
.frx-root .frx-btn-ghost,
.frx-root .frx-btn-muted,
.frx-root .frx-btn-like,
.frx-root .frx-btn-danger-sm,
.frx-root .frx-btn-unfriend {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 7px 13px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
  transition: all 0.14s ease;
}

.frx-root .is-full {
  width: 100%;
}

.frx-root .is-sm {
  padding: 5px 10px;
  font-size: 11.5px;
}

.frx-root .frx-cta-gold {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.32);
}

.frx-root .frx-cta-gold:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.frx-root .frx-cta-emerald,
.frx-root .frx-btn-claim {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
  box-shadow: 0 3px 12px rgba(16, 185, 129, 0.28);
}

.frx-root .frx-cta-sky {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
}

.frx-root .frx-btn-ghost {
  background: rgba(15, 23, 42, 0.78);
  border-color: rgba(148, 163, 184, 0.28);
  color: #e2e8f0;
}

.frx-root .frx-btn-ghost:hover {
  border-color: #38bdf8;
  color: #ffffff;
}

.frx-root .frx-btn-muted {
  background: rgba(15, 23, 42, 0.55);
  border-color: rgba(148, 163, 184, 0.16);
  color: #94a3b8;
  cursor: default;
}

.frx-root .frx-btn-like {
  padding: 5px 10px;
  font-size: 11.5px;
  background: rgba(244, 63, 94, 0.16);
  border-color: rgba(251, 113, 133, 0.34);
  color: #fda4af;
}

.frx-root .frx-btn-like.is-liked {
  background: rgba(244, 63, 94, 0.3);
  border-color: rgba(251, 113, 133, 0.65);
  color: #ffffff;
}

.frx-root .frx-btn-danger-sm {
  padding: 5px 10px;
  font-size: 11.5px;
  background: rgba(239, 68, 68, 0.24);
  border-color: rgba(248, 113, 113, 0.5);
  color: #fecaca;
}

.frx-root .frx-btn-unfriend {
  margin-left: auto;
  padding: 5px 9px;
  font-size: 11px;
  background: transparent;
  color: #94a3b8;
}

.frx-root .frx-btn-unfriend:hover {
  color: #fda4af;
}

.frx-root .frx-empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 16px;
  text-align: center;
  color: #cbd5e1;
}

.frx-root .frx-empty-emoji {
  font-size: 32px;
}

.frx-root .frx-empty-box p {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
  max-width: 420px;
}

.frx-root .frx-spin {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 3px solid rgba(56, 189, 248, 0.22);
  border-top-color: #38bdf8;
  animation: frxSpin 0.8s linear infinite;
}

@keyframes frxSpin {
  to { transform: rotate(360deg); }
}

/* ---------- 10. RESPONSIVE ---------- */
@media (max-width: 980px) {
  .frx-root .frx-races-grid,
  .frx-root .frx-steps-grid,
  .frx-root .frx-friends-grid {
    grid-template-columns: 1fr;
  }

  .frx-root .frx-top-prizes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .frx-root .frx-wk-chests {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .frx-root .frx-league-ladder {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .frx-root .frx-tab-rail,
  .frx-root .frx-cat-pills {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .frx-root .frx-tab-rail::-webkit-scrollbar,
  .frx-root .frx-cat-pills::-webkit-scrollbar { display: none; }
  .frx-root .frx-tab-rail > *,
  .frx-root .frx-cat-pills > * { flex-shrink: 0; }

  .frx-root .frx-podium-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .frx-root .frx-pod-col.rank-1 {
    order: -1;
  }
  .frx-root .frx-pod-avatar {
    min-height: 112px;
  }
  .frx-root .frx-pod-plinth {
    min-height: 0;
    padding: 10px 12px;
  }

  .frx-root .frx-row {
    grid-template-columns: 32px 36px minmax(0, 1fr) auto;
    row-gap: 6px;
  }
  .frx-root .frx-col-actions {
    grid-column: 1 / -1;
    justify-content: flex-end;
    padding-top: 6px;
    border-top: 1px dashed rgba(148, 163, 184, 0.14);
  }
  .frx-root .frx-col-rod,
  .frx-root .frx-col-score span {
    display: none;
  }

  .frx-root .frx-my-actions,
  .frx-root .frx-race-head,
  .frx-root .frx-race-foot,
  .frx-root .frx-hchest-row,
  .frx-root .frx-search-row,
  .frx-root .frx-pending-row,
  .frx-root .frx-fc-actions,
  .frx-root .frx-scope-wrap {
    flex-wrap: wrap;
  }
  .frx-root .frx-ico-btn {
    min-height: 34px;
    padding: 0 10px;
  }
  .frx-root .frx-refresh-btn {
    width: 36px;
    height: 36px;
  }
  .frx-root .frx-search-clear {
    width: 30px;
    height: 30px;
  }

  .frx-root .frx-chest-grid-4,
  .frx-root .frx-top-prizes,
  .frx-root .frx-wk-chests {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 440px) {
  .frx-root .frx-chest-grid-4,
  .frx-root .frx-top-prizes,
  .frx-root .frx-wk-chests,
  .frx-root .frx-league-ladder {
    grid-template-columns: 1fr;
  }
}

@media (max-height: 500px) {
  .frx-root .frx-pod-avatar { min-height: 102px; }
  .frx-root .frx-pod-plinth { min-height: 0; padding: 8px 10px; }
  .frx-root .frx-tab-rail,
  .frx-root .frx-cat-pills {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .frx-root .frx-tab-rail::-webkit-scrollbar,
  .frx-root .frx-cat-pills::-webkit-scrollbar { display: none; }
  .frx-root .frx-tab-rail > *,
  .frx-root .frx-cat-pills > * { flex-shrink: 0; }
}
`;
