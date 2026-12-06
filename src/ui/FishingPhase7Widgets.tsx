import { memo, useMemo, type CSSProperties } from 'react';
import { lookOf, type AvatarLook } from '../art/avatar';
import { FishVisual } from '../art/fishArt';
import {
  MUTATION_VISUAL_STYLES,
  MutationBadge,
  MutationSparkleOverlay,
  SplashBurstSvg,
} from '../art/fishingVisuals';
import { FISH_MUTATIONS, formatEventCountdown } from '../game/config/events';
import {
  DUEL_ROUNDS,
  getActiveDuelModifier,
  getSeaBossPhase,
  type SeaBossDef,
} from '../game/config/phase7Events';
import type {
  DuelMatchResolution,
  DuelOpponentCatchRoll,
} from '../game/logic/phase7Events';
import type { MidReelTreasureLoot } from '../game/logic/fishingFeatures';
import type {
  DuelOpponentSpec,
  FishMutationId,
  PlayableChibiId,
  WorldSeaBossState,
} from '../game/types';
import { fmt } from '../game/utils';
import { AvatarView } from './AvatarView';
import { TitleBadge } from './TitleBadge';

// ============================================================================
// SHARED TYPES
// ============================================================================

export interface DuelRoundEntry {
  round: number;
  myScore: number;
  oppScore: number;
  myFishName: string;
  myFishEmoji: string;
  myCm: number;
  oppCatch: DuelOpponentCatchRoll;
  /** true trong Live PvP khi bạn đã xong lượt này nhưng đối thủ trực tuyến chưa lên cá */
  oppPending?: boolean;
}

export interface SeaBossLastHit {
  seq: number;
  damage: number;
  crit: boolean;
  justDefeated: boolean;
}

export function duelOpponentLook(opponent: DuelOpponentSpec): AvatarLook {
  const gender: 'm' | 'f' = opponent.gender === 'f' || opponent.gender === 'female' ? 'f' : 'm';
  const c = opponent.cosmetics ?? {};
  return lookOf({
    chibiId: opponent.chibiId,
    gender,
    skin: 1,
    hair: 0,
    hairStyle: 'short',
    eyes: 0,
    eyeStyle: 'sparkle',
    cloth: 0,
    armor: null,
    cosmetics: {
      hat: c.hat ?? null,
      top: c.top ?? null,
      bottom: c.bottom ?? null,
      shoes: c.shoes ?? null,
      neck: c.neck ?? null,
      ear: c.ear ?? null,
      face: c.face ?? null,
      back: c.back ?? null,
      wings: c.wings ?? null,
      pet: c.pet ?? null,
    },
  });
}

// ============================================================================
// 1. 🐉 SEA BOSS RAID BANNER (HUD THANH MÁU THỦY QUÁI NGAY ĐẦU MÀN CÂU)
// ============================================================================

export interface SeaBossRaidBannerProps {
  boss: SeaBossDef;
  bossState: WorldSeaBossState;
  remainingMs: number;
  lastHit: SeaBossLastHit | null;
  remoteHitTicker?: { seq: number; text: string } | null;
  onOpenBossHub?: () => void;
}

export function SeaBossRaidBanner({
  boss,
  bossState,
  remainingMs,
  lastHit,
  remoteHitTicker,
  onOpenBossHub,
}: SeaBossRaidBannerProps) {
  const hpPct = Math.max(0, Math.min(100, (bossState.hp / Math.max(1, bossState.maxHp)) * 100));
  const dmgPct = Math.max(0, Math.min(100, (bossState.myDamage / Math.max(1, bossState.maxHp)) * 100));
  const phaseInfo = useMemo(() => getSeaBossPhase(bossState.hp, bossState.maxHp), [bossState.hp, bossState.maxHp]);

  const unclaimedCount = useMemo(() => {
    let n = 0;
    for (const m of boss.milestones) {
      const req = Math.round(bossState.maxHp * m.pct);
      if (bossState.myDamage >= req && !bossState.claimedMilestones.includes(m.index)) n++;
    }
    if (bossState.defeated && !bossState.defeatClaimed) n++;
    return n;
  }, [boss.milestones, bossState]);

  const barGradient =
    hpPct <= 20
      ? 'linear-gradient(90deg, #dc2626, #f43f5e, #fb7185)'
      : hpPct <= 50
        ? 'linear-gradient(90deg, #ea580c, #f59e0b, #fde047)'
        : `linear-gradient(90deg, ${boss.accent}, ${boss.color}, #e0f2fe)`;

  return (
    <div
      key={lastHit ? `boss_${lastHit.seq}` : 'boss_steady'}
      className={`f7-boss-banner ${lastHit ? 'is-hit' : ''} ${bossState.defeated ? 'is-defeated' : ''}`}
      style={
        {
          '--f7-boss': boss.color,
          '--f7-boss-accent': boss.accent,
        } as CSSProperties
      }
      title={`${boss.name} (${boss.zoneName}) · Sát thương bạn đã gây: ${fmt(bossState.myDamage)} DMG (${bossState.hits} cú đánh)`}
    >
      <div className="f7-boss-top">
        <div className="f7-boss-id">
          <span className="f7-boss-ico" aria-hidden="true">
            {boss.emoji}
          </span>
          <b className="f7-boss-name">{boss.name}</b>
          {!bossState.defeated && (
            <span
              className="f7-boss-phase"
              style={{ color: phaseInfo.color, borderColor: `${phaseInfo.color}77` }}
              title={phaseInfo.ruleText}
            >
              P{phaseInfo.phase} · {phaseInfo.shortLabel}
            </span>
          )}
          <span className="f7-boss-timer">⏱ {formatEventCountdown(remainingMs)}</span>
        </div>

        <div className="f7-boss-right">
          <span className="f7-boss-hp-num">
            {bossState.defeated ? (
              <b className="c-gold">👑 ĐÃ HẠ GỤC</b>
            ) : (
              <>
                <b>{fmt(bossState.hp)}</b>
                <small>/{fmt(bossState.maxHp)} HP</small>
              </>
            )}
          </span>
          {unclaimedCount > 0 && onOpenBossHub && (
            <button
              type="button"
              className="f7-boss-claim-chip"
              onClick={onOpenBossHub}
              title="Mở Trung Tâm Sự Kiện → Săn Thủy Quái để nhận rương thưởng"
            >
              🎁 Nhận ({unclaimedCount})
            </button>
          )}
        </div>
      </div>

      {/* Thanh HP Thủy Quái + 3 mốc rương sát thương */}
      <div className="f7-boss-bar-wrap">
        <div className="f7-boss-track">
          <div className="f7-boss-fill" style={{ width: `${hpPct}%`, background: barGradient }} />
          {boss.milestones.map((m) => {
            const req = Math.round(bossState.maxHp * m.pct);
            const reached = bossState.myDamage >= req;
            const claimed = bossState.claimedMilestones.includes(m.index);
            // Vị trí mốc hiển thị theo % máu còn lại tương ứng sát thương cần gây (tính từ trái sang phải theo dmg)
            const leftPct = Math.min(92, Math.max(12, Math.round(m.pct * 100)));
            return (
              <span
                key={m.index}
                className={`f7-boss-dot ${claimed ? 'claimed' : reached ? 'ready' : ''}`}
                style={{ left: `${leftPct}%` }}
                title={`${m.label} (${fmt(req)} DMG): ${claimed ? 'Đã nhận' : reached ? 'Sẵn sàng nhận!' : `Còn ${fmt(req - bossState.myDamage)} DMG`}`}
              >
                {claimed ? '✓' : '🎁'}
              </span>
            );
          })}
        </div>

        <div className="f7-boss-meta-foot">
          <span>
            ⚔️ Gây: <b style={{ color: boss.color }}>{fmt(bossState.myDamage)}</b> ({Math.round(dmgPct)}%) ·{' '}
            <em className="f7-boss-weak" title={`Mồi khắc hệ +35% sát thương: ${boss.weakBaitLabel}`}>
              🎯 {boss.weakBaitLabel}
            </em>
          </span>
          {lastHit && (
            <span
              key={lastHit.seq}
              className={`f7-boss-dmg-pop ${lastHit.crit ? 'crit' : ''}`}
            >
              -{fmt(lastHit.damage)} DMG{lastHit.crit ? ' ⚡ CRIT!' : ''}
            </span>
          )}
        </div>
        {remoteHitTicker && (
          <div key={remoteHitTicker.seq} className="f7-boss-coop-ticker">
            {remoteHitTicker.text}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 2. ⚔️ 1v1 DUEL ARENA HEADER (THANH TỈ SỐ VS TRỰC TIẾP 3 LƯỢT)
// ============================================================================

export interface DuelArenaHeaderProps {
  playerName: string;
  playerLook: AvatarLook;
  playerChibiId: PlayableChibiId;
  opponent: DuelOpponentSpec;
  myScore: number;
  oppScore: number;
  rounds: DuelRoundEntry[];
  lastOppToast: { seq: number; text: string; perfect: boolean } | null;
  isLivePvp?: boolean;
  waitingOppSec?: number | null;
}

export function DuelArenaHeader({
  playerName,
  playerLook,
  playerChibiId,
  opponent,
  myScore,
  oppScore,
  rounds,
  lastOppToast,
  isLivePvp = false,
  waitingOppSec = null,
}: DuelArenaHeaderProps) {
  const oppLook = useMemo(() => duelOpponentLook(opponent), [opponent]);
  const arenaMod = useMemo(() => getActiveDuelModifier(), []);
  const activeRound = Math.min(DUEL_ROUNDS, rounds.length + 1);
  const myLead = myScore > oppScore;
  const oppLead = oppScore > myScore;

  return (
    <div className={`f7-duel-bar ${isLivePvp ? 'is-live' : ''}`}>
      <div className="f7-duel-main">
        {/* TRÁI: Bạn */}
        <div className={`f7-duel-side me ${myLead ? 'leading' : ''}`}>
          <div className="f7-duel-av">
            <AvatarView look={playerLook} chibiId={playerChibiId} head scale={2.0} animate={false} />
          </div>
          <div className="f7-duel-copy">
            <span className="f7-duel-name">{playerName}</span>
            <b className="f7-duel-score">{fmt(myScore)}đ</b>
          </div>
        </div>

        {/* GIỮA: VS + 3 chấm lượt + Cược */}
        <div className="f7-duel-center">
          <div className="f7-duel-vs-row">
            <span className="f7-duel-vs">⚔️ VS</span>
            {isLivePvp && <span className="f7-live-badge">🟢 TRỰC TUYẾN</span>}
            <span className="f7-duel-stake">
              {opponent.stakeGold > 0 ? `🪙 ${fmt(opponent.stakeGold)}` : 'Giao hữu'}
            </span>
            <span
              className="f7-duel-mod"
              style={{ color: arenaMod.color, borderColor: `${arenaMod.color}66` }}
              title={`Luật Đấu Trường giờ này: ${arenaMod.name} — ${arenaMod.ruleText}`}
            >
              {arenaMod.emoji} {arenaMod.name}
            </span>
          </div>
          <div className="f7-duel-dots" aria-label={`Lượt ${activeRound} trên ${DUEL_ROUNDS}`}>
            {[1, 2, 3].map((rNum) => {
              const entry = rounds.find((x) => x.round === rNum);
              const cls = entry
                ? entry.oppPending
                  ? 'pending'
                  : entry.myScore > entry.oppScore
                    ? 'win'
                    : entry.myScore < entry.oppScore
                      ? 'lose'
                      : 'draw'
                : rNum === activeRound
                  ? 'current'
                  : '';
              return (
                <span
                  key={rNum}
                  className={`f7-duel-dot ${cls}`}
                  title={
                    entry
                      ? entry.oppPending
                        ? `Lượt ${rNum}: Bạn ${fmt(entry.myScore)}đ · Đang chờ đối thủ`
                        : `Lượt ${rNum}: Bạn ${fmt(entry.myScore)}đ vs ${fmt(entry.oppScore)}đ`
                      : `Lượt ${rNum}/${DUEL_ROUNDS}`
                  }
                >
                  {rNum}
                </span>
              );
            })}
          </div>
        </div>

        {/* PHẢI: Đối thủ */}
        <div className={`f7-duel-side opp ${oppLead ? 'leading' : ''}`}>
          <div className="f7-duel-copy right">
            <span className="f7-duel-name">
              {opponent.badge ? `${opponent.badge} ` : ''}
              {opponent.name}
            </span>
            <b className="f7-duel-score">{fmt(oppScore)}đ</b>
          </div>
          <div className="f7-duel-av opp">
            <AvatarView look={oppLook} chibiId={opponent.chibiId} head scale={2.0} animate={false} />
          </div>
        </div>
      </div>

      {/* Trạng thái chờ đối thủ trực tuyến (chỉ hiện khi bạn đã xong 3 lượt trước đối thủ) */}
      {waitingOppSec !== null && waitingOppSec > 0 && (
        <div className="f7-duel-wait-pill">
          ⏳ Chờ đối thủ hoàn thành… ({waitingOppSec}s)
        </div>
      )}

      {/* Ticker siêu gọn báo cú giật cá vừa rồi của đối thủ */}
      {lastOppToast && (
        <div
          key={lastOppToast.seq}
          className={`f7-duel-ticker ${lastOppToast.perfect ? 'perfect' : ''}`}
        >
          {lastOppToast.text}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. 🏆 DUEL RESULT OVERLAY (BẢNG TỔNG KẾT THẮNG / THUA / HÒA SAU 3 LƯỢT)
// ============================================================================

export interface DuelResultOverlayProps {
  playerName: string;
  playerLook: AvatarLook;
  playerChibiId: PlayableChibiId;
  opponent: DuelOpponentSpec;
  rounds: DuelRoundEntry[];
  resolution: DuelMatchResolution;
  isLivePvp?: boolean;
  onRematch: () => void;
  onClose: () => void;
}

export function DuelResultOverlay({
  playerName,
  playerLook,
  playerChibiId,
  opponent,
  rounds,
  resolution,
  isLivePvp = false,
  onRematch,
  onClose,
}: DuelResultOverlayProps) {
  const oppLook = useMemo(() => duelOpponentLook(opponent), [opponent]);
  const outcomeTitle =
    resolution.outcome === 'win'
      ? '🏆 CHIẾN THẮNG!'
      : resolution.outcome === 'draw'
        ? '🤝 HÒA KỊCH TÍNH!'
        : '⚔️ THẤT BẠI';

  return (
    <div className={`f7-result-panel outcome-${resolution.outcome}`}>
      <div className="f7-result-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="f7-result-title">{outcomeTitle}</span>
          {isLivePvp && <span className="f7-live-badge">🟢 TRỰC TUYẾN</span>}
        </div>
        <div className="f7-result-scoreboard">
          <div className="f7-res-player">
            <div className="f7-duel-av lg">
              <AvatarView look={playerLook} chibiId={playerChibiId} head scale={2.3} animate={false} />
            </div>
            <span>{playerName}</span>
            <b className="c-mint">{fmt(resolution.myScore)}đ</b>
          </div>

          <span className="f7-res-dash">—</span>

          <div className="f7-res-player">
            <div className="f7-duel-av lg opp">
              <AvatarView look={oppLook} chibiId={opponent.chibiId} head scale={2.3} animate={false} />
            </div>
            <span>{opponent.name}</span>
            <b className="c-rose">{fmt(resolution.oppScore)}đ</b>
          </div>
        </div>
      </div>

      {/* Bảng so sánh 3 lượt trực quan */}
      <div className="f7-res-rounds">
        {rounds.map((r) => {
          const myWon = r.myScore > r.oppScore;
          const oppWon = r.oppScore > r.myScore;
          return (
            <div key={r.round} className="f7-res-round-row">
              <div className={`f7-rr-cell me ${myWon ? 'win' : ''}`}>
                <span className="f7-rr-fish">
                  {r.myFishEmoji} {r.myFishName}
                  {r.myCm > 0 ? ` · ${r.myCm}cm` : ''}
                </span>
                <b>{fmt(r.myScore)}đ</b>
              </div>
              <span className="f7-rr-badge">L{r.round}</span>
              <div className={`f7-rr-cell opp ${oppWon ? 'win' : ''}`}>
                <b>{fmt(r.oppScore)}đ</b>
                <span className="f7-rr-fish">
                  {r.oppCatch.fishEmoji} {r.oppCatch.fishName} · {r.oppCatch.sizeCm}cm
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Phần thưởng gọn 1 hàng */}
      <div className="f7-res-rewards">
        {resolution.goldDelta !== 0 && (
          <span className={`f7-rchip ${resolution.goldDelta > 0 ? 'gold' : 'loss'}`}>
            {resolution.goldDelta > 0 ? `+${fmt(resolution.goldDelta)}🪙` : `${fmt(resolution.goldDelta)}🪙`}
          </span>
        )}
        {resolution.trophiesDelta !== 0 && (
          <span className={`f7-rchip ${resolution.trophiesDelta > 0 ? 'trophy' : 'loss'}`}>
            {resolution.trophiesDelta > 0 ? `+${resolution.trophiesDelta}🏆` : `${resolution.trophiesDelta}🏆`}
          </span>
        )}
        {resolution.streak >= 1 && (
          <span className="f7-rchip streak">🔥 Chuỗi ×{resolution.streak}</span>
        )}
        {resolution.tokensEarned > 0 && (
          <span className="f7-rchip token">+{resolution.tokensEarned}🎫</span>
        )}
        {resolution.eventPointsEarned > 0 && (
          <span className="f7-rchip pts">+{resolution.eventPointsEarned}đ Sự kiện</span>
        )}
      </div>

      {/* 2 nút hành động: Tái Đấu / Đóng */}
      <div className="f7-res-actions">
        <button type="button" className="btn sm gold f7-rematch-btn" onClick={onRematch}>
          ⚔️ Tái Đấu
        </button>
        <button type="button" className="btn sm ghost" onClick={onClose}>
          Đóng
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 4. ✨ CATCH SHOWCASE CARD (THẺ TRƯNG BÀY CÁ BẮT ĐƯỢC HIỆN ĐẠI, LUNG LINH)
// ============================================================================

export interface CatchShowcaseCardProps {
  fishProp: { id: string; name: string; rarity: any; mutation?: FishMutationId };
  name: string;
  rarityLabel: string;
  color: string;
  rippleColor: string;
  cm: number;
  kg: number | string;
  points: number;
  tierEmoji?: string;
  tierName?: string;
  mutation?: FishMutationId;
  desc?: string;
  isNewSpecies?: boolean;
  isRecord?: boolean;
  perfectHooked?: boolean;
  isSuperRare?: boolean;
  comboStreak?: number;
  crown?: 'king' | 'mini';
  speciesStar?: number;
  speciesStarUp?: boolean;
  locked?: boolean;
  caughtInFrenzy?: boolean;
  relicDropped?: boolean;
  goldenSpotActive?: boolean;
  bossDamage?: {
    damage: number;
    crit: boolean;
    justDefeated: boolean;
    bonusDrops?: {
      kind: string;
      id: string;
      name: string;
      emoji: string;
      rarity: string;
      qty: number;
      isNew?: boolean;
      convertedText?: string;
    }[];
  } | null;
  duelRoundScore?: { round: number; myScore: number; oppScore: number; oppName: string } | null;
  titles?: { id: string; name: string; color: string }[];
  sellGold: number;
  sellGems: number;
  hotFishMult?: number;
  goldenTideActive?: boolean;
  quickSold: string | null;
  canSell: boolean;
  momentPinned: boolean;
  hasMoment: boolean;
  savingPng: 'idle' | 'saving' | 'saved';
  winTreasure?: MidReelTreasureLoot | null;
  winBottleFound?: { title: string } | null;
  winTreasureClaimed?: string | null;
  topOvertake?: { newRank: number; title: { id?: string; name: string; tier: string }; tierColor: string } | null;
  continueLabel?: string;
  onContinue: () => void;
  onQuickSell: () => void;
  onPinMoment: () => void;
  onDownloadPng: () => void;
  onOpenAlbum: () => void;
  onOpenBottles: () => void;
  onOpenBossHub?: () => void;
}

export function CatchShowcaseCard({
  fishProp,
  name,
  rarityLabel,
  color,
  rippleColor,
  cm,
  kg,
  points,
  tierEmoji,
  tierName,
  mutation,
  desc,
  isNewSpecies,
  isRecord,
  perfectHooked,
  isSuperRare,
  comboStreak,
  crown,
  speciesStar,
  speciesStarUp,
  locked,
  caughtInFrenzy,
  relicDropped,
  goldenSpotActive,
  bossDamage,
  duelRoundScore,
  titles,
  sellGold,
  sellGems,
  hotFishMult,
  goldenTideActive,
  quickSold,
  momentPinned,
  hasMoment,
  savingPng,
  winTreasure,
  winBottleFound,
  winTreasureClaimed,
  topOvertake,
  continueLabel = '🎣 Câu Tiếp',
  onContinue,
  onPinMoment,
  onDownloadPng,
  onOpenAlbum,
  onOpenBottles,
  onOpenBossHub,
}: CatchShowcaseCardProps) {
  const mutDef = mutation ? FISH_MUTATIONS[mutation] : undefined;
  const mutStyle = mutation ? MUTATION_VISUAL_STYLES[mutation] : undefined;
  const glowColor = mutDef ? mutDef.color : color;

  return (
    <div className="f7-catch-wrap">
      {topOvertake && (
        <div className="f7-overtake-pill">
          🏆 TOP {topOvertake.newRank} ·{' '}
          {topOvertake.title.id ? (
            <TitleBadge title={topOvertake.title.id} size="sm" />
          ) : (
            <b style={{ color: topOvertake.tierColor }}>{topOvertake.title.name}</b>
          )}
        </div>
      )}

      {isSuperRare && (
        <div className="f7-mythic-ribbon">🌟 CÁ THẦN THOẠI · +💎50 Kim Cương!</div>
      )}

      <div
        className={`f7-showcase-card ${mutation ? 'has-mut' : ''} ${isSuperRare ? 'is-mythic' : ''}`}
        style={
          {
            '--f7-glow': glowColor,
            borderColor: mutStyle ? mutStyle.border : `${color}aa`,
            boxShadow: mutStyle
              ? mutStyle.glowShadow
              : `0 0 28px ${color}3b, inset 0 1px 0 rgba(255,255,255,0.22)`,
          } as CSSProperties
        }
        title={desc || undefined}
      >
        <div className="f7-showcase-aura" aria-hidden="true" />

        {/* TRÁI: Hình cá phóng rõ + Hào quang + Sparkle */}
        <div className="f7-showcase-art">
          <div className="f7-showcase-splash">
            <SplashBurstSvg
              color={mutDef ? mutDef.glow : rippleColor}
              accent={glowColor}
              size={54}
            />
          </div>
          {mutation && <MutationSparkleOverlay mutation={mutation} />}
          <FishVisual fish={fishProp} width={166} height={96} animated />
        </div>

        {/* PHẢI: Tên + Tem nổi bật + Chỉ số gọn 1 hàng */}
        <div className="f7-showcase-body">
          <div className="f7-sc-head">
            <span className="f7-sc-name">{name}</span>
            <span className="f7-sc-rar" style={{ color, borderColor: `${color}88`, background: `${color}22` }}>
              {rarityLabel}
            </span>
            {tierName && (
              <span className="f7-sc-tier">
                {tierEmoji} {tierName}
              </span>
            )}
          </div>

          {mutation && (
            <div className="f7-sc-mut-row">
              <MutationBadge mutation={mutation} size="sm" showMult showPrefix />
            </div>
          )}

          {/* Chỉ số gọn 1 dòng */}
          <div className="f7-sc-metrics">
            <span>
              <b>{cm}cm</b>
            </span>
            <i className="f7-dot">·</i>
            <span>
              <b>{kg}kg</b>
            </span>
            {(sellGold > 0 || sellGems > 0) && !quickSold && (
              <>
                <i className="f7-dot">·</i>
                <span className="f7-sc-price">
                  {sellGold > 0 && `🪙 ${fmt(sellGold)}`}
                  {sellGold > 0 && sellGems > 0 ? ' + ' : ''}
                  {sellGems > 0 && `💎 ${sellGems}`}
                  {hotFishMult && hotFishMult > 1 ? <em>×{hotFishMult}</em> : null}
                  {goldenTideActive && sellGold > 0 ? <em>+18%</em> : null}
                </span>
              </>
            )}
            <i className="f7-dot">·</i>
            <span className="f7-sc-pts">🏆 +{points}</span>
          </div>

          {/* Dải tem ngữ cảnh siêu gọn */}
          <div className="f7-sc-chips">
            {isNewSpecies && <span className="f7-chip new">✨ MỚI</span>}
            {isRecord && <span className="f7-chip record">👑 KỶ LỤC</span>}
            {perfectHooked && <span className="f7-chip perfect">⚡ HOÀN HẢO</span>}
            {bossDamage && (
              <button
                type="button"
                className={`f7-chip boss ${bossDamage.crit ? 'crit' : ''}`}
                onClick={onOpenBossHub}
                title="Sát thương gây lên Thủy Quái — bấm mở bảng Thủy Quái"
              >
                🐉 -{fmt(bossDamage.damage)} DMG{bossDamage.crit ? ' ⚡' : ''}
              </button>
            )}
            {duelRoundScore && (
              <span
                className={`f7-chip duel ${duelRoundScore.myScore >= duelRoundScore.oppScore ? 'win' : 'lose'}`}
                title={`Lượt ${duelRoundScore.round}/3: Bạn +${fmt(duelRoundScore.myScore)}đ vs ${duelRoundScore.oppName} +${fmt(duelRoundScore.oppScore)}đ`}
              >
                ⚔️ +{fmt(duelRoundScore.myScore)}đ (L{duelRoundScore.round}/3)
              </span>
            )}
            {goldenSpotActive && <span className="f7-chip golden">🌟 Điểm Vàng</span>}
            {comboStreak && comboStreak >= 2 ? (
              <span className="f7-chip combo">🔥 ×{comboStreak}</span>
            ) : null}
            {crown === 'king' && <span className="f7-chip crown">👑 Vương Miện</span>}
            {crown === 'mini' && <span className="f7-chip mini">🎀 Tí Hon</span>}
            {speciesStar && speciesStar > 0 ? (
              <span className={`f7-chip star ${speciesStarUp ? 'up' : ''}`}>
                {'★'.repeat(speciesStar)}
                {speciesStarUp ? ' ↑' : ''}
              </span>
            ) : null}
            {relicDropped && <span className="f7-chip relic">🔮 +1 Cổ Vật</span>}
            {caughtInFrenzy && <span className="f7-chip frenzy">⚡ +50%</span>}
            {locked && <span className="f7-chip lock">🔒 Khóa</span>}
            {titles?.map((t) => (
              <TitleBadge key={t.id} title={t.id} size="xs" />
            ))}
          </div>
        </div>
      </div>

      {/* Dải thưởng phụ ngắn gọn (nếu vừa móc rương / vớt chai thư / boss rơi cần & vật phẩm hiếm) */}
      {(winTreasure || winBottleFound || winTreasureClaimed || (bossDamage?.bonusDrops?.length ?? 0) > 0) && (
        <div className="f7-bonus-strip">
          {bossDamage?.bonusDrops?.map((d, idx) => (
            <span
              key={`bdrop-${d.id}-${idx}`}
              className="f7-bonus-item"
              style={
                d.kind === 'rod'
                  ? {
                      borderColor: 'rgba(250, 204, 21, 0.78)',
                      background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(236, 72, 153, 0.22))',
                      color: '#fef08a',
                      fontWeight: 900,
                    }
                  : undefined
              }
            >
              {d.kind === 'rod'
                ? `🌟 BOSS RƠI CẦN [${d.rarity}] ${d.emoji} ${d.name}${d.isNew ? ' (VĨNH VIỄN!)' : ` · ${d.convertedText ?? ''}`}`
                : `🎁 Boss rơi: ${d.emoji} +${d.qty} ${d.name}`}
            </span>
          ))}
          {winTreasure && <span className="f7-bonus-item">{winTreasure.summary}</span>}
          {winTreasureClaimed && <span className="f7-bonus-item">{winTreasureClaimed}</span>}
          {winBottleFound && (
            <button type="button" className="f7-bonus-btn" onClick={onOpenBottles}>
              🍾 Chai thư: {winBottleFound.title} →
            </button>
          )}
        </div>
      )}

      {/* Thanh thao tác 1 chạm: Ghim Khoảnh Khắc · (PNG/Album) · Câu Tiếp (Bán cá cố định tại Chợ Cá Cô Tư) */}
      <div className="f7-sc-actions">
        <button
          type="button"
          className={`f7-btn pin ${momentPinned ? 'pinned' : ''}`}
          onClick={onPinMoment}
          title={momentPinned ? 'Đã ghim lên Hồ Sơ — bấm để bỏ ghim' : 'Lưu & ghim Khoảnh Khắc lên Hồ Sơ Cần Thủ'}
        >
          {momentPinned ? '📌 Đã Ghim ✓' : '📌 Ghim Khoảnh Khắc'}
        </button>

        {hasMoment && (
          <button
            type="button"
            className="f7-btn png"
            disabled={savingPng === 'saving'}
            onClick={onDownloadPng}
            title="Tải ảnh bưu thiếp PNG lưu niệm"
          >
            {savingPng === 'saving' ? '⏳' : savingPng === 'saved' ? '✔ PNG' : '📸 PNG'}
          </button>
        )}

        {hasMoment && (
          <button
            type="button"
            className="f7-btn album"
            onClick={onOpenAlbum}
            title="Xem trong Phòng Lưu Niệm"
          >
            🖼️
          </button>
        )}

        <button type="button" className="f7-btn next" onClick={onContinue}>
          {continueLabel}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// SCOPED STYLES (f7-*)
// ============================================================================

export const FishingPhase7Styles = memo(function FishingPhase7Styles() {
  return <style>{FISHING_PHASE7_CSS}</style>;
});

const FISHING_PHASE7_CSS = `
/* ---- 1. SEA BOSS RAID BANNER ---- */
.f7-boss-banner {
  padding: 6px 14px 7px;
  background: linear-gradient(95deg, rgba(8, 16, 36, 0.92), color-mix(in srgb, var(--f7-boss, #38bdf8) 18%, rgba(10, 18, 36, 0.92)), rgba(8, 16, 36, 0.92));
  border-bottom: 1px solid color-mix(in srgb, var(--f7-boss, #38bdf8) 52%, transparent);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.f7-boss-banner.is-hit {
  animation: f7BossShake 0.38s cubic-bezier(0.22, 1.2, 0.36, 1);
}
.f7-boss-banner.is-defeated {
  background: linear-gradient(95deg, rgba(120, 53, 15, 0.45), rgba(234, 179, 8, 0.28), rgba(120, 53, 15, 0.45));
  border-bottom-color: rgba(253, 224, 71, 0.72);
}
@keyframes f7BossShake {
  0% { transform: translateX(0); filter: brightness(1.3); }
  22% { transform: translateX(-4px); }
  48% { transform: translateX(4px); }
  74% { transform: translateX(-2px); }
  100% { transform: translateX(0); filter: brightness(1); }
}
.f7-boss-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.f7-boss-id {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.f7-boss-ico {
  font-size: 16px;
  filter: drop-shadow(0 0 8px var(--f7-boss, #38bdf8));
}
.f7-boss-name {
  font-size: 12.5px;
  font-weight: 900;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.f7-boss-timer {
  font-size: 10px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(250, 204, 21, 0.4);
  padding: 1px 6px;
  border-radius: 99px;
  white-space: nowrap;
}
.f7-boss-phase {
  font-size: 9px;
  font-weight: 900;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid;
  padding: 1px 6px;
  border-radius: 99px;
  white-space: nowrap;
  letter-spacing: 0.03em;
}
.f7-boss-weak {
  font-style: normal;
  color: #fde68a;
  font-weight: 800;
}
.f7-duel-mod {
  font-size: 9px;
  font-weight: 900;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid;
  padding: 0.5px 6px;
  border-radius: 99px;
  white-space: nowrap;
}
.f7-boss-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.f7-boss-hp-num {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: #e2e8f0;
}
.f7-boss-hp-num small {
  color: #94a3b8;
  font-size: 10px;
}
.f7-boss-hp-num .c-gold {
  color: #fde047;
}
.f7-boss-claim-chip {
  font-size: 10px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  border: 1px solid #fef9c3;
  border-radius: 99px;
  padding: 1.5px 8px;
  cursor: pointer;
  box-shadow: 0 0 10px rgba(250, 204, 21, 0.55);
  animation: f7Pulse 1.3s ease-in-out infinite alternate;
}
@keyframes f7Pulse {
  from { transform: scale(1); }
  to { transform: scale(1.05); }
}
.f7-boss-bar-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.f7-boss-track {
  position: relative;
  height: 10px;
  border-radius: 99px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.14);
  overflow: visible;
}
.f7-boss-fill {
  height: 100%;
  border-radius: 99px;
  transition: width 0.32s cubic-bezier(0.22, 1, 0.36, 1);
  box-shadow: 0 0 10px color-mix(in srgb, var(--f7-boss, #38bdf8) 55%, transparent);
}
.f7-boss-dot {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 9px;
  background: rgba(15, 23, 42, 0.92);
  border: 1.5px solid rgba(148, 163, 184, 0.55);
  color: #cbd5e1;
  pointer-events: auto;
}
.f7-boss-dot.ready {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: #fef9c3;
  color: #1c1002;
  box-shadow: 0 0 10px rgba(250, 204, 21, 0.85);
}
.f7-boss-dot.claimed {
  background: rgba(16, 185, 129, 0.85);
  border-color: #a7f3d0;
  color: #022c22;
  font-weight: 900;
}
.f7-boss-meta-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 10.5px;
  color: #cbd5e1;
  min-height: 16px;
}
.f7-boss-dmg-pop {
  font-size: 11px;
  font-weight: 900;
  color: #7dd3fc;
  background: rgba(14, 165, 233, 0.22);
  border: 1px solid rgba(56, 189, 248, 0.6);
  padding: 0.5px 8px;
  border-radius: 99px;
  animation: f7DmgPop 0.45s cubic-bezier(0.22, 1.4, 0.36, 1);
}
.f7-boss-dmg-pop.crit {
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f97316);
  border-color: #fef9c3;
  box-shadow: 0 0 12px rgba(251, 146, 60, 0.72);
}
@keyframes f7DmgPop {
  0% { transform: translateY(6px) scale(0.8); opacity: 0; }
  60% { transform: translateY(-2px) scale(1.08); opacity: 1; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}

/* ---- 2. 1v1 DUEL ARENA HEADER ---- */
.f7-duel-bar {
  padding: 7px 14px;
  background: linear-gradient(90deg, rgba(16, 185, 129, 0.16), rgba(15, 23, 42, 0.9) 35%, rgba(15, 23, 42, 0.9) 65%, rgba(244, 63, 94, 0.18));
  border-bottom: 1px solid rgba(251, 191, 36, 0.36);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.f7-duel-main {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
}
.f7-duel-side {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.f7-duel-side.opp {
  justify-content: flex-end;
}
.f7-duel-av {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: rgba(16, 185, 129, 0.22);
  border: 1.5px solid rgba(52, 211, 153, 0.72);
}
.f7-duel-av.opp {
  background: rgba(244, 63, 94, 0.22);
  border-color: rgba(251, 113, 133, 0.72);
}
.f7-duel-av.lg {
  width: 44px;
  height: 44px;
}
.f7-duel-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}
.f7-duel-copy.right {
  align-items: flex-end;
  text-align: right;
}
.f7-duel-name {
  font-size: 11px;
  font-weight: 800;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 148px;
}
.f7-duel-score {
  font-size: 14px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  color: #f8fafc;
}
.f7-duel-side.me.leading .f7-duel-score { color: #6ee7b7; }
.f7-duel-side.opp.leading .f7-duel-score { color: #fda4af; }
.f7-duel-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.f7-duel-vs-row {
  display: flex;
  align-items: center;
  gap: 5px;
}
.f7-duel-vs {
  font-size: 10.5px;
  font-weight: 900;
  color: #fde047;
  letter-spacing: 0.04em;
}
.f7-duel-stake {
  font-size: 9.5px;
  font-weight: 800;
  color: #fef3c7;
  background: rgba(245, 158, 11, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.45);
  padding: 0.5px 6px;
  border-radius: 99px;
}
.f7-duel-dots {
  display: flex;
  align-items: center;
  gap: 5px;
}
.f7-duel-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.78);
  border: 1.5px solid rgba(148, 163, 184, 0.42);
  color: #94a3b8;
}
.f7-duel-dot.current {
  border-color: #38bdf8;
  color: #e0f2fe;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.65);
}
.f7-duel-dot.win {
  background: rgba(16, 185, 129, 0.85);
  border-color: #a7f3d0;
  color: #022c22;
}
.f7-duel-dot.lose {
  background: rgba(244, 63, 94, 0.85);
  border-color: #fecdd3;
  color: #fff;
}
.f7-duel-dot.draw {
  background: rgba(245, 158, 11, 0.85);
  border-color: #fef08a;
  color: #1c1002;
}
.f7-duel-ticker {
  font-size: 10.5px;
  font-weight: 700;
  color: #fecdd3;
  background: rgba(244, 63, 94, 0.14);
  border: 1px solid rgba(251, 113, 133, 0.35);
  border-radius: 8px;
  padding: 2.5px 8px;
  text-align: center;
  animation: f7DmgPop 0.35s ease;
}
.f7-duel-ticker.perfect {
  color: #fef08a;
  border-color: rgba(250, 204, 21, 0.55);
  background: rgba(245, 158, 11, 0.18);
}

/* ---- 3. DUEL RESULT OVERLAY ---- */
.f7-result-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background: radial-gradient(circle at 50% 0%, rgba(250, 204, 21, 0.22), rgba(10, 18, 36, 0.94) 68%);
  border: 1.5px solid rgba(250, 204, 21, 0.62);
}
.f7-result-panel.outcome-lose {
  background: radial-gradient(circle at 50% 0%, rgba(244, 63, 94, 0.22), rgba(10, 18, 36, 0.94) 68%);
  border-color: rgba(251, 113, 133, 0.58);
}
.f7-result-panel.outcome-draw {
  background: radial-gradient(circle at 50% 0%, rgba(56, 189, 248, 0.22), rgba(10, 18, 36, 0.94) 68%);
  border-color: rgba(56, 189, 248, 0.58);
}
.f7-result-banner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.f7-result-title {
  font-size: 16px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: #fef08a;
  text-shadow: 0 2px 12px rgba(250, 204, 21, 0.45);
}
.f7-result-panel.outcome-lose .f7-result-title { color: #fda4af; }
.f7-result-panel.outcome-draw .f7-result-title { color: #7dd3fc; }
.f7-result-scoreboard {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  width: 100%;
}
.f7-res-player {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 110px;
}
.f7-res-player span {
  font-size: 11px;
  font-weight: 800;
  color: #e2e8f0;
  max-width: 130px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.f7-res-player b {
  font-size: 18px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.f7-res-player .c-mint { color: #6ee7b7; }
.f7-res-player .c-rose { color: #fda4af; }
.f7-res-dash {
  font-size: 18px;
  font-weight: 900;
  color: #64748b;
}
.f7-res-rounds {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.f7-res-round-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 11px;
}
.f7-rr-cell {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  color: #94a3b8;
}
.f7-rr-cell.win {
  color: #f8fafc;
}
.f7-rr-cell.me.win b { color: #6ee7b7; }
.f7-rr-cell.opp.win b { color: #fda4af; }
.f7-rr-fish {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.f7-rr-badge {
  font-size: 9.5px;
  font-weight: 900;
  color: #fde68a;
  background: rgba(255, 255, 255, 0.08);
  padding: 1px 6px;
  border-radius: 99px;
}
.f7-res-rewards {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
}
.f7-rchip {
  font-size: 11px;
  font-weight: 900;
  padding: 2.5px 9px;
  border-radius: 99px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 42, 0.72);
  color: #f8fafc;
}
.f7-rchip.gold { color: #fef08a; border-color: rgba(250, 204, 21, 0.55); background: rgba(245, 158, 11, 0.2); }
.f7-rchip.trophy { color: #fde68a; border-color: rgba(251, 191, 36, 0.55); background: rgba(217, 119, 6, 0.22); }
.f7-rchip.streak { color: #fed7aa; border-color: rgba(249, 115, 22, 0.55); background: rgba(234, 88, 12, 0.22); }
.f7-rchip.token { color: #e9d5ff; border-color: rgba(192, 132, 252, 0.55); background: rgba(147, 51, 234, 0.22); }
.f7-rchip.pts { color: #bae6fd; border-color: rgba(56, 189, 248, 0.5); background: rgba(14, 165, 233, 0.18); }
.f7-rchip.loss { color: #fecdd3; border-color: rgba(244, 63, 94, 0.45); background: rgba(225, 29, 72, 0.18); }
.f7-res-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.f7-rematch-btn {
  min-width: 140px;
  font-weight: 900 !important;
}

/* ---- 4. CATCH SHOWCASE CARD ---- */
.f7-catch-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.f7-overtake-pill {
  text-align: center;
  font-size: 11.5px;
  font-weight: 900;
  color: #fef08a;
  padding: 4px 10px;
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.24), rgba(234, 179, 8, 0.34), rgba(245, 158, 11, 0.24));
  border: 1px solid rgba(253, 224, 71, 0.55);
}
.f7-mythic-ribbon {
  text-align: center;
  font-size: 11.5px;
  font-weight: 900;
  color: #fef9c3;
  padding: 4px 10px;
  border-radius: 10px;
  background: linear-gradient(90deg, rgba(168, 85, 247, 0.32), rgba(244, 63, 94, 0.34), rgba(245, 158, 11, 0.32));
  border: 1px solid rgba(253, 224, 71, 0.65);
}
.f7-showcase-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 16px;
  border: 1.5px solid;
  background: radial-gradient(circle at 18% 50%, color-mix(in srgb, var(--f7-glow, #38bdf8) 28%, transparent), rgba(6, 13, 28, 0.88) 68%);
  overflow: hidden;
  animation: f7CardPop 0.34s cubic-bezier(0.22, 1.25, 0.36, 1);
}
@keyframes f7CardPop {
  0% { transform: scale(0.95); opacity: 0.4; }
  100% { transform: scale(1); opacity: 1; }
}
.f7-showcase-aura {
  position: absolute;
  inset: -40% auto -40% -15%;
  width: 55%;
  background: radial-gradient(circle, color-mix(in srgb, var(--f7-glow, #38bdf8) 26%, transparent), transparent 70%);
  pointer-events: none;
}
.f7-showcase-art {
  position: relative;
  width: 168px;
  height: 98px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
}
.f7-showcase-splash {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  opacity: 0.55;
  pointer-events: none;
}
.f7-showcase-body {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.f7-sc-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.f7-sc-name {
  font-size: 16px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.7);
}
.f7-sc-rar {
  font-size: 10px;
  font-weight: 900;
  padding: 1px 7px;
  border-radius: 99px;
  border: 1px solid;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.f7-sc-tier {
  font-size: 10.5px;
  font-weight: 800;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.14);
  padding: 1px 7px;
  border-radius: 99px;
}
.f7-sc-mut-row {
  display: flex;
  align-items: center;
}
.f7-sc-metrics {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 13px;
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}
.f7-dot {
  font-style: normal;
  opacity: 0.4;
}
.f7-sc-price {
  color: #fde047;
  font-weight: 900;
}
.f7-sc-price em {
  font-style: normal;
  font-size: 10px;
  color: #fb923c;
  margin-left: 3px;
}
.f7-sc-pts {
  color: #93c5fd;
  font-size: 11.5px;
  font-weight: 800;
}
.f7-sc-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.f7-chip {
  font-size: 10px;
  font-weight: 900;
  padding: 1.5px 7px;
  border-radius: 99px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  white-space: nowrap;
}
.f7-chip.new { color: #022c22; background: linear-gradient(135deg, #6ee7b7, #34d399); border-color: #a7f3d0; }
.f7-chip.record { color: #1c1002; background: linear-gradient(135deg, #fef08a, #f59e0b); border-color: #fef9c3; }
.f7-chip.perfect { color: #fef08a; background: rgba(234, 179, 8, 0.24); border-color: rgba(250, 204, 21, 0.65); }
.f7-chip.boss {
  color: #e0f2fe;
  background: rgba(14, 165, 233, 0.28);
  border-color: rgba(56, 189, 248, 0.72);
  cursor: pointer;
}
.f7-chip.boss.crit {
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #fb923c);
  border-color: #fef9c3;
}
.f7-chip.duel.win { color: #a7f3d0; background: rgba(16, 185, 129, 0.26); border-color: rgba(52, 211, 153, 0.65); }
.f7-chip.duel.lose { color: #fecdd3; background: rgba(244, 63, 94, 0.24); border-color: rgba(251, 113, 133, 0.6); }
.f7-chip.golden { color: #fef08a; background: rgba(245, 158, 11, 0.26); border-color: rgba(251, 191, 36, 0.68); }
.f7-chip.combo { color: #fed7aa; background: rgba(234, 88, 12, 0.28); border-color: rgba(251, 146, 60, 0.6); }
.f7-chip.crown { color: #fef08a; background: rgba(217, 119, 6, 0.28); border-color: #facc15; }
.f7-chip.mini { color: #fbcfe8; background: rgba(219, 39, 119, 0.28); border-color: #f472b6; }
.f7-chip.star { color: #fde68a; background: rgba(245, 158, 11, 0.2); border-color: rgba(250, 204, 21, 0.5); }
.f7-chip.star.up { color: #1c1002; background: #fde047; }
.f7-chip.relic { color: #f5d0fe; background: rgba(147, 51, 234, 0.36); border-color: rgba(216, 180, 254, 0.72); }
.f7-chip.frenzy { color: #fde047; background: rgba(234, 88, 12, 0.26); border-color: rgba(251, 191, 36, 0.55); }
.f7-chip.lock { color: #cbd5e1; border-color: rgba(148, 163, 184, 0.4); }
.f7-bonus-strip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}
.f7-bonus-item {
  font-size: 11px;
  font-weight: 800;
  color: #fef3c7;
  background: rgba(217, 119, 6, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.45);
  border-radius: 99px;
  padding: 2px 10px;
}
.f7-bonus-btn {
  font-size: 11px;
  font-weight: 800;
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.52);
  border-radius: 99px;
  padding: 2px 10px;
  cursor: pointer;
}
.f7-sc-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex-wrap: wrap;
}
.f7-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px;
  border-radius: 11px;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.18);
  transition: transform 0.12s ease, filter 0.14s ease, background 0.14s ease;
  white-space: nowrap;
}
.f7-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.f7-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.f7-btn.sell {
  background: linear-gradient(135deg, #d97706, #b45309);
  border-color: rgba(253, 224, 71, 0.72);
  color: #fffbeb;
}
.f7-btn.pin {
  background: rgba(30, 41, 59, 0.82);
  border-color: rgba(125, 211, 252, 0.42);
  color: #e0f2fe;
}
.f7-btn.pin.pinned {
  background: rgba(16, 185, 129, 0.26);
  border-color: rgba(52, 211, 153, 0.72);
  color: #a7f3d0;
}
.f7-btn.png,
.f7-btn.album {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(251, 191, 36, 0.52);
  color: #fef08a;
  padding: 0 10px;
}
.f7-btn.next {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: #fef9c3;
  color: #1c1002;
  padding: 0 16px;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.35);
}
.f7-sold-tag {
  font-size: 11.5px;
  font-weight: 800;
  color: #6ee7b7;
  padding: 0 8px;
}

/* ---- PHASE 8: CO-OP BOSS TICKER & LIVE PVP BADGES ---- */
.f7-boss-coop-ticker {
  font-size: 10.5px;
  font-weight: 800;
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.42);
  border-radius: 8px;
  padding: 2px 8px;
  text-align: center;
  animation: f7DmgPop 0.35s ease;
}
.f7-duel-bar.is-live {
  border-bottom-color: rgba(52, 211, 153, 0.52);
}
.f7-live-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.03em;
  color: #022c22;
  background: linear-gradient(135deg, #6ee7b7, #34d399);
  border: 1px solid #a7f3d0;
  padding: 1px 6px;
  border-radius: 99px;
  white-space: nowrap;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.65);
  animation: f7Pulse 1.15s ease-in-out infinite alternate;
}
.f7-duel-dot.pending {
  border-color: #fde047;
  color: #fef08a;
  background: rgba(234, 179, 8, 0.22);
  animation: f7Pulse 0.9s ease-in-out infinite alternate;
}
.f7-duel-wait-pill {
  font-size: 11px;
  font-weight: 800;
  color: #fef08a;
  background: rgba(234, 179, 8, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.45);
  border-radius: 9px;
  padding: 3.5px 10px;
  text-align: center;
}

@media (max-width: 640px) {
  .f7-duel-bar {
    padding: 6px 9px;
  }
  .f7-duel-main {
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    gap: 5px;
  }
  .f7-duel-vs-row {
    flex-wrap: wrap;
    justify-content: center;
    gap: 3px;
  }
  .f7-live-badge {
    font-size: 8.5px;
    padding: 1px 5px;
  }
  .f7-duel-av {
    width: 28px;
    height: 28px;
  }
  .f7-duel-name {
    max-width: 70px;
    font-size: 11px;
  }
  .f7-boss-claim-chip {
    min-height: 28px;
    padding: 4px 10px;
    font-size: 10.5px;
  }
  .f7-showcase-card {
    flex-direction: column;
    text-align: center;
    padding: 10px;
    gap: 8px;
  }
  .f7-showcase-art {
    width: min(150px, 100%);
    height: 82px;
  }
  .f7-sc-head,
  .f7-sc-metrics,
  .f7-sc-chips,
  .f7-sc-mut-row {
    justify-content: center;
  }
  .f7-sc-actions {
    gap: 6px;
  }
  .f7-btn {
    min-height: 38px;
    height: auto;
    padding: 6px 11px;
  }
  .f7-btn.primary,
  .f7-btn.next {
    flex: 1 1 100%;
    min-height: 44px;
    font-size: 13.5px;
  }
  .f7-res-player {
    min-width: 0;
  }
  .f7-result-scoreboard {
    gap: 10px;
  }
}
@media (max-width: 420px) {
  .f7-duel-main {
    gap: 4px;
  }
  .f7-duel-name {
    max-width: 56px;
    font-size: 10.2px;
  }
  .f7-duel-vs-row {
    gap: 2px;
  }
}
@media (max-height: 500px) {
  .f7-boss-banner {
    padding: 4px 10px;
    gap: 3px;
  }
  .f7-boss-name {
    font-size: 11.5px;
  }
  .f7-boss-track {
    height: 8px;
  }
  .f7-boss-dot {
    width: 13px;
    height: 13px;
    font-size: 8px;
  }
  .f7-boss-meta-foot {
    min-height: 14px;
    font-size: 10px;
  }
  .f7-duel-bar {
    padding: 4px 10px;
    gap: 3px;
  }
  .f7-duel-av {
    width: 28px;
    height: 28px;
  }
  .f7-duel-score {
    font-size: 12.5px;
  }
  .f7-duel-dot {
    width: 16px;
    height: 16px;
    font-size: 9px;
  }
  .f7-result-panel {
    padding: 8px 10px;
    gap: 6px;
  }
  .f7-showcase-card {
    padding: 7px 10px;
    gap: 8px;
  }
  .f7-showcase-art {
    width: 116px;
    height: 68px;
  }
  .f7-btn {
    min-height: 32px;
    height: 32px;
    padding: 0 10px;
    font-size: 11.5px;
  }
}
`;
