import { getTodayDailyEvent } from '../config/dailyEvents';
import { ITEMS } from '../config/farm';
import { DAILY_BY_ID, WEEKLY_BY_ID } from '../config/meta';
import {
  ROD_MATERIAL_BY_ID,
  calcBobberMaxDurability,
  calcReelMaxDurability,
  calcRodMaxDurability,
  type RodMaterialId,
} from '../config/rodUpgrade';
import { COSMETIC_BY_ID, ROD_BY_ID } from '../config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../config/tackle';
import { TITLE_BY_ID } from '../config/titles';
import type { GameState, QuestEvent, Reward } from '../types';
import { dayKey, fail, fmt } from '../utils';

export function earnGold(g: GameState, amount: number) {
  if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) return;
  const safeAmount = Math.min(Math.floor(amount), 10_000_000);
  g.gold = Math.min((g.gold || 0) + safeAmount, 1_000_000_000_000);
  g.stats.goldEarned = (g.stats.goldEarned || 0) + safeAmount;
  g.week.gold = (g.week.gold || 0) + safeAmount;
}

export function spendGold(g: GameState, amount: number) {
  if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) return;
  const safeAmount = Math.floor(amount);
  if (g.gold < safeAmount) fail(`Không đủ vàng (cần 🪙 ${fmt(safeAmount)})`);
  g.gold -= safeAmount;
}

export function spendGems(g: GameState, amount: number) {
  if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) return;
  const safeAmount = Math.floor(amount);
  if (g.gems < safeAmount) fail(`Không đủ kim cương (cần 💎 ${safeAmount})`);
  g.gems -= safeAmount;
}

export function earnShells(g: GameState, n: number) {
  if (typeof n !== 'number' || isNaN(n) || n <= 0) return;
  const safeAmount = Math.min(Math.floor(n), 1_000_000);
  g.shells = Math.min((g.shells ?? 0) + safeAmount, 10_000_000);
}

export function spendShells(g: GameState, n: number) {
  if (typeof n !== 'number' || isNaN(n) || n <= 0) return;
  const safeAmount = Math.floor(n);
  const have = g.shells ?? 0;
  if (have < safeAmount) fail(`Không đủ 🐚 Sò Biển (cần 🐚 ${fmt(safeAmount)}, hiện có 🐚 ${fmt(have)})`);
  g.shells = have - safeAmount;
}

export const itemCount = (g: GameState, id: string) => {
  const invCount = g.inventory[id] ?? 0;
  if (id.startsWith('fish_') && g.fishing?.fishBag) {
    const bagCount = g.fishing.fishBag.filter((f) => f.id === id && !f.locked).length;
    return invCount + bagCount;
  }
  return invCount;
};

export function addItem(g: GameState, id: string, qty: number) {
  if (!id || typeof qty !== 'number' || isNaN(qty) || qty <= 0) return;
  const safeQty = Math.min(Math.floor(qty), 9999);
  const current = g.inventory[id] ?? 0;
  g.inventory[id] = Math.min(current + safeQty, 99999);
}

export function removeItem(g: GameState, id: string, qty: number) {
  if (itemCount(g, id) < qty) fail(`Không đủ ${ITEMS[id]?.name ?? id}`);
  let rem = qty;
  const inInv = g.inventory[id] ?? 0;
  if (inInv > 0) {
    const take = Math.min(inInv, rem);
    g.inventory[id] -= take;
    if (g.inventory[id] <= 0) delete g.inventory[id];
    rem -= take;
  }
  if (rem > 0 && id.startsWith('fish_') && g.fishing?.fishBag) {
    for (let i = g.fishing.fishBag.length - 1; i >= 0 && rem > 0; i--) {
      const f = g.fishing.fishBag[i];
      if (f.id === id && !f.locked) {
        g.fishing.fishBag.splice(i, 1);
        rem--;
      }
    }
  }
}

export function giveReward(g: GameState, r: Reward) {
  if (r.gold) earnGold(g, r.gold);
  if (r.gems) g.gems += r.gems;
  if (r.shells) earnShells(g, r.shells);
  for (const [id, n] of Object.entries(r.items ?? {})) addItem(g, id, n);
  if (r.rodMaterials) {
    if (!g.rodMaterials) g.rodMaterials = {};
    for (const [matId, qty] of Object.entries(r.rodMaterials)) {
      const add = Math.max(0, Math.floor(Number(qty) || 0));
      if (add > 0) {
        g.rodMaterials[matId] = Math.min(99_999, Math.max(0, Math.floor(Number(g.rodMaterials[matId]) || 0)) + add);
      }
    }
  }
  if (r.enchantRelics && r.enchantRelics > 0) {
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + Math.floor(r.enchantRelics);
  }
  if (r.cosmicRelics && r.cosmicRelics > 0) {
    g.cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0)) + Math.floor(r.cosmicRelics);
  }
  if (r.salvageParts && r.salvageParts > 0) {
    g.salvageParts = Math.max(0, Math.floor(Number(g.salvageParts) || 0)) + Math.floor(r.salvageParts);
  }
  if (r.chumBuckets && r.chumBuckets > 0) {
    g.chumBuckets = Math.max(0, Math.floor(Number(g.chumBuckets) || 0)) + Math.floor(r.chumBuckets);
  }
  if (r.bossScales && r.bossScales > 0) {
    g.bossScales = Math.max(0, Math.floor(Number(g.bossScales) || 0)) + Math.floor(r.bossScales);
  }
  if (r.eventTokens && r.eventTokens > 0) {
    if (!g.eventPass || typeof g.eventPass !== 'object') {
      const d = new Date();
      g.eventPass = {
        seasonKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        points: 0,
        tokens: 0,
        claimedTiers: [],
        shopBought: {},
      };
    }
    g.eventPass.tokens = Math.max(0, Math.floor(Number(g.eventPass.tokens) || 0)) + Math.floor(r.eventTokens);
  }
  if (r.rod && ROD_BY_ID[r.rod]) {
    if (g.itemExpiry) delete g.itemExpiry[r.rod];
    if (!g.fishingGear.rods.includes(r.rod)) {
      g.fishingGear.rods.push(r.rod);
      if (!g.rodDurability) g.rodDurability = {};
      g.rodDurability[r.rod] = calcRodMaxDurability(r.rod, 0);
    } else {
      const rar = ROD_BY_ID[r.rod].rarity;
      g.gems += rar === 'MYTHIC' ? 80 : rar === 'UR' ? 50 : rar === 'SSR' ? 30 : 15;
    }
  }
  if (r.reel && REEL_BY_ID[r.reel]) {
    if (!g.fishingGear.reels) g.fishingGear.reels = ['reel_wood'];
    if (!g.fishingGear.reels.includes(r.reel)) {
      g.fishingGear.reels.push(r.reel);
      if (!g.reelDurability) g.reelDurability = {};
      g.reelDurability[r.reel] = calcReelMaxDurability(r.reel);
    } else {
      g.gems += 15;
    }
  }
  if (r.bobber && BOBBER_BY_ID[r.bobber]) {
    if (!g.fishingGear.bobbers) g.fishingGear.bobbers = ['bobber_classic'];
    if (!g.fishingGear.bobbers.includes(r.bobber)) {
      g.fishingGear.bobbers.push(r.bobber);
      if (!g.bobberDurability) g.bobberDurability = {};
      g.bobberDurability[r.bobber] = calcBobberMaxDurability(r.bobber);
    } else {
      g.gems += 10;
    }
  }
  if (r.cosmetic && COSMETIC_BY_ID[r.cosmetic]) {
    if (!g.cosmetics.owned.includes(r.cosmetic)) {
      g.cosmetics.owned.push(r.cosmetic);
    } else {
      g.gems += 20;
    }
  }
  if (r.level && g.player.level < r.level) {
    g.player.level = r.level;
    g.player.hp = Math.max(g.player.hp, 80 + r.level * 22);
  }
  if (r.titles?.length) {
    for (const id of r.titles) {
      if (!g.titles.owned.includes(id)) g.titles.owned.push(id);
    }
    g.titles.active = r.titles[0];
  }
}

export function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.gold) parts.push(`🪙${fmt(r.gold)}`);
  if (r.gems) parts.push(`💎${fmt(r.gems)}`);
  if (r.shells) parts.push(`🐚${fmt(r.shells)}`);
  if (r.eventTokens) parts.push(`🎫${fmt(r.eventTokens)} Xu`);
  if (r.enchantRelics) parts.push(`🔮Cổ Vật ×${r.enchantRelics}`);
  if (r.cosmicRelics) parts.push(`🌌Cổ Vật Vũ Trụ ×${r.cosmicRelics}`);
  if (r.salvageParts) parts.push(`⚙️Mảnh ×${r.salvageParts}`);
  if (r.chumBuckets) parts.push(`🫧Xô Thính ×${r.chumBuckets}`);
  if (r.bossScales) parts.push(`🐉Vảy ×${r.bossScales}`);
  for (const [id, n] of Object.entries(r.rodMaterials ?? {})) {
    const def = ROD_MATERIAL_BY_ID[id as RodMaterialId];
    parts.push(`${def ? `${def.emoji}${def.shortName}` : id} ×${n}`);
  }
  if (r.rod) parts.push(`🎣${ROD_BY_ID[r.rod]?.name ?? r.rod}`);
  if (r.reel) parts.push(`⚙️${REEL_BY_ID[r.reel]?.name ?? r.reel}`);
  if (r.bobber) parts.push(`🎈${BOBBER_BY_ID[r.bobber]?.name ?? r.bobber}`);
  if (r.cosmetic) parts.push(`✨${COSMETIC_BY_ID[r.cosmetic]?.name ?? r.cosmetic}`);
  if (r.titles?.length) {
    if (r.titles.length <= 2) {
      for (const id of r.titles) parts.push(`🏷️« ${TITLE_BY_ID[id]?.name ?? id} »`);
    } else {
      parts.push(`🏷️+${r.titles.length} danh hiệu (đeo « ${TITLE_BY_ID[r.titles[0]]?.name ?? r.titles[0]} »)`);
    }
  }
  for (const [id, n] of Object.entries(r.items ?? {})) parts.push(`${ITEMS[id]?.emoji ?? id}×${n}`);
  return parts.join(' · ') || 'không có gì';
}

/** Ghi nhận tiến độ nhiệm vụ hằng ngày, hằng tuần & Nhiệm Vụ Sự Kiện 1 Ngày */
export function track(g: GameState, event: QuestEvent, amount = 1, skipDailyEvent = false) {
  for (const q of g.daily.quests) {
    const def = DAILY_BY_ID[q.id];
    if (def && def.event === event && !q.claimed) q.progress = Math.min(def.target, q.progress + amount);
  }
  if (g.weeklyQuests?.quests) {
    for (const wq of g.weeklyQuests.quests) {
      const wdef = WEEKLY_BY_ID[wq.id];
      if (wdef && wdef.event === event && !wq.claimed) wq.progress = Math.min(wdef.target, wq.progress + amount);
    }
  }
  if (!skipDailyEvent && amount > 0) {
    const mapped =
      event === 'sell'
        ? 'sell_gold'
        : event === 'fish' || event === 'rare_fish' || event === 'perfect' || event === 'upgrade' || event === 'event_play'
          ? event
          : null;
    if (mapped) {
      const now = Date.now();
      const today = dayKey(now);
      const ev = getTodayDailyEvent(now);
      if (!g.dailyEvent || g.dailyEvent.dayKey !== today || g.dailyEvent.eventId !== ev.id) {
        g.dailyEvent = {
          dayKey: today,
          eventId: ev.id,
          score: 0,
          freePlaysLeft: ev.starterFreePlays,
          playsUsed: 0,
          extraPlaysUsed: 0,
          missionProgress: {},
          claimedMissions: [],
          claimedMilestones: [],
          flashBought: {},
          recentLogs: [],
        };
      }
      for (const m of ev.missions) {
        if (m.track !== mapped || g.dailyEvent.claimedMissions.includes(m.id)) continue;
        const prev = g.dailyEvent.missionProgress[m.id] ?? 0;
        g.dailyEvent.missionProgress[m.id] = Math.min(m.target, prev + Math.floor(amount));
      }
    }
  }
}
