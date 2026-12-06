import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BaitVisual } from '../art/fishingVisuals';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';
import { ROD_BY_ID } from '../game/config/shops';
import { giveReward, rewardText } from '../game/logic/core';
import {
  clearGiftcodeFail,
  getGiftcodeLockStatus,
  normalizeCode,
  recordGiftcodeFail,
} from '../game/logic/giftcode';
import { addToHotbar } from '../game/logic/hotbar';
import type { GameState, Reward } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { ONLINE } from '../services/config';
import { refreshChest } from '../services/fishingApi';
import { db, pushAllDebounced, useOnline } from '../services/online';
import { safeUiError } from '../services/safeError';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';

// ============================================================================
// 👑 KHO BÁU HOÀNG GIA & GIFTCODE — PHÚC LỢI KHAI MỞ THẾ GIỚI
// ============================================================================

const VAULT_STORAGE_PREFIX = 'ho-thanh-binh:royal-vault:v1:';

interface VaultRewardChip {
  text: string;
  tone: 'gold' | 'gem' | 'gear' | 'bait' | 'pet';
}

interface VaultProgressInfo {
  unlocked: boolean;
  pct: number;
  label: string;
  lockHint: string;
}

interface VaultChestDef {
  id: string;
  redeemId: string;
  title: string;
  worldTag: string;
  rarity: 'R' | 'SR' | 'SSR' | 'UR';
  accent: string;
  accentSoft: string;
  conditionText: string;
  reward: Reward;
  chips: VaultRewardChip[];
  renderVisual: () => ReactNode;
  evaluate: (stats: VaultAnglerMetrics) => VaultProgressInfo;
}

interface VaultAnglerMetrics {
  level: number;
  fishCaught: number;
  speciesDiscovered: number;
}

const ROYAL_VAULT_CHESTS: VaultChestDef[] = [
  {
    id: 'starter',
    redeemId: 'gift_vault_milestone_30',
    title: '🎣 Mốc Tân Cần Thủ',
    worldTag: 'Vịnh Thanh Bình',
    rarity: 'R',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.22)',
    conditionText: 'Câu 30 cá',
    reward: { gold: 600, gems: 5, items: { bait_shrimp: 4 } },
    chips: [
      { text: '+600 🪙', tone: 'gold' },
      { text: '+5 💎', tone: 'gem' },
      { text: '+4 Tôm Bạc', tone: 'bait' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_shrimp" size={42} />
        </div>
      </div>
    ),
    evaluate: ({ fishCaught }) => {
      const cur = Math.min(fishCaught, 30);
      const rem = Math.max(0, 30 - fishCaught);
      return {
        unlocked: fishCaught >= 30,
        pct: Math.min(100, (cur / 30) * 100),
        label: `${cur}/30 cá`,
        lockHint: `Thiếu ${rem} cá`,
      };
    },
  },
  {
    id: 'coral',
    redeemId: 'gift_vault_milestone_120',
    title: '🏝️ Mốc Khám Phá San Hô',
    worldTag: 'Quần Đảo San Hô',
    rarity: 'SR',
    accent: '#14b8a6',
    accentSoft: 'rgba(20, 184, 166, 0.24)',
    conditionText: '120 cá · 15 loài',
    reward: { gold: 1500, gems: 10, rodMaterials: { mat_wax: 2, fuel_resin: 2 } },
    chips: [
      { text: '+1.500 🪙', tone: 'gold' },
      { text: '+10 💎', tone: 'gem' },
      { text: '🕯️ Sáp ×2', tone: 'gear' },
      { text: '🪵 Nhựa ×2', tone: 'bait' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_glow" size={42} />
        </div>
      </div>
    ),
    evaluate: ({ fishCaught, speciesDiscovered }) => {
      const pFish = Math.min(1, fishCaught / 120);
      const pSpec = Math.min(1, speciesDiscovered / 15);
      const unlocked = fishCaught >= 120 && speciesDiscovered >= 15;
      return {
        unlocked,
        pct: Math.min(100, ((pFish + pSpec) / 2) * 100),
        label: `${Math.min(fishCaught, 120)}/120 cá · ${Math.min(speciesDiscovered, 15)}/15 loài`,
        lockHint: fishCaught < 120 ? `Thiếu ${120 - fishCaught} cá` : `Thiếu ${15 - speciesDiscovered} loài`,
      };
    },
  },
  {
    id: 'lantern',
    redeemId: 'gift_vault_milestone_350',
    title: '🏮 Mốc Chinh Phục Cổ Trấn',
    worldTag: 'Cổ Trấn Hoa Đăng',
    rarity: 'SSR',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.24)',
    conditionText: '350 cá · 35 loài',
    reward: { gold: 3500, gems: 20, rodMaterials: { mat_repair_kit: 1, mat_carbon_fiber: 3 } },
    chips: [
      { text: '+3.500 🪙', tone: 'gold' },
      { text: '+20 💎', tone: 'gem' },
      { text: '🧰 Bộ Sửa ×1', tone: 'gear' },
      { text: '🧵 Carbon ×3', tone: 'gear' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_gold" size={42} />
        </div>
      </div>
    ),
    evaluate: ({ fishCaught, speciesDiscovered }) => {
      const pFish = Math.min(1, fishCaught / 350);
      const pSpec = Math.min(1, speciesDiscovered / 35);
      const unlocked = fishCaught >= 350 && speciesDiscovered >= 35;
      return {
        unlocked,
        pct: Math.min(100, ((pFish + pSpec) / 2) * 100),
        label: `${Math.min(fishCaught, 350)}/350 cá · ${Math.min(speciesDiscovered, 35)}/35 loài`,
        lockHint: fishCaught < 350 ? `Thiếu ${350 - fishCaught} cá` : `Thiếu ${35 - speciesDiscovered} loài`,
      };
    },
  },
  {
    id: 'aurora',
    redeemId: 'gift_vault_milestone_800',
    title: '🌌 Mốc Đại Hải Vương',
    worldTag: 'Vịnh Cực Quang',
    rarity: 'UR',
    accent: '#a855f7',
    accentSoft: 'rgba(168, 85, 247, 0.26)',
    conditionText: '800 cá · 65 loài',
    reward: {
      gold: 8000,
      gems: 35,
      enchantRelics: 1,
      rodMaterials: { mat_titanium_ring: 2 },
    },
    chips: [
      { text: '+8.000 🪙', tone: 'gold' },
      { text: '+35 💎', tone: 'gem' },
      { text: '🔮 Cổ Vật ×1', tone: 'pet' },
      { text: '💍 Khoen Titan ×2', tone: 'gear' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_abyss" size={44} />
        </div>
      </div>
    ),
    evaluate: ({ fishCaught, speciesDiscovered }) => {
      const pFish = Math.min(1, fishCaught / 800);
      const pSpec = Math.min(1, speciesDiscovered / 65);
      const unlocked = fishCaught >= 800 && speciesDiscovered >= 65;
      return {
        unlocked,
        pct: Math.min(100, ((pFish + pSpec) / 2) * 100),
        label: `${Math.min(fishCaught, 800)}/800 cá · ${Math.min(speciesDiscovered, 65)}/65 loài`,
        lockHint: fishCaught < 800 ? `Thiếu ${800 - fishCaught} cá` : `Thiếu ${65 - speciesDiscovered} loài`,
      };
    },
  },
];

function vaultPlayerKey(g: GameState): string {
  return (g.profile?.name || 'angler').trim().toLowerCase() || 'angler';
}

function loadVaultClaims(playerKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${VAULT_STORAGE_PREFIX}${playerKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveVaultClaims(playerKey: string, ids: string[]) {
  try {
    localStorage.setItem(`${VAULT_STORAGE_PREFIX}${playerKey}`, JSON.stringify([...new Set(ids)]));
  } catch {
    // Bỏ qua nếu môi trường chặn localStorage
  }
}

/** Kiểm tra có bất kỳ Rương Phúc Lợi nào đang sẵn sàng nhận thưởng chưa — dùng chung với chấm vàng nút [G] ở HUD */
export function hasUnclaimedStarterVault(g: GameState): boolean {
  const claimed = new Set<string>(g.redeemed ?? []);
  for (const id of loadVaultClaims(vaultPlayerKey(g))) claimed.add(id);
  const metrics = computeAnglerMetrics(g);
  return ROYAL_VAULT_CHESTS.some(
    (chest) => !claimed.has(chest.redeemId) && chest.evaluate(metrics).unlocked,
  );
}

function computeAnglerMetrics(g: GameState): VaultAnglerMetrics {
  const discovered = new Set<string>(Object.keys(g.fishing?.best ?? {}));
  for (const fish of g.fishing?.fishBag ?? []) discovered.add(fish.id);
  const speciesDiscovered = ALL_FISH_SPECIES.filter((sp) => discovered.has(sp.id)).length;
  const fishCaught = Math.max(g.stats?.fish ?? 0, g.fishing?.fishBag?.length ?? 0);
  return {
    level: g.player?.level ?? 1,
    fishCaught,
    speciesDiscovered,
  };
}

export function GiftcodeView() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);
  const saveNow = useGame((s) => s.saveNow);

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [lockSec, setLockSec] = useState(() => getGiftcodeLockStatus().remainingSec);
  const [justClaimedId, setJustClaimedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const pKey = vaultPlayerKey(g);
  const [localClaims, setLocalClaims] = useState<string[]>(() => loadVaultClaims(pKey));

  useEffect(() => {
    setLocalClaims(loadVaultClaims(pKey));
  }, [pKey]);

  useEffect(() => () => bus.emit('typing', false), []);

  // Đếm ngược thời gian khóa chống dò mã
  useEffect(() => {
    if (lockSec <= 0) return;
    const timer = window.setInterval(() => {
      const { remainingSec } = getGiftcodeLockStatus();
      setLockSec(remainingSec);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSec]);

  const metrics = useMemo(() => computeAnglerMetrics(g), [g]);

  const claimedSet = useMemo(() => {
    const set = new Set<string>(localClaims);
    for (const id of g.redeemed ?? []) set.add(id);
    return set;
  }, [localClaims, g.redeemed]);

  const vaultStates = useMemo(
    () =>
      ROYAL_VAULT_CHESTS.map((chest) => {
        const progress = chest.evaluate(metrics);
        const claimed = claimedSet.has(chest.redeemId);
        const ready = progress.unlocked && !claimed;
        return { chest, progress, claimed, ready };
      }),
    [metrics, claimedSet],
  );

  const claimedVaultCount = vaultStates.filter((v) => v.claimed).length;
  const readyVaultCount = vaultStates.filter((v) => v.ready).length;

  const claimVaultChest = (chest: VaultChestDef) => {
    const progress = chest.evaluate(metrics);
    if (!progress.unlocked || claimedSet.has(chest.redeemId)) return;

    const ok = act((state) => {
      if (state.redeemed.includes(chest.redeemId)) return;
      state.redeemed.push(chest.redeemId);
      giveReward(state, chest.reward);
      return `👑 Đã mở ${chest.title}: ${rewardText(chest.reward)}!`;
    });
    if (!ok) return;

    const nextClaims = [...new Set([...localClaims, chest.redeemId])];
    setLocalClaims(nextClaims);
    saveVaultClaims(pKey, nextClaims);
    saveNow();
    pushAllDebounced();
    void syncActiveCharacterToDb(useGame.getState().game);
    sfx.levelUp();
    setJustClaimedId(chest.id);
    window.setTimeout(() => {
      setJustClaimedId((cur) => (cur === chest.id ? null : cur));
    }, 900);
  };

  const handlePaste = async () => {
    if (isLocked || loading) return;
    sfx.click();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        const raw = (await navigator.clipboard.readText()).trim();
        if (raw) {
          setCode(raw.slice(0, 50));
          inputRef.current?.focus();
          toast('📋 Đã dán mã quà tặng từ bộ nhớ tạm!', 'ok');
          return;
        }
        toast('Bộ nhớ tạm hiện đang trống.', 'err');
        return;
      }
    } catch {
      // Trình duyệt chặn quyền đọc clipboard -> fallback hướng dẫn Ctrl+V
    }
    inputRef.current?.focus();
    toast('Nhấn Ctrl+V để dán mã nhé!', 'err');
  };

  const redeem = async () => {
    if (!code.trim() || loading) return;

    // Kiểm tra khóa chống spam / brute-force
    const lock = getGiftcodeLockStatus();
    if (lock.locked) {
      toast(`🔒 Tạm khóa nhập mã, vui lòng đợi ${lock.remainingSec}s!`, 'err');
      setLockSec(lock.remainingSec);
      return;
    }

    setLoading(true);
    try {
      const isOnline = ONLINE && !!db;
      const isLoggedIn = isOnline && useOnline.getState().status === 'in';
      const clean = normalizeCode(code);

      // Gọi RPC bảo mật trực tiếp trên Database máy chủ (Online mode: 100% server validation)
      if (isLoggedIn && db) {
        const { data, error } = await db.rpc('redeem_giftcode', { p_code: clean });
        if (!error && data && data.ok) {
          clearGiftcodeFail();
          setLockSec(0);
          const rewardItems =
            data.reward_items && typeof data.reward_items === 'object'
              ? (data.reward_items as Record<string, unknown>)
              : null;
          const rawRodId =
            typeof data.rod_id === 'string' && data.rod_id
              ? data.rod_id
              : typeof rewardItems?.rod === 'string'
                ? rewardItems.rod
                : '';
          const rodId = rawRodId && ROD_BY_ID[rawRodId] ? rawRodId : null;
          const rewardGold = Number(data.gold || 0);
          const rewardGems = Number(data.gems || 0);

          act((state) => {
            if (typeof data.code_id === 'string' && data.code_id && !state.redeemed.includes(data.code_id)) {
              state.redeemed.push(data.code_id);
            }
            if (rewardGold > 0) state.gold = (state.gold || 0) + rewardGold;
            if (rewardGems > 0) state.gems = (state.gems || 0) + rewardGems;
            if (rodId) {
              if (state.itemExpiry) delete state.itemExpiry[rodId];
              if (!state.fishingGear.rods.includes(rodId)) state.fishingGear.rods.push(rodId);
              addToHotbar(state, rodId, true);
            }
          });

          if (typeof data.code_id === 'string' && data.code_id) {
            const nextClaims = [...new Set([...localClaims, data.code_id])];
            setLocalClaims(nextClaims);
            saveVaultClaims(pKey, nextClaims);
          }

          if (rewardGold > 0 || rewardGems > 0) {
            await refreshChest({ quiet: true, skipSync: true });
          }
          if (rodId) {
            await refreshChest({ quiet: true, skipSync: true });
            act((state) => {
              if (state.itemExpiry) delete state.itemExpiry[rodId];
              if (!state.fishingGear.rods.includes(rodId)) state.fishingGear.rods.push(rodId);
              addToHotbar(state, rodId, true);
            });
          }

          saveNow();
          pushAllDebounced(700);
          void syncActiveCharacterToDb(useGame.getState().game);
          sfx.levelUp();
          setCode('');
          const rodDef = rodId ? ROD_BY_ID[rodId] : undefined;
          toast(
            data.message ||
              (rodDef
                ? `🎁 Nhận quà thành công: ${rodDef.emoji} ${rodDef.name} [${rodDef.rarity}] Vĩnh Viễn!`
                : '🎁 Nhận quà thành công!'),
            'ok',
          );
          return;
        }

        const errMsg =
          error?.message ||
          (data && typeof data === 'object' && !data.ok
            ? String((data as { error?: string; message?: string }).error || (data as { message?: string }).message || '')
            : '');
        const serverLockSec =
          data && typeof data === 'object' && typeof (data as { locked_sec?: number }).locked_sec === 'number'
            ? (data as { locked_sec: number }).locked_sec
            : 0;

        if (errMsg) {
          if (/1 lần duy nhất/i.test(errMsg)) {
            toast('❌ Mỗi tài khoản chỉ được sử dụng mã code này 1 lần duy nhất!', 'err');
            return;
          }
          if (/quá nhanh/i.test(errMsg)) {
            toast('⏳ ' + errMsg, 'err');
            return;
          }
          if (/khóa|nhập sai/i.test(errMsg)) {
            recordGiftcodeFail();
            const lk = getGiftcodeLockStatus();
            setLockSec(Math.max(lk.remainingSec, serverLockSec));
            toast('🔒 ' + errMsg, 'err');
            return;
          }
          if (/không tồn tại|không chính xác|hết hạn|hết lượt/i.test(errMsg)) {
            recordGiftcodeFail();
            const lk = getGiftcodeLockStatus();
            setLockSec(Math.max(lk.remainingSec, serverLockSec));
            toast('❌ ' + errMsg, 'err');
            return;
          }
          toast('❌ ' + safeUiError(errMsg, 'Mã quà tặng không hợp lệ hoặc đã được sử dụng!'), 'err');
          return;
        }

        recordGiftcodeFail();
        const lk = getGiftcodeLockStatus();
        setLockSec(lk.remainingSec);
        toast('❌ ' + safeUiError(data?.message, 'Mã quà tặng không hợp lệ!'), 'err');
        return;
      } else if (isOnline && !isLoggedIn) {
        toast('⚠️ Vui lòng đăng nhập tài khoản để đổi mã quà tặng!', 'err');
        return;
      }

      // Chế độ Offline không phát mã tự do — chỉ chấp nhận Giftcode xác thực từ máy chủ sự kiện chính thức
      if (!isOnline) {
        toast('⚠️ Mã Giftcode chỉ đổi được khi kết nối máy chủ sự kiện chính thức!', 'err');
        return;
      }

      toast('❌ Tạm thời chưa đổi được mã quà tặng, vui lòng thử lại sau!', 'err');
    } finally {
      setLoading(false);
    }
  };

  const isLocked = lockSec > 0;

  return (
    <div className="gv-root">
      <style>{GIFTCODE_VAULT_CSS}</style>

      {/* =================================================================== */}
      {/* 1. COMPACT ROYAL VAULT HERO + INLINE GIFTCODE REDEMPTION STRIP      */}
      {/* =================================================================== */}
      <section className="gv-hero">
        <div className="gv-hero-top">
          <h2 className="gv-hero-title">
            <span className="gv-hero-crown" aria-hidden="true">👑</span>
            <span className="gv-hero-title-text">Quà &amp; Giftcode</span>
          </h2>

          <div className="gv-hero-pills">
            <span className="gv-wallet-pill gold" title="Vàng hiện có">
              <span aria-hidden="true">🪙</span>
              <b>{fmt(g.gold)}</b>
            </span>

            <span className="gv-wallet-pill gem" title="Kim Cương hiện có">
              <span aria-hidden="true">💎</span>
              <b>{fmt(g.gems)}</b>
            </span>

            <span className={`gv-wallet-pill vault ${readyVaultCount > 0 ? 'is-ready' : ''}`}>
              <span aria-hidden="true">{readyVaultCount > 0 ? '✨' : '🎁'}</span>
              <b>
                {readyVaultCount > 0
                  ? `${readyVaultCount} sẵn sàng`
                  : `${claimedVaultCount}/${ROYAL_VAULT_CHESTS.length}`}
              </b>
            </span>
          </div>
        </div>

        {isLocked && (
          <div className="gv-lock-alert" role="alert">
            <span>🔒</span>
            <span>Tạm khóa nhập mã <strong>{lockSec}s</strong></span>
          </div>
        )}

        {/* Crisp Giftcode Input Strip */}
        <div className="gv-hero-redeem">
          <div className={`gv-input-pill ${isLocked ? 'is-locked' : ''}`}>
            <span className="gv-input-ico" aria-hidden="true">🔑</span>
            <input
              ref={inputRef}
              type="text"
              className="gv-code-input"
              value={code}
              disabled={isLocked || loading}
              onChange={(e) => setCode(e.target.value)}
              onFocus={() => bus.emit('typing', true)}
              onBlur={() => bus.emit('typing', false)}
              onKeyDown={(e) => {
                if (e.key !== 'Escape') e.stopPropagation();
                if (e.key === 'Enter' && !isLocked && !loading) void redeem();
              }}
              placeholder={isLocked ? `Tạm khóa (${lockSec}s)...` : 'Nhập mã Giftcode...'}
              maxLength={50}
              autoComplete="off"
              spellCheck={false}
            />
            {code && !isLocked && !loading && (
              <button
                type="button"
                className="gv-clear-btn"
                onClick={() => {
                  setCode('');
                  inputRef.current?.focus();
                }}
                aria-label="Xóa mã đang nhập"
                title="Xóa"
              >
                ✕
              </button>
            )}
            <button
              type="button"
              className="gv-paste-btn"
              disabled={isLocked || loading}
              onClick={() => void handlePaste()}
              title="Dán từ bộ nhớ tạm"
            >
              📋
            </button>
            <button
              type="button"
              className="gv-redeem-btn"
              disabled={isLocked || loading || !code.trim()}
              onClick={() => void redeem()}
            >
              {loading ? '⏳' : isLocked ? `🔒 ${lockSec}s` : 'Quy Đổi'}
            </button>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* 2. MỐC CHINH PHỤC CẦN THỦ (4 MỐC THÀNH TÍCH THỰC CHIẾN)             */}
      {/* =================================================================== */}
      <section className="gv-vault-section">
        <div className="gv-section-head">
          <h3>🏆 Mốc Chinh Phục Cần Thủ</h3>
          <div className="gv-angler-stats">
            <span>🐟 {fmt(metrics.fishCaught)}</span>
            <span>📖 {metrics.speciesDiscovered}/{ALL_FISH_SPECIES.length}</span>
          </div>
        </div>

        <div className="gv-vault-grid">
          {vaultStates.map(({ chest, progress, claimed, ready }) => {
            const stateClass = claimed ? 'is-claimed' : ready ? 'is-ready' : 'is-locked';
            const flashClass = justClaimedId === chest.id ? 'is-celebrating' : '';
            return (
              <article
                key={chest.id}
                className={`gv-chest-card ${stateClass} ${flashClass}`}
                style={
                  {
                    '--gv-accent': chest.accent,
                    '--gv-accent-soft': chest.accentSoft,
                  } as CSSProperties
                }
                title={`${chest.title} · ${chest.worldTag} (${chest.conditionText})`}
              >
                {/* Header: Rarity + Short Condition Tag */}
                <div className="gv-chest-top">
                  <span className={`gv-rarity-badge r-${chest.rarity}`}>{chest.rarity}</span>
                  <span className="gv-world-tag">{chest.conditionText}</span>
                </div>

                {/* Main Body: Real Art Pedestal + Crisp Title */}
                <div className="gv-chest-main">
                  <div className="gv-showcase">
                    <div className="gv-showcase-glow" aria-hidden="true" />
                    <div className="gv-showcase-rim" aria-hidden="true" />
                    {chest.renderVisual()}
                  </div>

                  <div className="gv-chest-info">
                    <h4 title={chest.title}>{chest.title}</h4>
                  </div>
                </div>

                {/* Rewards Strip */}
                <div className="gv-reward-chips">
                  {chest.chips.map((chip) => (
                    <span key={chip.text} className={`gv-rchip tone-${chip.tone}`}>
                      {chip.text}
                    </span>
                  ))}
                </div>

                {/* Integrated Footer: Progress Bar + Compact CTA */}
                <div className="gv-chest-bottom">
                  <div className="gv-prog-wrap">
                    <div className="gv-prog-meta">
                      <b>{progress.label}</b>
                    </div>
                    <div className="gv-prog-track">
                      <div className="gv-prog-fill" style={{ width: `${Math.round(progress.pct)}%` }} />
                    </div>
                  </div>

                  <div className="gv-chest-action">
                    {claimed ? (
                      <div className="gv-claimed-stamp">
                        <span aria-hidden="true">✓</span>
                        <span>Đã nhận</span>
                      </div>
                    ) : ready ? (
                      <button type="button" className="gv-open-btn" onClick={() => claimVaultChest(chest)}>
                        <span className="gv-open-btn-sheen" aria-hidden="true" />
                        <span>Nhận</span>
                      </button>
                    ) : (
                      <div className="gv-locked-pill" title={progress.lockHint}>
                        <span aria-hidden="true">🔒</span>
                        <span>{progress.lockHint}</span>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

const GIFTCODE_VAULT_CSS = `
.gv-root {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

/* ============================================================================
   1. UNIFIED ROYAL VAULT HERO + EMBEDDED GIFTCODE BAR (~168px)
   ============================================================================ */
.gv-hero {
  position: relative;
  min-height: 108px;
  border-radius: 16px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 16px;
  background-image: url('./assets/events/banner_vault.jpg');
  background-size: cover;
  background-position: center 42%;
  border: 1px solid rgba(250, 204, 21, 0.44);
  box-shadow:
    0 16px 38px rgba(2, 6, 23, 0.56),
    0 0 26px rgba(250, 204, 21, 0.14),
    inset 0 1px 0 rgba(254, 240, 138, 0.36);
}

.gv-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      96deg,
      rgba(5, 10, 26, 0.92) 0%,
      rgba(8, 16, 38, 0.78) 44%,
      rgba(10, 20, 44, 0.42) 74%,
      rgba(6, 13, 30, 0.34) 100%
    ),
    linear-gradient(180deg, rgba(2, 6, 23, 0.16) 0%, rgba(2, 6, 23, 0.62) 100%);
  pointer-events: none;
}

.gv-hero::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 84% 34%, rgba(251, 191, 36, 0.22), transparent 50%);
  pointer-events: none;
}

.gv-hero-top,
.gv-hero-redeem,
.gv-lock-alert {
  position: relative;
  z-index: 1;
}

.gv-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.gv-hero-heading {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.gv-hero-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.gv-hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.46);
  color: #fde68a;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  backdrop-filter: blur(10px);
}

.gv-hero-spark {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fde047;
  box-shadow: 0 0 10px #fbbf24, 0 0 14px rgba(56, 189, 248, 0.72);
  animation: gvPulseGlow 1.8s ease-in-out infinite;
}

.gv-mode-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  white-space: nowrap;
  backdrop-filter: blur(10px);
}

.gv-mode-pill.online {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
}

.gv-mode-pill.offline {
  background: rgba(14, 165, 233, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.46);
  color: #bae6fd;
}

.gv-hero-title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-display);
  font-size: clamp(19px, 2.2vw, 24px);
  font-weight: 900;
  letter-spacing: 0.015em;
  line-height: 1.15;
}

.gv-hero-crown {
  font-size: 22px;
  line-height: 1;
  filter: drop-shadow(0 2px 10px rgba(250, 204, 21, 0.55));
}

.gv-hero-title-text {
  background: linear-gradient(180deg, #fffbeb 0%, #fde047 52%, #f59e0b 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 14px rgba(251, 191, 36, 0.36));
}

.gv-hero-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding-top: 2px;
}

.gv-wallet-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(8, 15, 32, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(14px);
  box-shadow: 0 6px 16px rgba(2, 6, 23, 0.40), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.gv-wallet-pill b {
  font-weight: 800;
}

.gv-wallet-pill small {
  font-size: 10.5px;
  color: #94a3b8;
  font-weight: 600;
}

.gv-wallet-pill.gold {
  border-color: rgba(250, 204, 21, 0.46);
  color: #fde68a;
}

.gv-wallet-pill.gem {
  border-color: rgba(56, 189, 248, 0.46);
  color: #7dd3fc;
}

.gv-wallet-pill.vault {
  border-color: rgba(148, 163, 184, 0.36);
  color: #e2e8f0;
}

.gv-wallet-pill.vault.is-ready {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.30), rgba(249, 115, 22, 0.24));
  border-color: rgba(253, 224, 71, 0.70);
  color: #fef3c7;
  box-shadow: 0 0 18px rgba(251, 191, 36, 0.28);
}

.gv-lock-alert {
  padding: 6px 11px;
  border-radius: 10px;
  background: rgba(244, 63, 94, 0.20);
  border: 1px solid rgba(251, 113, 133, 0.54);
  color: #fecdd3;
  font-size: 11.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 7px;
  backdrop-filter: blur(10px);
}

/* Embedded Frosted-Glass Metallic Pill Bar */
.gv-hero-redeem {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.gv-input-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 6px 5px 13px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(8, 15, 34, 0.80), rgba(4, 9, 22, 0.86));
  border: 1px solid rgba(250, 204, 21, 0.42);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow:
    0 10px 26px rgba(2, 6, 23, 0.48),
    inset 0 1px 0 rgba(254, 240, 138, 0.24),
    inset 0 2px 10px rgba(0, 0, 0, 0.40);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.gv-input-pill:focus-within {
  border-color: #facc15;
  box-shadow:
    0 10px 26px rgba(2, 6, 23, 0.52),
    0 0 0 3px rgba(250, 204, 21, 0.22),
    inset 0 1px 0 rgba(254, 240, 138, 0.34);
}

.gv-input-pill.is-locked {
  opacity: 0.68;
}

.gv-input-ico {
  font-size: 15px;
  flex-shrink: 0;
  filter: drop-shadow(0 0 8px rgba(250, 204, 21, 0.40));
}

.gv-code-input,
.gv-code-input:focus {
  flex: 1;
  min-width: 0;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  padding: 7px 4px !important;
  color: #f8fafc !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 14px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  outline: none !important;
}

.gv-code-input::placeholder {
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  color: #94a3b8;
  font-weight: 500;
  text-transform: none;
  letter-spacing: normal;
}

.gv-paste-btn {
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid rgba(125, 211, 252, 0.36);
  background: rgba(14, 165, 233, 0.16);
  color: #bae6fd;
  font-size: 11.8px;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.gv-paste-btn:hover:not(:disabled) {
  background: rgba(14, 165, 233, 0.30);
  border-color: rgba(125, 211, 252, 0.72);
  color: #ffffff;
}

.gv-paste-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.gv-clear-btn {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.18);
  color: #cbd5e1;
  font-size: 11px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease;
}

.gv-clear-btn:hover {
  background: rgba(244, 63, 94, 0.30);
  color: #ffffff;
}

.gv-redeem-btn {
  position: relative;
  padding: 0 20px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid rgba(254, 240, 138, 0.78);
  background: linear-gradient(135deg, #fef08a 0%, #facc15 36%, #f59e0b 72%, #ea580c 100%);
  color: #1c1004;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.015em;
  white-space: nowrap;
  flex-shrink: 0;
  box-shadow:
    0 6px 18px rgba(245, 158, 11, 0.34),
    inset 0 1px 0 rgba(255, 255, 255, 0.66);
  transition: transform 0.14s ease, filter 0.14s ease, box-shadow 0.14s ease;
}

.gv-redeem-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
  box-shadow:
    0 10px 24px rgba(245, 158, 11, 0.48),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
}

.gv-redeem-btn:active:not(:disabled) {
  transform: translateY(1px);
}

.gv-redeem-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
  box-shadow: none;
}

.gv-security-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  padding: 0 3px;
  font-size: 10.6px;
  font-weight: 600;
  color: rgba(226, 232, 240, 0.80);
  text-shadow: 0 1px 4px rgba(2, 6, 23, 0.90);
}

/* ============================================================================
   2. ULTRA-COMPACT HORIZONTAL OFFLINE WELCOME CODES RIBBON
   ============================================================================ */
.gv-offline-ribbon {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 11px;
  border-radius: 13px;
  background: linear-gradient(90deg, rgba(250, 204, 21, 0.09) 0%, rgba(14, 26, 52, 0.84) 30%, rgba(12, 22, 46, 0.86) 100%);
  border: 1px solid rgba(250, 204, 21, 0.26);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.16);
}

.gv-offline-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 800;
  color: #fde68a;
  white-space: nowrap;
  flex-shrink: 0;
  letter-spacing: 0.02em;
}

.gv-local-chips {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.gv-code-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 9px;
  border-radius: 9px;
  background: rgba(7, 13, 28, 0.76);
  border: 1px solid rgba(250, 204, 21, 0.28);
  color: #fef3c7;
  text-align: left;
  min-width: 0;
  transition: transform 0.13s ease, border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
}

.gv-code-chip:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: rgba(253, 224, 71, 0.74);
  background: rgba(250, 204, 21, 0.15);
  box-shadow: 0 4px 12px rgba(250, 204, 21, 0.16);
}

.gv-code-chip.is-used {
  opacity: 0.62;
  border-color: rgba(16, 185, 129, 0.38);
  background: rgba(16, 185, 129, 0.10);
  cursor: default;
}

.gv-code-chip-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.2px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #fde047;
  flex-shrink: 0;
}

.gv-code-chip.is-used .gv-code-chip-id {
  color: #6ee7b7;
  text-decoration: line-through;
}

.gv-code-chip small {
  font-size: 9.8px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ============================================================================
   3. ZERO-SCROLL 2×2 ROYAL TREASURE CHEST GALLERY
   ============================================================================ */
.gv-vault-section {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  border-radius: 18px;
  overflow: hidden;
  background-color: rgba(8, 14, 30, 0.78);
  border: 1px solid rgba(250, 204, 21, 0.18);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.12);
}

.gv-vault-section::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image: url('./assets/events/stage_fortune_palace.jpg');
  background-size: cover;
  background-position: center 55%;
  opacity: 0.13;
  filter: saturate(1.15);
  pointer-events: none;
}

.gv-vault-section::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 80% 55% at 50% 0%, rgba(250, 204, 21, 0.08), transparent 65%),
    linear-gradient(180deg, rgba(7, 12, 26, 0.62) 0%, rgba(5, 10, 22, 0.86) 100%);
  pointer-events: none;
}

.gv-section-head,
.gv-vault-grid {
  position: relative;
  z-index: 1;
}

.gv-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.gv-section-title-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 8px;
  min-width: 0;
}

.gv-section-head h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 900;
  color: #fef9c3;
  letter-spacing: 0.01em;
}

.gv-section-dot {
  color: rgba(250, 204, 21, 0.55);
  font-size: 12px;
}

.gv-section-head p {
  margin: 0;
  font-size: 11.5px;
  color: #94a3b8;
}

.gv-angler-stats {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(6, 12, 28, 0.78);
  border: 1px solid rgba(125, 211, 252, 0.22);
  font-size: 11px;
  font-weight: 700;
  color: #bae6fd;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.gv-vault-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.gv-chest-card {
  position: relative;
  border-radius: 16px;
  padding: 13px 15px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background:
    radial-gradient(circle at 88% 12%, var(--gv-accent-soft, rgba(56, 189, 248, 0.16)), transparent 54%),
    linear-gradient(155deg, rgba(20, 31, 56, 0.86) 0%, rgba(10, 17, 34, 0.92) 100%);
  border: 1px solid color-mix(in srgb, var(--gv-accent, #38bdf8) 38%, rgba(250, 204, 21, 0.18));
  box-shadow:
    0 10px 24px rgba(2, 6, 23, 0.42),
    inset 0 1px 0 rgba(254, 240, 138, 0.16);
  transition: transform 0.16s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

/* Subtle Royal Corner Gold Filigree */
.gv-chest-card::before,
.gv-chest-card::after {
  content: '';
  position: absolute;
  width: 14px;
  height: 14px;
  pointer-events: none;
  opacity: 0.56;
  transition: opacity 0.18s ease;
}

.gv-chest-card::before {
  top: 5px;
  left: 5px;
  border-top: 1.5px solid rgba(250, 204, 21, 0.72);
  border-left: 1.5px solid rgba(250, 204, 21, 0.72);
  border-top-left-radius: 9px;
}

.gv-chest-card::after {
  bottom: 5px;
  right: 5px;
  border-bottom: 1.5px solid rgba(250, 204, 21, 0.56);
  border-right: 1.5px solid rgba(250, 204, 21, 0.56);
  border-bottom-right-radius: 9px;
}

.gv-chest-card:hover {
  transform: translateY(-2px);
}

.gv-chest-card:hover::before,
.gv-chest-card:hover::after,
.gv-chest-card.is-ready::before,
.gv-chest-card.is-ready::after {
  opacity: 1;
}

.gv-chest-card.is-ready {
  border-color: rgba(250, 204, 21, 0.76);
  box-shadow:
    0 12px 30px rgba(250, 204, 21, 0.16),
    0 0 0 1px rgba(253, 224, 71, 0.20),
    inset 0 1px 0 rgba(254, 240, 138, 0.34);
}

.gv-chest-card.is-claimed {
  background:
    radial-gradient(circle at 88% 12%, rgba(16, 185, 129, 0.18), transparent 54%),
    linear-gradient(155deg, rgba(14, 34, 42, 0.76) 0%, rgba(10, 20, 32, 0.88) 100%);
  border-color: rgba(52, 211, 153, 0.44);
}

.gv-chest-card.is-claimed::before,
.gv-chest-card.is-claimed::after {
  border-color: rgba(52, 211, 153, 0.62);
}

.gv-chest-card.is-celebrating {
  animation: gvChestPop 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.gv-chest-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

/* Metallic Rarity Badges (R / SR / SSR / UR) */
.gv-rarity-badge {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
  padding: 2px 8px;
  border-radius: 6px;
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.36);
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.45);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}

.gv-rarity-badge.r-R {
  background: linear-gradient(135deg, #0369a1 0%, #38bdf8 55%, #7dd3fc 100%);
}

.gv-rarity-badge.r-SR {
  background: linear-gradient(135deg, #0f766e 0%, #14b8a6 55%, #5eead4 100%);
}

.gv-rarity-badge.r-SSR {
  background: linear-gradient(135deg, #b45309 0%, #f59e0b 48%, #fef08a 100%);
  color: #1c1004;
  text-shadow: none;
  border-color: rgba(254, 240, 138, 0.85);
}

.gv-rarity-badge.r-UR {
  background: linear-gradient(135deg, #6d28d9 0%, #a855f7 48%, #f472b6 100%);
  border-color: rgba(249, 168, 212, 0.72);
}

.gv-world-tag {
  font-size: 10.6px;
  font-weight: 700;
  color: #cbd5e1;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.11);
  border-radius: 999px;
  padding: 2px 8px;
}

.gv-mini-stamp,
.gv-mini-ready {
  margin-left: auto;
  font-size: 10px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
}

.gv-mini-stamp {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
}

.gv-mini-ready {
  background: rgba(250, 204, 21, 0.22);
  border: 1px solid rgba(253, 224, 71, 0.62);
  color: #fde68a;
  animation: gvPulseGlow 1.6s ease-in-out infinite;
}

.gv-chest-main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.gv-showcase {
  position: relative;
  width: 116px;
  height: 60px;
  border-radius: 13px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 50% 58%, var(--gv-accent-soft, rgba(56, 189, 248, 0.24)), rgba(4, 9, 24, 0.86) 74%);
  border: 1px solid color-mix(in srgb, var(--gv-accent, #38bdf8) 46%, rgba(250, 204, 21, 0.24));
  box-shadow:
    inset 0 2px 12px rgba(0, 0, 0, 0.54),
    0 4px 14px rgba(2, 6, 23, 0.36);
  overflow: hidden;
}

.gv-showcase-glow {
  position: absolute;
  bottom: -14px;
  width: 88px;
  height: 24px;
  border-radius: 50%;
  background: var(--gv-accent, #38bdf8);
  filter: blur(13px);
  opacity: 0.48;
  pointer-events: none;
}

.gv-showcase-rim {
  position: absolute;
  bottom: 4px;
  left: 14px;
  right: 14px;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(254, 240, 138, 0.45), transparent);
  pointer-events: none;
}

.gv-vis-pair {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.gv-vis-item {
  display: grid;
  place-items: center;
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.48));
}

.gv-vis-plus {
  font-size: 12px;
  font-weight: 900;
  color: rgba(254, 240, 138, 0.78);
  margin: 0 -2px;
}

.gv-vis-rod-stage {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.gv-vis-pet-badge {
  position: absolute;
  bottom: 4px;
  right: 5px;
  width: 21px;
  height: 21px;
  border-radius: 7px;
  background: rgba(15, 23, 42, 0.86);
  border: 1px solid rgba(196, 181, 253, 0.52);
  display: grid;
  place-items: center;
  font-size: 12.5px;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45);
}

.gv-chest-info {
  min-width: 0;
  flex: 1;
}

.gv-chest-info h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.28;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.gv-chest-info p {
  margin: 4px 0 0;
  font-size: 11.4px;
  color: #94a3b8;
  line-height: 1.35;
}

.gv-reward-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.gv-rchip {
  font-size: 10.6px;
  font-weight: 800;
  padding: 2.5px 7.5px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.68);
  color: #e2e8f0;
  white-space: nowrap;
}

.gv-rchip.tone-gold {
  background: rgba(251, 191, 36, 0.15);
  border-color: rgba(251, 191, 36, 0.38);
  color: #fde68a;
}

.gv-rchip.tone-gem {
  background: rgba(56, 189, 248, 0.15);
  border-color: rgba(56, 189, 248, 0.40);
  color: #7dd3fc;
}

.gv-rchip.tone-gear {
  background: rgba(168, 85, 247, 0.19);
  border-color: rgba(192, 132, 252, 0.44);
  color: #e9d5ff;
}

.gv-rchip.tone-bait {
  background: rgba(20, 184, 166, 0.15);
  border-color: rgba(45, 212, 191, 0.38);
  color: #99f6e4;
}

.gv-rchip.tone-pet {
  background: rgba(244, 114, 182, 0.16);
  border-color: rgba(244, 114, 182, 0.40);
  color: #fbcfe8;
}

/* Integrated Compact Footer: Progress Bar + Action CTA */
.gv-chest-bottom {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 2px;
}

.gv-prog-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.gv-prog-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10.6px;
  color: #94a3b8;
}

.gv-prog-meta b {
  color: #e2e8f0;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gv-prog-track {
  height: 6.5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.09);
  overflow: hidden;
}

.gv-prog-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--gv-accent, #38bdf8), #facc15);
  transition: width 0.35s ease;
}

.gv-chest-card.is-claimed .gv-prog-fill {
  background: linear-gradient(90deg, #10b981, #34d399);
}

.gv-chest-action {
  flex-shrink: 0;
  min-width: 148px;
  max-width: 215px;
}

/* Shimmering Open Vault CTA */
.gv-open-btn {
  position: relative;
  overflow: hidden;
  width: 100%;
  height: 34px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid rgba(254, 240, 138, 0.82);
  background: linear-gradient(125deg, #fde047 0%, #fbbf24 38%, #f97316 74%, #38bdf8 100%);
  background-size: 200% 200%;
  color: #160c02;
  font-size: 12.2px;
  font-weight: 900;
  letter-spacing: 0.015em;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  box-shadow:
    0 8px 20px rgba(249, 115, 22, 0.34),
    0 0 16px rgba(250, 204, 21, 0.30),
    inset 0 1px 0 rgba(255, 255, 255, 0.72);
  animation: gvHoloShift 4s ease infinite;
  transition: transform 0.14s ease, filter 0.14s ease, box-shadow 0.14s ease;
}

.gv-open-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.07);
  box-shadow:
    0 12px 26px rgba(249, 115, 22, 0.44),
    0 0 22px rgba(253, 224, 71, 0.44),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

.gv-open-btn:active {
  transform: translateY(1px);
}

.gv-open-btn-sheen {
  position: absolute;
  top: 0;
  left: -65%;
  width: 45%;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.66), transparent);
  transform: skewX(-24deg);
  animation: gvSheenSweep 2.6s ease-in-out infinite;
  pointer-events: none;
}

/* Emerald Claimed Stamp */
.gv-claimed-stamp {
  width: 100%;
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.24), rgba(5, 150, 105, 0.14));
  border: 1px solid rgba(52, 211, 153, 0.58);
  color: #6ee7b7;
  font-size: 12px;
  font-weight: 900;
  letter-spacing: 0.02em;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  box-shadow: inset 0 1px 0 rgba(167, 243, 208, 0.22);
}

/* Locked Indicator Pill */
.gv-locked-pill {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border-radius: 10px;
  background: rgba(10, 17, 34, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.11);
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gv-locked-pill span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
}

@keyframes gvPulseGlow {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.74; transform: scale(1.05); }
}

@keyframes gvHoloShift {
  0%, 100% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
}

@keyframes gvSheenSweep {
  0% { left: -65%; }
  45%, 100% { left: 135%; }
}

@keyframes gvChestPop {
  0% { transform: scale(1); }
  40% { transform: scale(1.025); box-shadow: 0 0 34px rgba(52, 211, 153, 0.45); }
  100% { transform: scale(1); }
}

@media (max-width: 1080px) {
  .gv-showcase {
    width: 100px;
    height: 56px;
  }
  .gv-chest-bottom {
    flex-direction: column;
    align-items: stretch;
    gap: 7px;
  }
  .gv-chest-action {
    min-width: 0;
    max-width: none;
    width: 100%;
  }
}

@media (max-width: 960px) {
  .gv-offline-ribbon {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }
  .gv-local-chips {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .gv-vault-grid {
    grid-template-columns: 1fr;
  }
  .gv-showcase {
    width: 114px;
    height: 60px;
  }
}

@media (max-width: 600px) {
  .gv-hero {
    padding: 12px 13px;
    min-height: 0;
  }
  .gv-angler-stats {
    white-space: normal;
  }
  .gv-input-pill {
    flex-wrap: wrap;
    padding: 8px 10px;
  }
  .gv-input-pill input {
    font-size: 16px;
  }
  .gv-clear-btn {
    width: 32px;
    height: 32px;
  }
  .gv-paste-btn {
    min-height: 36px;
    min-width: 36px;
  }
  .gv-redeem-btn {
    width: 100%;
    min-height: 42px;
  }
  .gv-local-chips {
    grid-template-columns: 1fr;
  }
  .gv-chest-main {
    flex-direction: column;
    align-items: stretch;
  }
  .gv-showcase {
    width: 100%;
  }
}
@media (max-height: 500px) and (min-width: 600px) {
  .gv-hero { min-height: 0; padding: 9px 12px; }
  .gv-vault-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;
