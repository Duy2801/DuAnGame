import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BaitVisual, BobberVisual, ReelVisual, RodVisual } from '../art/fishingVisuals';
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
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';

// ============================================================================
// 👑 KHO BÁU HOÀNG GIA & GIFTCODE — PHÚC LỢI KHAI MỞ THẾ GIỚI
// ============================================================================

const VAULT_STORAGE_PREFIX = 'ho-thanh-binh:royal-vault:v1:';
const STARTER_VAULT_REDEEM_ID = 'gift_vault_starter';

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

interface LocalGiftcodeDef {
  code: string;
  normalized: string;
  redeemId: string;
  title: string;
  shortHint: string;
  reward: Reward;
}

/** 4 Mã Giftcode Chính Thức dành riêng cho chế độ Local / Offline (!ONLINE || !db) */
const LOCAL_WELCOME_CODES: LocalGiftcodeDef[] = [
  {
    code: 'TANTHU2026',
    normalized: 'tanthu2026',
    redeemId: 'gift_local_tanthu2026',
    title: 'Quà Chào Mừng Tân Thủ 2026',
    shortHint: '+2.500 🪙 · +25 💎 · +8 Tôm',
    reward: { gold: 2500, gems: 25, items: { bait_shrimp: 8 } },
  },
  {
    code: 'SANHO2026',
    normalized: 'sanho2026',
    redeemId: 'gift_local_sanho2026',
    title: 'Quà Khai Mở Quần Đảo San Hô',
    shortHint: '+5.000 🪙 · +40 💎 · +5 Sứa',
    reward: { gold: 5000, gems: 40, items: { bait_glow: 5, bait_gold: 2 } },
  },
  {
    code: 'HOADANG2026',
    normalized: 'hoadang2026',
    redeemId: 'gift_local_hoadang2026',
    title: 'Quà Lễ Hội Cổ Trấn Hoa Đăng',
    shortHint: '+8.000 🪙 · +60 💎 · +2 Huyết Long',
    reward: { gold: 8000, gems: 60, items: { bait_dragon_blood: 2 } },
  },
  {
    code: 'CUCQUANG2026',
    normalized: 'cucquang2026',
    redeemId: 'gift_local_cucquang2026',
    title: 'Quà Thần Thoại Vịnh Cực Quang',
    shortHint: '+15.000 🪙 · +100 💎 · +2 Long Châu',
    reward: { gold: 15000, gems: 100, items: { bait_abyss: 2 } },
  },
];

const LOCAL_CODE_BY_NORM: Record<string, LocalGiftcodeDef> = Object.fromEntries(
  LOCAL_WELCOME_CODES.map((entry) => [entry.normalized, entry]),
);

const SECRET_GIFTCODE_SALT = 'ntmh_salt_giftcode_v1_secure_2026_x9k';

interface HashedGiftcodeDef {
  codeHash: string;
  redeemId: string;
  title: string;
  rodId?: string;
  reward: Reward;
}

/** Mã bí mật xác thực bằng hàm băm SHA-256 có Salt ở chế độ Offline / Local (không lưu mã gốc trên client) */
const LOCAL_HASHED_CODES: HashedGiftcodeDef[] = [
  {
    codeHash: '6ea2634574e19abb219160f452eff3651e69a26576748b145995245aa53f6d3b',
    redeemId: 'gift_mythic_rod_2026',
    title: 'Quà Thần Thoại 2026',
    rodId: 'rod_genesis',
    reward: { rod: 'rod_genesis' },
  },
];

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256FallbackHex(bytes: Uint8Array): string {
  const len = bytes.length;
  const padLen = ((55 - (len % 64)) + 64) % 64;
  const totalLen = len + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(bytes, 0);
  buf[len] = 0x80;
  const view = new DataView(buf.buffer);
  const bitLen = len * 8;
  view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(totalLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256FallbackHex(bytes);
}

const ROYAL_VAULT_CHESTS: VaultChestDef[] = [
  {
    id: 'starter',
    redeemId: STARTER_VAULT_REDEEM_ID,
    title: '🎁 Rương Tân Thủ',
    worldTag: 'Vịnh Thanh Bình',
    rarity: 'R',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.22)',
    conditionText: 'Lv.1',
    reward: { gold: 3000, gems: 30, bobber: 'bobber_duck', items: { bait_shrimp: 10 } },
    chips: [
      { text: '+3.000 🪙', tone: 'gold' },
      { text: '+30 💎', tone: 'gem' },
      { text: '🎈 Phao Vịt Vàng', tone: 'gear' },
      { text: '+10 Tôm', tone: 'bait' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <BobberVisual bobberId="bobber_duck" size={44} />
        </div>
        <div className="gv-vis-plus">+</div>
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_shrimp" size={36} />
        </div>
      </div>
    ),
    evaluate: ({ level }) => ({
      unlocked: level >= 1,
      pct: 100,
      label: `Lv.${level}/1`,
      lockHint: 'Lv.1',
    }),
  },
  {
    id: 'coral',
    redeemId: 'gift_vault_coral',
    title: '🏝️ Rương Đảo San Hô',
    worldTag: 'Quần Đảo San Hô',
    rarity: 'SR',
    accent: '#14b8a6',
    accentSoft: 'rgba(20, 184, 166, 0.24)',
    conditionText: 'Câu 3 cá',
    reward: { gold: 6000, gems: 50, items: { bait_glow: 6, bait_gold: 3 } },
    chips: [
      { text: '+6.000 🪙', tone: 'gold' },
      { text: '+50 💎', tone: 'gem' },
      { text: '+6 Sứa', tone: 'bait' },
      { text: '+3 Kim Thiền', tone: 'bait' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_gold" size={44} />
        </div>
        <div className="gv-vis-plus">+</div>
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_glow" size={36} />
        </div>
      </div>
    ),
    evaluate: ({ fishCaught }) => {
      const cur = Math.min(fishCaught, 3);
      const rem = Math.max(0, 3 - fishCaught);
      return {
        unlocked: fishCaught >= 3,
        pct: Math.min(100, (cur / 3) * 100),
        label: `${cur}/3 cá`,
        lockHint: `Thiếu ${rem} cá`,
      };
    },
  },
  {
    id: 'lantern',
    redeemId: 'gift_vault_lantern',
    title: '🏮 Rương Cổ Trấn',
    worldTag: 'Cổ Trấn Hoa Đăng',
    rarity: 'SSR',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.24)',
    conditionText: 'Lv.3 / 10 cá',
    reward: { gold: 12000, gems: 90, reel: 'reel_carbon', items: { bait_dragon_blood: 3 } },
    chips: [
      { text: '+12.000 🪙', tone: 'gold' },
      { text: '+90 💎', tone: 'gem' },
      { text: '⚙️ Guồng Carbon', tone: 'gear' },
      { text: '+3 Huyết Long', tone: 'bait' },
    ],
    renderVisual: () => (
      <div className="gv-vis-pair">
        <div className="gv-vis-item">
          <ReelVisual reelId="reel_carbon" size={46} />
        </div>
        <div className="gv-vis-plus">+</div>
        <div className="gv-vis-item">
          <BaitVisual baitId="bait_dragon_blood" size={36} />
        </div>
      </div>
    ),
    evaluate: ({ level, fishCaught }) => {
      const unlocked = level >= 3 || fishCaught >= 10;
      const pctLv = Math.min(100, (level / 3) * 100);
      const pctFish = Math.min(100, (fishCaught / 10) * 100);
      return {
        unlocked,
        pct: unlocked ? 100 : Math.max(pctLv, pctFish),
        label: `Lv.${Math.min(level, 3)}/3 · ${Math.min(fishCaught, 10)}/10`,
        lockHint: `Lv.3 / ${Math.max(0, 10 - fishCaught)} cá`,
      };
    },
  },
  {
    id: 'aurora',
    redeemId: 'gift_vault_aurora',
    title: '🌌 Rương Cực Quang',
    worldTag: 'Vịnh Cực Quang',
    rarity: 'UR',
    accent: '#a855f7',
    accentSoft: 'rgba(168, 85, 247, 0.26)',
    conditionText: '15 loài',
    reward: {
      gold: 30000,
      gems: 200,
      rod: 'rod_pearl',
      cosmetic: 'pet_penguin',
      items: { bait_abyss: 2 },
    },
    chips: [
      { text: '+30.000 🪙', tone: 'gold' },
      { text: '+200 💎', tone: 'gem' },
      { text: '🎣 Cần Dạ Minh Châu', tone: 'gear' },
      { text: '🐧 Cánh Cụt', tone: 'pet' },
      { text: '+2 Long Châu', tone: 'bait' },
    ],
    renderVisual: () => (
      <div className="gv-vis-rod-stage">
        <RodVisual rodId="rod_pearl" rarity="SR" width={104} height={50} />
        <div className="gv-vis-pet-badge" title="Thú cưng Cánh Cụt nhỏ">
          🐧
        </div>
      </div>
    ),
    evaluate: ({ speciesDiscovered }) => {
      const cur = Math.min(speciesDiscovered, 15);
      const rem = Math.max(0, 15 - speciesDiscovered);
      return {
        unlocked: speciesDiscovered >= 15,
        pct: Math.min(100, (cur / 15) * 100),
        label: `${cur}/15 loài`,
        lockHint: `Thiếu ${rem} loài`,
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

  const isOnlineDb = ONLINE && !!db;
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
    toast('Trình duyệt không cho phép tự dán — nhấn Ctrl+V để dán mã nhé!', 'err');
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
          toast('❌ ' + errMsg, 'err');
          return;
        }

        recordGiftcodeFail();
        const lk = getGiftcodeLockStatus();
        setLockSec(lk.remainingSec);
        toast('❌ ' + (data?.message || 'Mã giftcode không hợp lệ hoặc không thể xác thực!'), 'err');
        return;
      } else if (isOnline && !isLoggedIn) {
        toast('⚠️ Vui lòng đăng nhập tài khoản để quy đổi mã quà tặng trực tuyến!', 'err');
        return;
      }

      // Chế độ Local / Offline (!ONLINE || !db): hỗ trợ 4 Mã Chào Mừng + mã bí mật xác thực qua SHA-256 có Salt (1 lần duy nhất)
      if (!isOnline) {
        const localMatch = LOCAL_CODE_BY_NORM[clean];
        if (localMatch) {
          if (claimedSet.has(localMatch.redeemId)) {
            toast('❌ Mỗi tài khoản chỉ được sử dụng mã code này 1 lần duy nhất!', 'err');
            return;
          }
          clearGiftcodeFail();
          setLockSec(0);
          const ok = act((state) => {
            if (!state.redeemed.includes(localMatch.redeemId)) {
              state.redeemed.push(localMatch.redeemId);
            }
            giveReward(state, localMatch.reward);
            return `🎁 ${localMatch.title}: Đã nhận ${rewardText(localMatch.reward)}!`;
          });
          if (ok) {
            const nextClaims = [...new Set([...localClaims, localMatch.redeemId])];
            setLocalClaims(nextClaims);
            saveVaultClaims(pKey, nextClaims);
            saveNow();
            pushAllDebounced();
            void syncActiveCharacterToDb(useGame.getState().game);
            sfx.levelUp();
            setCode('');
          }
          return;
        }

        const digest = await sha256Hex(`${SECRET_GIFTCODE_SALT}:${clean}`);
        const hashedMatch = LOCAL_HASHED_CODES.find((entry) => entry.codeHash === digest);
        if (hashedMatch) {
          if (claimedSet.has(hashedMatch.redeemId)) {
            toast('❌ Mỗi tài khoản chỉ được sử dụng mã code này 1 lần duy nhất!', 'err');
            return;
          }
          clearGiftcodeFail();
          setLockSec(0);
          const rodDef = hashedMatch.rodId ? ROD_BY_ID[hashedMatch.rodId] : undefined;
          const ok = act((state) => {
            if (!state.redeemed.includes(hashedMatch.redeemId)) {
              state.redeemed.push(hashedMatch.redeemId);
            }
            giveReward(state, hashedMatch.reward);
            if (hashedMatch.rodId && ROD_BY_ID[hashedMatch.rodId]) {
              addToHotbar(state, hashedMatch.rodId, true);
            }
            if (rodDef) {
              return `🎁 ${hashedMatch.title}: Đã nhận ${rodDef.emoji} ${rodDef.name} [${rodDef.rarity}] Vĩnh Viễn!`;
            }
            return `🎁 ${hashedMatch.title}: Đã nhận ${rewardText(hashedMatch.reward)}!`;
          });
          if (ok) {
            const nextClaims = [...new Set([...localClaims, hashedMatch.redeemId])];
            setLocalClaims(nextClaims);
            saveVaultClaims(pKey, nextClaims);
            saveNow();
            pushAllDebounced();
            void syncActiveCharacterToDb(useGame.getState().game);
            sfx.levelUp();
            setCode('');
          }
          return;
        }

        recordGiftcodeFail();
        const lk = getGiftcodeLockStatus();
        setLockSec(lk.remainingSec);
        toast('❌ Mã giftcode không tồn tại hoặc không chính xác!', 'err');
        return;
      }

      toast('❌ Không thể kết nối máy chủ xác thực mã quà tặng, vui lòng thử lại!', 'err');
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
      {/* 2. ULTRA-COMPACT OFFLINE WELCOME CODES RIBBON (!ONLINE || !db)      */}
      {/* =================================================================== */}
      {!isOnlineDb && (
        <section className="gv-offline-ribbon" aria-label="Mã Chào Mừng">
          <span className="gv-offline-label" title="Bấm để điền nhanh mã chào mừng">
            <span aria-hidden="true">✨</span>
            <span>Mã Offline</span>
          </span>
          <div className="gv-local-chips">
            {LOCAL_WELCOME_CODES.map((entry) => {
              const used = claimedSet.has(entry.redeemId);
              return (
                <button
                  key={entry.code}
                  type="button"
                  className={`gv-code-chip ${used ? 'is-used' : ''}`}
                  disabled={used || isLocked}
                  title={used ? `${entry.code} — Đã dùng` : `${entry.title}: ${entry.shortHint}`}
                  onClick={() => {
                    sfx.click();
                    setCode(entry.code);
                    inputRef.current?.focus();
                  }}
                >
                  <span className="gv-code-chip-id">{entry.code}</span>
                  {used && <small>✓</small>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* 3. ZERO-SCROLL 2×2 ROYAL TREASURE CHEST GALLERY (4 VAULT CHESTS)    */}
      {/* =================================================================== */}
      <section className="gv-vault-section">
        <div className="gv-section-head">
          <h3>👑 Rương Phúc Lợi</h3>
          <div className="gv-angler-stats">
            <span>Lv.{metrics.level}</span>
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
