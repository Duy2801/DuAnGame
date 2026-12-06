import React from 'react';
import type { FishRarity } from '../game/config/fishingZones';
import { FISH_MUTATIONS } from '../game/config/events';
import type { FishMutationId } from '../game/types';

export type FishBodyShape =
  | 'standard'       // Cá chép, cá diếc, rô, hồi, trắm, măng...
  | 'elongated'      // Cá lóc, lươn, chình điện, cá nhồng, hải tượng...
  | 'deep'           // Cá đĩa, mặt trăng, cá sặc, cá tiên, rô phi, tráp...
  | 'predator'       // Cá mập con, cá ngừ vây vàng, cá hổ...
  | 'hammerhead'     // Cá mập đầu búa, cá đầu búa tuyết sơn...
  | 'whale'          // Cá voi trắng beluga, cá voi, cá hổ kình orca...
  | 'sturgeon'       // Cá tầm gai, cá tầm sông băng vĩnh cửu...
  | 'crystal'        // Cá tuyết pha lê, cá băng tinh, lưu ly...
  | 'mythic_dragon'  // Băng Long, Long Ngư, Leviathan, Kỳ lân...
  | 'flat'           // Cá đuối, manta ray, cá bơn...
  | 'swordfish'      // Cá buồm, cá cờ, cá kiếm...
  | 'angler'         // Cá lồng đèn, cá quỷ, cá bồ nông đáy vực...
  | 'puffer'         // Cá mũm mĩm: cá kim ngân, cá rô béo mầm, thạch liên...
  | 'turtle_fish'    // Xuân Thủy Linh Quy Ngư...
  | 'whiskers'       // Cá trê, cá lăng, cá tra dầu, bống...
  | 'exotic';        // Cá hề, cá sư tử, cá betta xiêm, bướm, cá chuồn...

export interface FishVisualSpec {
  shape: FishBodyShape;
  colors: {
    back: string;
    mid: string;
    belly: string;
    fin: string;
    finRay?: string;
    accent?: string;
    eye: string;
    patternColor?: string;
    glow?: string;
  };
  pattern?: 'stripes' | 'spots' | 'koi_calico' | 'scales' | 'glow_lines' | 'flame' | 'frost' | 'gold_armor';
  features?: {
    barbels?: boolean;
    dorsalSpines?: boolean;
    tailType?: 'forked' | 'fan' | 'crescent' | 'ribbon' | 'whip';
    bill?: boolean;
    lantern?: boolean;
    horns?: boolean;
    wingFins?: boolean;
    shimmer?: boolean;
    isOrca?: boolean;
    adiposeFin?: boolean;
    electric?: boolean;
    tailHighlight?: string;
  };
}

type PaletteTuple = [
  back: string,
  mid: string,
  belly: string,
  fin: string,
  finRay: string,
  accent: string,
  eye: string,
  patternColor?: string,
  glow?: string,
];

const mk = (
  shape: FishBodyShape,
  c: PaletteTuple,
  pattern?: FishVisualSpec['pattern'],
  features?: FishVisualSpec['features'],
): FishVisualSpec => ({
  shape,
  colors: {
    back: c[0],
    mid: c[1],
    belly: c[2],
    fin: c[3],
    finRay: c[4],
    accent: c[5],
    eye: c[6],
    patternColor: c[7],
    glow: c[8],
  },
  pattern,
  features,
});

/**
 * Bảng mỹ thuật độc bản cho toàn bộ 206 loài cá (66 loài 6 vùng hồ + 20 loài 4 vùng đảo san hô + 20 loài 4 vùng cổ trấn hoa đăng + 20 loài 4 vùng vịnh cực quang bắc cực + 24 loài 2 thế giới khung giờ + 56 loài 4 mùa).
 * Mỗi loài có hình thái sinh học chuẩn xác và bảng màu/hoa văn riêng biệt hoàn toàn.
 */
export const FISH_ART_REGISTRY: Record<string, FishVisualSpec> = {
  // =========================================================================
  // VÙNG 1: BỜ HỒ BÌNH MINH (11 loài)
  // =========================================================================
  fish_crucian: mk('standard', ['#475569', '#94a3b8', '#f8fafc', '#cbd5e1', '#64748b', '#e2e8f0', '#f59e0b', '#e2e8f0'], 'scales', { tailType: 'forked', dorsalSpines: true }),
  fish_perch: mk('standard', ['#2f4f1c', '#65a30d', '#ecfccb', '#f97316', '#c2410c', '#bef264', '#facc15', '#1a2e05'], 'stripes', { tailType: 'fan', dorsalSpines: true }),
  fish_gudgeon: mk('whiskers', ['#785a3a', '#b08968', '#ede0d4', '#ddb892', '#7f5539', '#e6ccb2', '#d97706', '#583101'], 'spots', { barbels: true, tailType: 'forked' }),
  fish_grass_carp: mk('standard', ['#3f6212', '#84a955', '#f5f5dc', '#a3b18a', '#588157', '#dad7cd', '#ca8a04', '#4d7c0f'], 'scales', { tailType: 'forked' }),
  fish_silver_carp: mk('standard', ['#334e68', '#829ab1', '#f0f4f8', '#bcccdc', '#486581', '#ffffff', '#38bdf8', '#d9e2ec'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_minnow: mk('standard', ['#1e4e5f', '#4ea8de', '#f8fafc', '#ef4444', '#b91c1c', '#fca5a5', '#f59e0b', '#bae6fd'], 'scales', { tailType: 'forked', tailHighlight: '#ef4444' }),
  fish_rohu: mk('standard', ['#4a5568', '#a0aec0', '#fff5f5', '#f43f5e', '#9f1239', '#fecdd3', '#fb7185', '#cbd5e1'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_carp: mk('standard', ['#9a3412', '#f59e0b', '#fef3c7', '#ea580c', '#7c2d12', '#fde047', '#dc2626', '#fbbf24', '#f59e0b'], 'scales', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_guppy: mk('exotic', ['#312e81', '#06b6d4', '#fde047', '#ec4899', '#9d174d', '#67e8f9', '#0284c7', '#f43f5e', '#ec4899'], 'spots', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_betta: mk('exotic', ['#1e1b4b', '#4f46e5', '#be123c', '#fb7185', '#e11d48', '#38bdf8', '#60a5fa', '#38bdf8', '#6366f1'], 'scales', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, shimmer: true }),
  fish_carp_god: mk('mythic_dragon', ['#92400e', '#f59e0b', '#fef9c3', '#facc15', '#b45309', '#ffffff', '#dc2626', '#fde047', '#fbbf24'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // VÙNG 2: ĐẦM SEN CỔ THỤ (11 loài)
  // =========================================================================
  fish_tilapia: mk('deep', ['#2d3748', '#718096', '#edf2f7', '#e11d48', '#881337', '#fda4af', '#f59e0b', '#1a202c'], 'stripes', { tailType: 'fan', dorsalSpines: true }),
  // FIXED: Cá rô cờ đầm sen -> compact standard/perch (NOT swordfish!)
  fish_climbing_perch: mk('standard', ['#3b4d2b', '#6b7f3e', '#d9e3b8', '#b45309', '#78350f', '#fde047', '#ea580c', '#233018'], 'stripes', { tailType: 'fan', dorsalSpines: true }),
  fish_gourami: mk('deep', ['#065f46', '#10b981', '#ecfdf5', '#34d399', '#047857', '#fef08a', '#10b981', '#064e3b'], 'stripes', { tailType: 'fan', barbels: true }),
  fish_snakehead: mk('elongated', ['#1c2419', '#4a5d3f', '#e5e7eb', '#52525b', '#27272a', '#a3e635', '#f97316', '#111827'], 'spots', { tailType: 'fan' }),
  fish_elephant_ear: mk('deep', ['#6b4226', '#b88655', '#fce8d5', '#f472b6', '#9d174d', '#fbcfe8', '#d97706', '#7c4a2d'], 'scales', { tailType: 'fan', wingFins: true }),
  fish_lotus_catfish: mk('whiskers', ['#831843', '#db2777', '#fce7f3', '#f472b6', '#9d174d', '#fbcfe8', '#ec4899', '#be185d', '#f472b6'], 'spots', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_gourami_silk: mk('deep', ['#0f766e', '#14b8a6', '#ccfbf1', '#f43f5e', '#be123c', '#5eead4', '#facc15', '#fb7185', '#2dd4bf'], 'stripes', { tailType: 'fan', barbels: true, shimmer: true }),
  fish_koi: mk('standard', ['#a16207', '#eab308', '#fefce8', '#fef08a', '#ca8a04', '#ffffff', '#b45309', '#fde047', '#facc15'], 'scales', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_koi_kohaku: mk('standard', ['#dc2626', '#f8fafc', '#ffffff', '#f8fafc', '#ef4444', '#dc2626', '#dc2626', '#dc2626', '#fb7185'], 'koi_calico', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_dragon_butterfly: mk('exotic', ['#be185d', '#f472b6', '#fff1f2', '#fde047', '#db2777', '#ffffff', '#ec4899', '#fbcfe8', '#f472b6'], 'scales', { barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_lotus_spirit: mk('mythic_dragon', ['#9d174d', '#fb7185', '#fff1f2', '#fbcfe8', '#e11d48', '#fef08a', '#f43f5e', '#fda4af', '#fb7185'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // VÙNG 3: VỰC THẲM LÒNG HỒ (11 loài)
  // =========================================================================
  fish_catfish: mk('whiskers', ['#1e293b', '#334155', '#94a3b8', '#475569', '#0f172a', '#cbd5e1', '#f59e0b', '#0f172a'], 'spots', { barbels: true, tailType: 'forked' }),
  fish_black_carp: mk('standard', ['#0f172a', '#27272a', '#71717a', '#3f3f46', '#18181b', '#a1a1aa', '#f59e0b', '#52525b'], 'scales', { barbels: true, tailType: 'forked' }),
  fish_piranha: mk('deep', ['#18181b', '#3f3f46', '#dc2626', '#b91c1c', '#7f1d1d', '#fca5a5', '#ef4444', '#7f1d1d', '#ef4444'], 'spots', { tailType: 'forked', dorsalSpines: true }),
  fish_sturgeon: mk('sturgeon', ['#1e293b', '#475569', '#e2e8f0', '#64748b', '#334155', '#f59e0b', '#38bdf8', '#94a3b8'], 'gold_armor', { barbels: true, shimmer: true }),
  fish_mekong_catfish: mk('whiskers', ['#374151', '#6b7280', '#e5e7eb', '#9ca3af', '#4b5563', '#f3f4f6', '#eab308', '#1f2937'], 'scales', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_arapaima: mk('elongated', ['#14532d', '#166534', '#dc2626', '#ef4444', '#991b1b', '#fca5a5', '#facc15', '#dc2626', '#ef4444'], 'scales', { tailType: 'fan', shimmer: true }),
  fish_angler: mk('angler', ['#030712', '#111827', '#374151', '#1f2937', '#030712', '#38bdf8', '#38bdf8', '#06b6d4', '#06b6d4'], 'glow_lines', { lantern: true, tailType: 'fan', dorsalSpines: true }),
  fish_coelacanth: mk('standard', ['#172554', '#1d4ed8', '#93c5fd', '#2563eb', '#1e3a8a', '#e0f2fe', '#67e8f9', '#dbeafe', '#3b82f6'], 'spots', { tailType: 'fan', wingFins: true, shimmer: true }),
  // FIXED: Cá chình điện hắc ám -> elongated electric moray eel (NOT flat stingray!)
  fish_moray_electric: mk('elongated', ['#0f172a', '#1e1b4b', '#312e81', '#06b6d4', '#4338ca', '#fde047', '#38bdf8', '#22d3ee', '#06b6d4'], 'glow_lines', { tailType: 'ribbon', electric: true, shimmer: true }),
  fish_abyss_gulper: mk('angler', ['#1e1033', '#3b0764', '#581c87', '#7e22ce', '#2e1065', '#f472b6', '#e879f9', '#d946ef', '#c026d3'], 'glow_lines', { lantern: true, tailType: 'whip', dorsalSpines: true }),
  fish_leviathan: mk('mythic_dragon', ['#0c1938', '#0e7490', '#67e8f9', '#06b6d4', '#155e75', '#a5f3fc', '#fde047', '#22d3ee', '#06b6d4'], 'glow_lines', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // VÙNG 4: ĐẦM SƯƠNG ĐOM ĐÓM (11 loài)
  // =========================================================================
  fish_firefly_fish: mk('standard', ['#1e293b', '#365314', '#bef264', '#a3e635', '#4d7c0f', '#fef08a', '#facc15', '#d9f99d', '#a3e635'], 'glow_lines', { tailType: 'fan', shimmer: true }),
  fish_night_gourami: mk('deep', ['#2e1065', '#6b21a8', '#e9d5ff', '#a855f7', '#581c87', '#d8b4fe', '#c084fc', '#3b0764', '#9333ea'], 'stripes', { tailType: 'fan', barbels: true }),
  fish_neon_tetra: mk('standard', ['#0c4a6e', '#06b6d4', '#ef4444', '#38bdf8', '#0284c7', '#67e8f9', '#22d3ee', '#00f5d4', '#06b6d4'], 'glow_lines', { tailType: 'forked', shimmer: true, tailHighlight: '#ef4444' }),
  fish_eel: mk('elongated', ['#1e1b4b', '#4338ca', '#818cf8', '#a5b4fc', '#3730a3', '#fef08a', '#67e8f9', '#c084fc', '#818cf8'], 'glow_lines', { tailType: 'ribbon', electric: true }),
  fish_ghost_catfish: mk('whiskers', ['#312e81', '#6366f1', '#e0e7ff', '#a5b4fc', '#4338ca', '#ffffff', '#c7d2fe', '#c4b5fd', '#818cf8'], 'glow_lines', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_mist_sword: mk('swordfish', ['#1e1b4b', '#475569', '#e2e8f0', '#a855f7', '#6b21a8', '#e9d5ff', '#d8b4fe', '#c084fc', '#a855f7'], 'glow_lines', { bill: true, shimmer: true }),
  fish_angel_dusk: mk('deep', ['#1e1b4b', '#4c1d95', '#e2e8f0', '#fbbf24', '#7c3aed', '#fef08a', '#38bdf8', '#f59e0b', '#a855f7'], 'stripes', { tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_moonfish: mk('deep', ['#1e293b', '#6366f1', '#f8fafc', '#c7d2fe', '#4338ca', '#ffffff', '#38bdf8', '#e0e7ff', '#818cf8'], 'scales', { tailType: 'crescent', wingFins: true, shimmer: true }),
  fish_tiger_glow: mk('predator', ['#7c2d12', '#f97316', '#fef3c7', '#fbbf24', '#9a3412', '#fef08a', '#fde047', '#18181b', '#f59e0b'], 'stripes', { tailType: 'crescent', dorsalSpines: true, shimmer: true }),
  fish_purple_arowana: mk('mythic_dragon', ['#3b0764', '#9333ea', '#f3e8ff', '#c084fc', '#6b21a8', '#fde047', '#38bdf8', '#e879f9', '#a855f7'], 'scales', { barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  // FIXED: Nguyệt Tinh Cổ Ngư (MYTHIC) -> celestial lunar silver-indigo mythic beauty!
  fish_lunar_ancient: mk('mythic_dragon', ['#1e1b4b', '#6366f1', '#f8fafc', '#fde047', '#4338ca', '#ffffff', '#67e8f9', '#fef08a', '#a5b4fc'], 'glow_lines', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // VÙNG 5: VỊNH BIỂN SAN HÔ (11 loài)
  // =========================================================================
  fish_clownfish: mk('exotic', ['#c2410c', '#f97316', '#ffedd5', '#ea580c', '#18181b', '#ffffff', '#fb923c', '#ffffff'], 'stripes', { tailType: 'fan', wingFins: true }),
  // FIXED: Cá bắp nẻ xanh biếc -> iconic royal cobalt blue tang with bright yellow tail!
  fish_blue_tang: mk('deep', ['#1e3a8a', '#2563eb', '#60a5fa', '#facc15', '#ca8a04', '#fde047', '#fef08a', '#09090b', '#3b82f6'], 'stripes', { tailType: 'fan', tailHighlight: '#facc15', shimmer: true }),
  fish_butterfly_reef: mk('exotic', ['#ca8a04', '#fde047', '#fffbeb', '#fb7185', '#e11d48', '#ffffff', '#0f172a', '#18181b'], 'stripes', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_barracuda: mk('elongated', ['#0f172a', '#64748b', '#f8fafc', '#94a3b8', '#334155', '#e2e8f0', '#facc15', '#1e293b'], 'stripes', { tailType: 'forked', dorsalSpines: true, shimmer: true }),
  fish_lionfish: mk('exotic', ['#7f1d1d', '#dc2626', '#fef2f2', '#f87171', '#991b1b', '#ffffff', '#facc15', '#ffffff', '#ef4444'], 'stripes', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, shimmer: true }),
  fish_yellowfin_tuna: mk('predator', ['#0f172a', '#1d4ed8', '#f1f5f9', '#facc15', '#ca8a04', '#fef08a', '#facc15', '#cbd5e1', '#eab308'], 'scales', { tailType: 'crescent', shimmer: true }),
  fish_shark: mk('predator', ['#334155', '#64748b', '#f8fafc', '#475569', '#1e293b', '#cbd5e1', '#0f172a', '#334155'], 'scales', { tailType: 'crescent', dorsalSpines: true }),
  fish_stingray: mk('flat', ['#0369a1', '#38bdf8', '#f0f9ff', '#7dd3fc', '#0284c7', '#e0f2fe', '#0c4a6e', '#fef08a', '#38bdf8'], 'spots', { tailType: 'whip', wingFins: true, shimmer: true }),
  fish_sailfish: mk('swordfish', ['#0c4a6e', '#0284c7', '#f0f9ff', '#0369a1', '#38bdf8', '#7dd3fc', '#38bdf8', '#38bdf8', '#0284c7'], 'stripes', { bill: true, shimmer: true }),
  fish_giant_manta: mk('flat', ['#090d16', '#1e293b', '#ffffff', '#334155', '#0284c7', '#38bdf8', '#67e8f9', '#38bdf8', '#38bdf8'], 'spots', { tailType: 'whip', wingFins: true, shimmer: true }),
  fish_kirin_sea: mk('mythic_dragon', ['#0f766e', '#06b6d4', '#fef08a', '#f472b6', '#8b5cf6', '#ffffff', '#fde047', '#00f5d4', '#2dd4bf'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // VÙNG 6: THÁC BĂNG CỰC PHONG (11 loài)
  // =========================================================================
  fish_ice_smelt: mk('crystal', ['#0f766e', '#2dd4bf', '#ecfeff', '#99f6e4', '#0d9488', '#ffffff', '#5eead4', '#cffafe', '#2dd4bf'], 'frost', { shimmer: true }),
  fish_polar_cod: mk('standard', ['#475569', '#94a3b8', '#f8fafc', '#cbd5e1', '#64748b', '#e0f2fe', '#38bdf8', '#e2e8f0'], 'scales', { tailType: 'fan' }),
  fish_whitefish: mk('elongated', ['#334155', '#94a3b8', '#f8fafc', '#cbd5e1', '#475569', '#f1f5f9', '#7dd3fc', '#e2e8f0'], 'scales', { tailType: 'forked' }),
  fish_salmon: mk('standard', ['#0f5132', '#198754', '#fb7185', '#f43f5e', '#be123c', '#fda4af', '#facc15', '#881337'], 'spots', { tailType: 'forked', shimmer: true, adiposeFin: true }),
  fish_frost_trout: mk('standard', ['#075985', '#38bdf8', '#f0f9ff', '#7dd3fc', '#0369a1', '#ffffff', '#bae6fd', '#ffffff', '#38bdf8'], 'spots', { tailType: 'forked', shimmer: true, adiposeFin: true }),
  fish_arctic_char: mk('standard', ['#1e293b', '#334155', '#ea580c', '#f97316', '#9a3412', '#fed7aa', '#fb923c', '#fdba74', '#f97316'], 'spots', { tailType: 'forked', shimmer: true, adiposeFin: true }),
  fish_hammer_frost: mk('hammerhead', ['#1e3a8a', '#3b82f6', '#dbeafe', '#60a5fa', '#1d4ed8', '#e0f2fe', '#bfdbfe', '#93c5fd', '#3b82f6'], 'frost', { dorsalSpines: true, shimmer: true }),
  fish_crystal_cod: mk('crystal', ['#0891b2', '#22d3ee', '#ecfeff', '#a5f3fc', '#0e7490', '#ffffff', '#67e8f9', '#cffafe', '#22d3ee'], 'frost', { shimmer: true }),
  fish_glacier_sturgeon: mk('sturgeon', ['#0c4a6e', '#0284c7', '#f0f9ff', '#38bdf8', '#0369a1', '#e0f2fe', '#7dd3fc', '#cffafe', '#38bdf8'], 'frost', { barbels: true, shimmer: true }),
  fish_ice_whale_mini: mk('whale', ['#bae6fd', '#f0f9ff', '#ffffff', '#e0f2fe', '#7dd3fc', '#38bdf8', '#0284c7', '#bae6fd', '#38bdf8'], 'frost', { shimmer: true }),
  fish_frostwyrm: mk('mythic_dragon', ['#075985', '#0284c7', '#e0f2fe', '#38bdf8', '#0369a1', '#ffffff', '#cffafe', '#ffffff', '#38bdf8'], 'frost', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // 🌸 CÁ MÙA XUÂN (14 loài độc quyền)
  // =========================================================================
  fish_season_spring: mk('exotic', ['#be185d', '#f472b6', '#fff1f2', '#fbcfe8', '#ec4899', '#fef08a', '#f43f5e', '#fce7f3', '#f472b6'], 'spots', { tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_sp_sakura_carp: mk('standard', ['#db2777', '#fbcfe8', '#ffffff', '#f9a8d4', '#be185d', '#fdf2f8', '#ec4899', '#f472b6'], 'spots', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_sp_peach_goby: mk('whiskers', ['#be123c', '#fb7185', '#ffe4e6', '#fda4af', '#e11d48', '#fecdd3', '#f97316', '#fda4af'], 'spots', { barbels: true, tailType: 'fan' }),
  fish_sp_spring_rohu: mk('standard', ['#15803d', '#86efac', '#fef9c3', '#f9a8d4', '#16a34a', '#ffffff', '#f59e0b', '#bbf7d0'], 'scales', { tailType: 'forked' }),
  fish_sp_green_perch: mk('standard', ['#065f46', '#10b981', '#d1fae5', '#34d399', '#047857', '#a7f3d0', '#facc15', '#064e3b'], 'stripes', { tailType: 'fan', dorsalSpines: true }),
  fish_sp_drizzle_trout: mk('standard', ['#0369a1', '#60a5fa', '#eff6ff', '#93c5fd', '#1d4ed8', '#e0f2fe', '#38bdf8', '#bfdbfe', '#60a5fa'], 'spots', { tailType: 'forked', shimmer: true, adiposeFin: true }),
  // PUFFER SHAPE 1: Cá thạch liên búp non (round tender lotus-bud fish!)
  fish_sp_lotus_bud: mk('puffer', ['#047857', '#34d399', '#fff1f2', '#f472b6', '#059669', '#fbcfe8', '#ec4899', '#fda4af'], 'spots', { tailType: 'fan', barbels: true }),
  fish_sp_jade_snapper: mk('deep', ['#065f46', '#059669', '#ecfdf5', '#6ee7b7', '#047857', '#fef08a', '#10b981', '#a7f3d0', '#34d399'], 'scales', { tailType: 'fan', dorsalSpines: true, shimmer: true }),
  fish_sp_floral_butterfly: mk('exotic', ['#9d174d', '#ec4899', '#fef08a', '#34d399', '#db2777', '#fde047', '#f43f5e', '#fbcfe8', '#f472b6'], 'spots', { tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_sp_emerald_ray: mk('flat', ['#065f46', '#10b981', '#ecfdf5', '#34d399', '#047857', '#a7f3d0', '#10b981', '#6ee7b7', '#34d399'], 'spots', { tailType: 'whip', wingFins: true, shimmer: true }),
  // PUFFER SHAPE 2: Cá kim ngân xuân lộc (plump lucky golden-pearl ranchu!)
  fish_sp_golden_fortune: mk('puffer', ['#b45309', '#facc15', '#fffbeb', '#f97316', '#b45309', '#ffffff', '#dc2626', '#fef08a', '#fbbf24'], 'gold_armor', { tailType: 'fan', shimmer: true }),
  fish_sp_spring_dragon_carp: mk('mythic_dragon', ['#15803d', '#4ade80', '#fef9c3', '#facc15', '#16a34a', '#f472b6', '#f59e0b', '#fde047', '#4ade80'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_sp_sacred_turtle_fish: mk('turtle_fish', ['#065f46', '#059669', '#ecfdf5', '#10b981', '#047857', '#fbbf24', '#f59e0b', '#34d399', '#10b981'], 'gold_armor', { barbels: true, horns: true, shimmer: true }),
  fish_sp_phoenix_feather: mk('mythic_dragon', ['#881337', '#f43f5e', '#fff1f2', '#fde047', '#e11d48', '#6ee7b7', '#f59e0b', '#fda4af', '#f43f5e'], 'flame', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // ☀️ CÁ MÙA HẠ (14 loài độc quyền)
  // =========================================================================
  fish_season_summer: mk('exotic', ['#b91c1c', '#f97316', '#fef08a', '#ef4444', '#991b1b', '#fef9c3', '#fde047', '#fbbf24', '#f97316'], 'flame', { tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_su_flying_fish: mk('exotic', ['#075985', '#0ea5e9', '#f0f9ff', '#7dd3fc', '#0369a1', '#e0f2fe', '#38bdf8', '#bae6fd', '#38bdf8'], 'scales', { tailType: 'forked', wingFins: true, shimmer: true }),
  fish_su_sun_goby: mk('whiskers', ['#a16207', '#eab308', '#fef9c3', '#f59e0b', '#854d0e', '#fde68a', '#ea580c', '#713f12'], 'spots', { barbels: true, tailType: 'fan' }),
  fish_su_silver_mullet: mk('standard', ['#475569', '#cbd5e1', '#ffffff', '#94a3b8', '#64748b', '#fef08a', '#f59e0b', '#f1f5f9'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_su_fire_clown: mk('exotic', ['#991b1b', '#ef4444', '#fef08a', '#f97316', '#09090b', '#fde047', '#facc15', '#18181b', '#f97316'], 'stripes', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_su_summer_snapper: mk('deep', ['#991b1b', '#ef4444', '#ffe4e6', '#fb7185', '#b91c1c', '#fef08a', '#facc15', '#dc2626'], 'scales', { tailType: 'forked', dorsalSpines: true }),
  fish_su_storm_snakehead: mk('elongated', ['#1e293b', '#334155', '#bae6fd', '#38bdf8', '#0f172a', '#fde047', '#facc15', '#38bdf8', '#0284c7'], 'glow_lines', { tailType: 'fan', electric: true }),
  fish_su_flame_swordtail: mk('swordfish', ['#9a3412', '#ea580c', '#ffedd5', '#facc15', '#c2410c', '#fef08a', '#fbbf24', '#f97316', '#f97316'], 'flame', { bill: true, shimmer: true }),
  fish_su_fire_piranha: mk('deep', ['#27272a', '#7f1d1d', '#f97316', '#ef4444', '#7c2d12', '#fde047', '#facc15', '#f97316', '#ef4444'], 'flame', { tailType: 'forked', dorsalSpines: true }),
  fish_su_solar_emperor: mk('deep', ['#b45309', '#f59e0b', '#fef9c3', '#fde047', '#d97706', '#ffffff', '#ef4444', '#fb923c', '#f59e0b'], 'gold_armor', { tailType: 'crescent', dorsalSpines: true, shimmer: true }),
  fish_su_ocean_blaze: mk('swordfish', ['#7f1d1d', '#dc2626', '#fef2f2', '#f97316', '#b91c1c', '#fde047', '#fbbf24', '#fbbf24', '#ef4444'], 'flame', { bill: true, shimmer: true }),
  fish_su_night_orca: mk('whale', ['#09090b', '#18181b', '#ffffff', '#27272a', '#09090b', '#ffffff', '#e4e4e7', '#ffffff', '#60a5fa'], 'scales', { isOrca: true, shimmer: true }),
  fish_su_flame_arowana: mk('mythic_dragon', ['#991b1b', '#ef4444', '#fef3c7', '#fbbf24', '#b91c1c', '#fef08a', '#facc15', '#f97316', '#f97316'], 'flame', { barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_su_blazing_overlord: mk('mythic_dragon', ['#7c2d12', '#f97316', '#fffbeb', '#fde047', '#dc2626', '#ffffff', '#fef08a', '#facc15', '#fb923c'], 'flame', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // 🍁 CÁ MÙA THU (14 loài độc quyền)
  // =========================================================================
  fish_season_autumn: mk('exotic', ['#9a3412', '#ea580c', '#fef3c7', '#f59e0b', '#7c2d12', '#fde047', '#dc2626', '#dc2626', '#f59e0b'], 'spots', { tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_au_autumn_carp: mk('standard', ['#854d0e', '#ca8a04', '#fef9c3', '#d97706', '#713f12', '#fde68a', '#b45309', '#eab308'], 'scales', { barbels: true, tailType: 'forked' }),
  fish_au_river_trout: mk('elongated', ['#5c4033', '#9c6644', '#ede0d4', '#b08968', '#7f5539', '#ddb892', '#ea580c', '#3d2817'], 'spots', { tailType: 'forked', adiposeFin: true }),
  // PUFFER SHAPE 3: Cá rô đồng béo mầm (chubby roe-filled plump golden perch!)
  fish_au_fat_perch: mk('puffer', ['#3f6212', '#84cc16', '#fef08a', '#ea580c', '#b45309', '#d9f99d', '#eab308', '#365314'], 'stripes', { tailType: 'fan' }),
  fish_au_amber_loach: mk('elongated', ['#92400e', '#d97706', '#fde68a', '#f59e0b', '#78350f', '#fef3c7', '#ea580c', '#b45309'], 'spots', { barbels: true, tailType: 'fan' }),
  fish_au_sweetfish: mk('standard', ['#3f6212', '#a3e635', '#f7fee7', '#fde047', '#65a30d', '#ffffff', '#eab308', '#d9f99d'], 'scales', { tailType: 'forked', adiposeFin: true }),
  fish_au_red_salmon: mk('standard', ['#3f6212', '#dc2626', '#fca5a5', '#ef4444', '#991b1b', '#fecaca', '#facc15', '#7f1d1d', '#ef4444'], 'spots', { tailType: 'forked', adiposeFin: true, shimmer: true }),
  fish_au_osmanthus_fish: mk('standard', ['#a16207', '#fde047', '#fffbeb', '#facc15', '#ca8a04', '#ffffff', '#ea580c', '#f59e0b', '#fde047'], 'spots', { tailType: 'fan', shimmer: true }),
  fish_au_giant_goby: mk('whiskers', ['#451a03', '#78350f', '#d6d3d1', '#92400e', '#292524', '#fcd34d', '#f59e0b', '#1c1917'], 'spots', { barbels: true, tailType: 'fan' }),
  fish_au_moon_glass: mk('crystal', ['#b45309', '#fbbf24', '#fffbeb', '#fde047', '#d97706', '#ffffff', '#f59e0b', '#fef08a', '#fbbf24'], 'frost', { shimmer: true }),
  fish_au_golden_mahseer: mk('standard', ['#78350f', '#d97706', '#fef3c7', '#f59e0b', '#92400e', '#fef08a', '#dc2626', '#fbbf24', '#f59e0b'], 'gold_armor', { barbels: true, tailType: 'forked', shimmer: true }),
  fish_au_blood_dragon: mk('mythic_dragon', ['#450a0a', '#b91c1c', '#fecaca', '#f97316', '#7f1d1d', '#fde047', '#fef08a', '#ef4444', '#dc2626'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_au_night_tide_lord: mk('mythic_dragon', ['#1e1b4b', '#312e81', '#c7d2fe', '#f59e0b', '#4338ca', '#fbbf24', '#facc15', '#fbbf24', '#6366f1'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_au_nine_autumn_giant: mk('mythic_dragon', ['#7c2d12', '#d97706', '#fef3c7', '#facc15', '#9a3412', '#ffffff', '#dc2626', '#fbbf24', '#f59e0b'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // ❄️ CÁ MÙA ĐÔNG (14 loài độc quyền)
  // =========================================================================
  fish_season_winter: mk('crystal', ['#0f766e', '#38bdf8', '#f5f3ff', '#a855f7', '#06b6d4', '#6ee7b7', '#e0f2fe', '#2dd4bf', '#38bdf8'], 'glow_lines', { wingFins: true, shimmer: true }),
  fish_wi_arctic_cod: mk('standard', ['#334155', '#64748b', '#e0f2fe', '#93c5fd', '#475569', '#ffffff', '#38bdf8', '#cbd5e1'], 'spots', { tailType: 'fan' }),
  fish_wi_frost_sardine: mk('standard', ['#1e3a8a', '#60a5fa', '#ffffff', '#bfdbfe', '#2563eb', '#e0f2fe', '#93c5fd', '#dbeafe'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_wi_snow_flounder: mk('flat', ['#64748b', '#cbd5e1', '#ffffff', '#e2e8f0', '#94a3b8', '#f0f9ff', '#38bdf8', '#ffffff'], 'frost', { tailType: 'fan', wingFins: true }),
  fish_wi_ice_herring: mk('standard', ['#0c4a6e', '#38bdf8', '#f0f9ff', '#7dd3fc', '#0284c7', '#ffffff', '#bae6fd', '#e0f2fe'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_wi_char_winter: mk('standard', ['#090d16', '#1e293b', '#94a3b8', '#475569', '#0f172a', '#7dd3fc', '#38bdf8', '#64748b'], 'spots', { tailType: 'forked', adiposeFin: true }),
  fish_wi_frost_pike: mk('elongated', ['#164e63', '#0e7490', '#e0f2fe', '#67e8f9', '#155e75', '#cffafe', '#38bdf8', '#a5f3fc'], 'frost', { tailType: 'forked' }),
  fish_wi_blue_salmon: mk('standard', ['#1e3a8a', '#94a3b8', '#f8fafc', '#38bdf8', '#0284c7', '#e0f2fe', '#7dd3fc', '#60a5fa', '#38bdf8'], 'spots', { tailType: 'forked', adiposeFin: true, shimmer: true }),
  fish_wi_burrow_snakehead: mk('elongated', ['#27272a', '#52525b', '#d4d4d8', '#71717a', '#3f3f46', '#93c5fd', '#60a5fa', '#18181b'], 'spots', { tailType: 'fan' }),
  fish_wi_ice_crystal_glow: mk('crystal', ['#312e81', '#38bdf8', '#ecfeff', '#818cf8', '#0284c7', '#ffffff', '#a5f3fc', '#cffafe', '#67e8f9'], 'frost', { shimmer: true }),
  fish_wi_frost_hammer: mk('hammerhead', ['#0c4a6e', '#0ea5e9', '#f0f9ff', '#7dd3fc', '#0369a1', '#ffffff', '#e0f2fe', '#bae6fd', '#38bdf8'], 'frost', { dorsalSpines: true, shimmer: true }),
  fish_wi_ice_scale_dragon: mk('mythic_dragon', ['#065f46', '#2dd4bf', '#ecfeff', '#38bdf8', '#0f766e', '#a5f3fc', '#fef08a', '#99f6e4', '#2dd4bf'], 'frost', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_wi_frost_whale: mk('whale', ['#38bdf8', '#e0f2fe', '#ffffff', '#bae6fd', '#0284c7', '#67e8f9', '#0369a1', '#ffffff', '#7dd3fc'], 'frost', { shimmer: true }),
  fish_wi_polar_spirit_deity: mk('mythic_dragon', ['#c7d2fe', '#f8fafc', '#ffffff', '#a78bfa', '#38bdf8', '#fde047', '#38bdf8', '#e0e7ff', '#c4b5fd'], 'frost', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // 🏖️ VÙNG 7: BÃI BIỂN HẢI ĐƯỜNG — QUẦN ĐẢO SAN HÔ HOÀNG HÔN (5 loài)
  // =========================================================================
  fish_clownfish_coral: mk('exotic', ['#ea580c', '#ff6b35', '#fff7ed', '#fb7185', '#0f172a', '#ffffff', '#f59e0b', '#ffffff', '#fb923c'], 'stripes', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_blue_tang_coral: mk('deep', ['#0e7490', '#0284c7', '#bae6fd', '#facc15', '#0369a1', '#fde047', '#fef08a', '#0f172a', '#22d3ee'], 'stripes', { tailType: 'fan', tailHighlight: '#fde047', shimmer: true }),
  fish_parrotfish_rainbow: mk('exotic', ['#0d9488', '#2dd4bf', '#fda4af', '#ec4899', '#f59e0b', '#fef08a', '#facc15', '#fde047', '#2dd4bf'], 'spots', { tailType: 'crescent', wingFins: true, tailHighlight: '#facc15', shimmer: true }),
  fish_starry_puffer: mk('puffer', ['#1e3a8a', '#0284c7', '#e0f2fe', '#38bdf8', '#1d4ed8', '#fde047', '#facc15', '#fef08a', '#38bdf8'], 'spots', { tailType: 'fan', dorsalSpines: true, shimmer: true }),
  fish_golden_manta: mk('flat', ['#92400e', '#f59e0b', '#fef9c3', '#fde047', '#b45309', '#ffffff', '#ef4444', '#fffbeb', '#fbbf24'], 'spots', { tailType: 'whip', wingFins: true, shimmer: true }),

  // =========================================================================
  // ⚓ VÙNG 8: XÁC TÀU HẢI TẶC CỔ — QUẦN ĐẢO SAN HÔ HOÀNG HÔN (5 loài)
  // =========================================================================
  fish_barracuda_silver: mk('elongated', ['#1e293b', '#94a3b8', '#f8fafc', '#cbd5e1', '#475569', '#ffffff', '#fbbf24', '#334155', '#cbd5e1'], 'stripes', { tailType: 'forked', dorsalSpines: true, shimmer: true }),
  fish_lionfish_ruby: mk('exotic', ['#4c0519', '#be123c', '#ffe4e6', '#fb7185', '#881337', '#fde047', '#facc15', '#fff1f2', '#f43f5e'], 'stripes', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, shimmer: true }),
  fish_moray_emerald: mk('elongated', ['#064e3b', '#10b981', '#a7f3d0', '#34d399', '#047857', '#fef08a', '#facc15', '#065f46', '#10b981'], 'spots', { tailType: 'ribbon', shimmer: true }),
  fish_hammerhead_pup: mk('hammerhead', ['#334155', '#64748b', '#f1f5f9', '#d97706', '#475569', '#fde68a', '#f59e0b', '#1e293b', '#f59e0b'], 'scales', { dorsalSpines: true, shimmer: true }),
  fish_kraken_pirate: mk('angler', ['#3b0764', '#9f1239', '#4c0519', '#f59e0b', '#78350f', '#fde047', '#fbbf24', '#f43f5e', '#f59e0b'], 'glow_lines', { lantern: true, dorsalSpines: true, tailType: 'ribbon', shimmer: true }),

  // =========================================================================
  // 🐚 VÙNG 9: ĐỀN NGỌC TRAI HUYỀN ẢO — QUẦN ĐẢO SAN HÔ HOÀNG HÔN (5 loài)
  // =========================================================================
  fish_seahorse_royal: mk('exotic', ['#9d174d', '#f472b6', '#fef3c7', '#fbbf24', '#db2777', '#fde047', '#f59e0b', '#fce7f3', '#f472b6'], 'spots', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, shimmer: true }),
  fish_pearl_angelfish: mk('deep', ['#701a75', '#e879f9', '#fdf4ff', '#f5d0fe', '#a21caf', '#ffffff', '#38bdf8', '#fae8ff', '#e879f9'], 'scales', { tailType: 'ribbon', wingFins: true, shimmer: true }),
  fish_moon_jelly: mk('crystal', ['#4c1d95', '#a78bfa', '#f5f3ff', '#c084fc', '#6d28d9', '#67e8f9', '#e0f2fe', '#ddd6fe', '#c084fc'], 'glow_lines', { wingFins: true, shimmer: true }),
  fish_crystal_nautilus: mk('crystal', ['#0e7490', '#67e8f9', '#fdf2f8', '#f472b6', '#0891b2', '#fef08a', '#ec4899', '#a5f3fc', '#38bdf8'], 'frost', { shimmer: true }),
  fish_pearl_empress: mk('mythic_dragon', ['#86198f', '#e879f9', '#ffffff', '#fde047', '#c026d3', '#ffffff', '#67e8f9', '#f5d0fe', '#f0abfc'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // 🌋 VÙNG 10: HỐ SÂU NÚI LỬA BIỂN — QUẦN ĐẢO SAN HÔ HOÀNG HÔN (5 loài)
  // =========================================================================
  fish_obsidian_grouper: mk('predator', ['#09090b', '#27272a', '#451a03', '#f97316', '#9a3412', '#fb923c', '#ef4444', '#ea580c', '#f97316'], 'stripes', { tailType: 'crescent', dorsalSpines: true, shimmer: true }),
  fish_blue_marlin: mk('swordfish', ['#0f172a', '#1d4ed8', '#e0f2fe', '#38bdf8', '#1e3a8a', '#93c5fd', '#60a5fa', '#67e8f9', '#2563eb'], 'stripes', { bill: true, shimmer: true }),
  fish_mola_sunfish: mk('deep', ['#7c2d12', '#ea580c', '#fef3c7', '#fbbf24', '#9a3412', '#fde047', '#facc15', '#fed7aa', '#fb923c'], 'flame', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_abyssal_oarfish: mk('elongated', ['#334155', '#cbd5e1', '#f8fafc', '#ef4444', '#991b1b', '#fca5a5', '#f43f5e', '#fb7185', '#ef4444'], 'glow_lines', { tailType: 'ribbon', dorsalSpines: true, tailHighlight: '#ef4444', shimmer: true }),
  fish_magma_leviathan: mk('mythic_dragon', ['#1c1917', '#dc2626', '#fef08a', '#f97316', '#991b1b', '#fde047', '#fef08a', '#fb923c', '#ef4444'], 'flame', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, shimmer: true }),

  // =========================================================================
  // 🏮 VÙNG 11: BẾN HOA ĐĂNG PHỐ CỔ — CỔ TRẤN HOA ĐĂNG VEN SÔNG (5 loài)
  // =========================================================================
  fish_lantern_goldfish: mk('exotic', ['#b45309', '#f59e0b', '#fffbeb', '#fb923c', '#c2410c', '#fde047', '#dc2626', '#fef08a', '#f59e0b'], 'spots', { tailType: 'ribbon', wingFins: true, tailHighlight: '#fde047', shimmer: true }),
  fish_hoian_goby: mk('whiskers', ['#713f12', '#ca8a04', '#fef3c7', '#eab308', '#854d0e', '#fde68a', '#f59e0b', '#451a03'], 'spots', { barbels: true, tailType: 'fan' }),
  fish_silk_koi: mk('standard', ['#b91c1c', '#fff7ed', '#ffffff', '#f59e0b', '#dc2626', '#fde047', '#b91c1c', '#dc2626', '#fbbf24'], 'koi_calico', { barbels: true, tailType: 'forked', tailHighlight: '#f97316', shimmer: true }),
  fish_redtail_catfish: mk('whiskers', ['#1c1917', '#57534e', '#fef3c7', '#dc2626', '#7f1d1d', '#fca5a5', '#f59e0b', '#292524', '#ef4444'], 'spots', { barbels: true, tailType: 'forked', tailHighlight: '#ef4444', shimmer: true }),
  fish_imperial_arowana: mk('mythic_dragon', ['#78350f', '#f59e0b', '#fef9c3', '#dc2626', '#991b1b', '#fde047', '#ef4444', '#fef08a', '#f59e0b'], 'gold_armor', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#facc15', shimmer: true }),

  // =========================================================================
  // 🎋 VÙNG 12: RỪNG TRÚC SƯƠNG MÙ — CỔ TRẤN HOA ĐĂNG VEN SÔNG (5 loài)
  // =========================================================================
  fish_bamboo_loach: mk('elongated', ['#14532d', '#4ade80', '#ecfdf5', '#86efac', '#15803d', '#d9f99d', '#eab308', '#166534'], 'stripes', { barbels: true, tailType: 'fan' }),
  fish_jade_dace: mk('standard', ['#0f766e', '#99f6e4', '#f8fafc', '#5eead4', '#0d9488', '#ffffff', '#10b981', '#ccfbf1', '#2dd4bf'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_mist_perch: mk('predator', ['#134e4a', '#34d399', '#f0fdfa', '#6ee7b7', '#065f46', '#ccfbf1', '#38bdf8', '#064e3b', '#34d399'], 'stripes', { tailType: 'crescent', dorsalSpines: true, shimmer: true }),
  fish_emerald_gar: mk('elongated', ['#052e16', '#059669', '#d1fae5', '#10b981', '#064e3b', '#fde047', '#facc15', '#022c22', '#10b981'], 'spots', { tailType: 'fan', dorsalSpines: true, shimmer: true }),
  fish_bamboo_dragon: mk('mythic_dragon', ['#064e3b', '#10b981', '#ecfdf5', '#34d399', '#047857', '#a7f3d0', '#fde047', '#6ee7b7', '#10b981'], 'glow_lines', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#6ee7b7', shimmer: true }),

  // =========================================================================
  // ⛩️ VÙNG 13: VỊNH CHÙA CẦU CỔ KÍNH — CỔ TRẤN HOA ĐĂNG VEN SÔNG (5 loài)
  // =========================================================================
  fish_vermilion_rasbora: mk('standard', ['#7f1d1d', '#f43f5e', '#ffe4e6', '#fb7185', '#9f1239', '#fde047', '#facc15', '#fde047', '#f43f5e'], 'glow_lines', { tailType: 'forked', tailHighlight: '#e11d48', shimmer: true }),
  fish_temple_koi_tancho: mk('standard', ['#f8fafc', '#ffffff', '#fff1f2', '#ffe4e6', '#e11d48', '#dc2626', '#dc2626', '#dc2626', '#fb7185'], 'koi_calico', { barbels: true, tailType: 'forked', tailHighlight: '#f43f5e', shimmer: true }),
  fish_lotus_discus: mk('deep', ['#881337', '#e11d48', '#ffedd5', '#f59e0b', '#be123c', '#fde047', '#facc15', '#fde047', '#f43f5e'], 'stripes', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_golden_sturgeon_river: mk('sturgeon', ['#713f12', '#d97706', '#fef9c3', '#f59e0b', '#92400e', '#fef08a', '#ef4444', '#fde047', '#f59e0b'], 'gold_armor', { barbels: true, shimmer: true }),
  fish_lantern_phoenix: mk('mythic_dragon', ['#881337', '#f43f5e', '#fff7ed', '#fb923c', '#be123c', '#fde047', '#facc15', '#fef08a', '#f43f5e'], 'flame', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#fde047', shimmer: true }),

  // =========================================================================
  // 🌕 VÙNG 14: NGUYỆT HỒ THÁC NGỌC — CỔ TRẤN HOA ĐĂNG VEN SÔNG (5 loài)
  // =========================================================================
  fish_silver_moonfish: mk('deep', ['#334155', '#cbd5e1', '#ffffff', '#e0e7ff', '#6366f1', '#ffffff', '#818cf8', '#e2e8f0', '#a5b4fc'], 'scales', { tailType: 'crescent', wingFins: true, shimmer: true }),
  fish_jade_eel: mk('elongated', ['#0f766e', '#2dd4bf', '#ecfeff', '#67e8f9', '#0e7490', '#a5f3fc', '#fde047', '#a5f3fc', '#2dd4bf'], 'glow_lines', { tailType: 'ribbon', shimmer: true }),
  fish_celestial_koi: mk('exotic', ['#1e1b4b', '#4f46e5', '#e0e7ff', '#818cf8', '#3730a3', '#fde047', '#67e8f9', '#fef08a', '#818cf8'], 'spots', { barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#c7d2fe', shimmer: true }),
  fish_spirit_turtle_jade: mk('turtle_fish', ['#0f766e', '#14b8a6', '#f0fdfa', '#5eead4', '#0d9488', '#fef08a', '#38bdf8', '#a7f3d0', '#2dd4bf'], 'gold_armor', { barbels: true, horns: true, shimmer: true }),
  fish_moon_kirin: mk('mythic_dragon', ['#312e81', '#818cf8', '#f8fafc', '#e0e7ff', '#4f46e5', '#fef08a', '#67e8f9', '#c7d2fe', '#818cf8'], 'glow_lines', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#e0e7ff', shimmer: true }),

  // =========================================================================
  // 🌌 VÙNG 15: BẾN CỰC QUANG BẮC ÂU — VỊNH CỰC QUANG BẮC CỰC (5 loài)
  // =========================================================================
  fish_arctic_char_fjord: mk('standard', ['#0f3d4c', '#2a7b88', '#fb923c', '#f97316', '#0e7490', '#bae6fd', '#fde047', '#fed7aa', '#38bdf8'], 'spots', { tailType: 'forked', adiposeFin: true, shimmer: true }),
  fish_polar_cod_fjord: mk('standard', ['#1e3a5f', '#6497b1', '#f0f9ff', '#93c5fd', '#334155', '#e0f2fe', '#7dd3fc', '#bae6fd', '#38bdf8'], 'scales', { tailType: 'fan', shimmer: true }),
  fish_aurora_trout: mk('standard', ['#064e3b', '#10b981', '#e0e7ff', '#a78bfa', '#059669', '#6ee7b7', '#34d399', '#34d399', '#34d399'], 'glow_lines', { tailType: 'forked', adiposeFin: true, tailHighlight: '#34d399', shimmer: true }),
  fish_glacial_halibut: mk('flat', ['#1e3a5f', '#38bdf8', '#f0f9ff', '#7dd3fc', '#0369a1', '#e0f2fe', '#bae6fd', '#ffffff', '#38bdf8'], 'spots', { tailType: 'fan', wingFins: true, shimmer: true }),
  fish_aurora_narwhal: mk('whale', ['#0f766e', '#34d399', '#f5f3ff', '#a78bfa', '#0d9488', '#6ee7b7', '#c4b5fd', '#c4b5fd', '#34d399'], 'glow_lines', { bill: true, tailHighlight: '#a78bfa', shimmer: true }),

  // =========================================================================
  // 🛡️ VÙNG 16: VỊNH CHIẾN THUYỀN VIKING — VỊNH CỰC QUANG BẮC CỰC (5 loài)
  // =========================================================================
  fish_fjord_herring: mk('standard', ['#1e3a8a', '#7dd3fc', '#ffffff', '#bae6fd', '#1d4ed8', '#e0f2fe', '#38bdf8', '#f1f5f9', '#7dd3fc'], 'scales', { tailType: 'forked', shimmer: true }),
  fish_nordic_wolffish: mk('elongated', ['#0f172a', '#335c81', '#cbd5e1', '#38bdf8', '#1e293b', '#7dd3fc', '#38bdf8', '#0c4a6e', '#38bdf8'], 'stripes', { tailType: 'fan', dorsalSpines: true, shimmer: true }),
  fish_valkyrie_salmon: mk('standard', ['#172554', '#0284c7', '#fef9c3', '#38bdf8', '#ca8a04', '#fde047', '#67e8f9', '#bae6fd', '#38bdf8'], 'scales', { tailType: 'forked', adiposeFin: true, tailHighlight: '#fde047', shimmer: true }),
  fish_ice_shark: mk('predator', ['#0c2d48', '#2e6f95', '#e0f2fe', '#38bdf8', '#075985', '#bae6fd', '#67e8f9', '#e0f2fe', '#38bdf8'], 'stripes', { tailType: 'crescent', dorsalSpines: true, shimmer: true }),
  fish_frost_kraken: mk('angler', ['#0c1938', '#0369a1', '#082f49', '#38bdf8', '#1e3a8a', '#bae6fd', '#67e8f9', '#a5f3fc', '#38bdf8'], 'glow_lines', { lantern: true, dorsalSpines: true, tailType: 'ribbon', tailHighlight: '#7dd3fc', shimmer: true }),

  // =========================================================================
  // ♨️ VÙNG 17: ĐẢO SUỐI NÓNG ONSEN TUYẾT — VỊNH CỰC QUANG BẮC CỰC (5 loài)
  // =========================================================================
  fish_steam_minnow: mk('standard', ['#c2410c', '#fb923c', '#fff7ed', '#fdba74', '#9a3412', '#fef3c7', '#f59e0b', '#fed7aa', '#fb923c'], 'scales', { tailType: 'forked', tailHighlight: '#f97316', shimmer: true }),
  fish_thermal_koi: mk('standard', ['#ea580c', '#fff7ed', '#ffffff', '#fb923c', '#0d9488', '#fde047', '#ea580c', '#f97316', '#fb923c'], 'koi_calico', { barbels: true, tailType: 'forked', tailHighlight: '#fb923c', shimmer: true }),
  fish_snow_lotus_carp: mk('exotic', ['#f472b6', '#fff1f2', '#ffffff', '#fb923c', '#e11d48', '#fef08a', '#f97316', '#fda4af', '#fb923c'], 'spots', { barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#fda4af', shimmer: true }),
  fish_amber_sturgeon: mk('sturgeon', ['#7c2d12', '#d97706', '#fef3c7', '#fb923c', '#9a3412', '#fde047', '#f97316', '#fdba74', '#f59e0b'], 'gold_armor', { barbels: true, tailHighlight: '#fb923c', shimmer: true }),
  fish_onsen_phoenix_koi: mk('mythic_dragon', ['#9a3412', '#fb923c', '#fff7ed', '#fde047', '#ea580c', '#5eead4', '#facc15', '#fef08a', '#fb923c'], 'flame', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#fde047', shimmer: true }),

  // =========================================================================
  // 🧊 VÙNG 18: VỰC THẲM SÔNG BĂNG VĨNH CỬU — VỊNH CỰC QUANG BẮC CỰC (5 loài)
  // =========================================================================
  fish_crystal_icefish: mk('crystal', ['#0369a1', '#67e8f9', '#f8fafc', '#c4b5fd', '#0284c7', '#ffffff', '#a5f3fc', '#e0f2fe', '#67e8f9'], 'frost', { wingFins: true, shimmer: true }),
  fish_glacial_beluga_pup: mk('whale', ['#7dd3fc', '#f0f9ff', '#ffffff', '#bae6fd', '#38bdf8', '#e0f2fe', '#0284c7', '#e0f2fe', '#7dd3fc'], 'frost', { shimmer: true }),
  fish_nebula_angler: mk('angler', ['#1e1033', '#4c1d95', '#0f172a', '#a78bfa', '#3b0764', '#34d399', '#6ee7b7', '#c4b5fd', '#a78bfa'], 'glow_lines', { lantern: true, dorsalSpines: true, tailType: 'fan', tailHighlight: '#34d399', shimmer: true }),
  fish_arctic_oarfish: mk('elongated', ['#1e293b', '#cbd5e1', '#f8fafc', '#34d399', '#6d28d9', '#a78bfa', '#6ee7b7', '#34d399', '#34d399'], 'glow_lines', { tailType: 'ribbon', dorsalSpines: true, tailHighlight: '#a78bfa', shimmer: true }),
  fish_celestial_whale: mk('whale', ['#1e1b4b', '#5b21b6', '#a7f3d0', '#34d399', '#7c3aed', '#fde047', '#6ee7b7', '#6ee7b7', '#a78bfa'], 'glow_lines', { tailHighlight: '#a78bfa', shimmer: true }),

  // =========================================================================
  // 🌅 VÙNG 19: BIỂN GƯƠNG HOÀNG HÔN — ĐẢO ẢO ẢNH HOÀNG HÔN (6 loài độc quyền)
  // =========================================================================
  fish_amber_chromis: mk('exotic', ['#b45309', '#f59e0b', '#fef3c7', '#fb923c', '#9a3412', '#fde047', '#dc2626', '#fde68a', '#fb923c'], 'scales', { tailType: 'forked', wingFins: true, shimmer: true }),
  fish_rose_butterfly: mk('exotic', ['#9d174d', '#fb7185', '#fff1f2', '#f472b6', '#be123c', '#fde047', '#f59e0b', '#fecdd3', '#fda4af'], 'stripes', { tailType: 'fan', wingFins: true, tailHighlight: '#fde047', shimmer: true }),
  fish_mirror_carp: mk('standard', ['#92400e', '#fbbf24', '#fffbeb', '#fde047', '#b45309', '#ffffff', '#ea580c', '#fef9c3', '#facc15'], 'gold_armor', { barbels: true, tailType: 'forked', tailHighlight: '#fef08a', shimmer: true }),
  fish_coral_dancer: mk('exotic', ['#be123c', '#fb7185', '#ffedd5', '#fda4af', '#e11d48', '#fef08a', '#fb923c', '#fecdd3', '#f43f5e'], 'glow_lines', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, tailHighlight: '#fb923c', shimmer: true }),
  fish_horizon_sailfish: mk('swordfish', ['#7f1d1d', '#ea580c', '#ffedd5', '#f43f5e', '#9a3412', '#fde047', '#facc15', '#fb923c', '#f97316'], 'flame', { bill: true, tailHighlight: '#fde047', shimmer: true }),
  fish_mirage_phoenix_ray: mk('flat', ['#881337', '#f43f5e', '#fef3c7', '#fb923c', '#be123c', '#fef08a', '#fde047', '#fde047', '#fb7185'], 'flame', { tailType: 'whip', wingFins: true, tailHighlight: '#fde047', shimmer: true }),

  // =========================================================================
  // ☀️ VÙNG 20: CỔNG MẶT TRỜI CHÌM — ĐẢO ẢO ẢNH HOÀNG HÔN (6 loài độc quyền)
  // =========================================================================
  fish_sunbeam_tetra: mk('standard', ['#78350f', '#f59e0b', '#fef9c3', '#fde047', '#b45309', '#ffffff', '#fbbf24', '#fef08a', '#fde047'], 'glow_lines', { tailType: 'forked', tailHighlight: '#fb923c', shimmer: true }),
  fish_gilded_seahorse: mk('exotic', ['#92400e', '#f59e0b', '#fffbeb', '#fda4af', '#b45309', '#fef08a', '#f43f5e', '#fde047', '#fbbf24'], 'gold_armor', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, shimmer: true }),
  fish_eclipse_snapper: mk('deep', ['#1c1917', '#991b1b', '#fed7aa', '#f97316', '#450a0a', '#fde047', '#facc15', '#18181b', '#fb923c'], 'flame', { tailType: 'forked', dorsalSpines: true, tailHighlight: '#facc15', shimmer: true }),
  fish_solstice_angelfish: mk('deep', ['#9a3412', '#fbbf24', '#fffbeb', '#fde047', '#ea580c', '#ffffff', '#f59e0b', '#fb923c', '#fde047'], 'gold_armor', { tailType: 'ribbon', wingFins: true, tailHighlight: '#fb7185', shimmer: true }),
  fish_sundial_arowana: mk('mythic_dragon', ['#78350f', '#eab308', '#fefce8', '#fb923c', '#a16207', '#ffffff', '#dc2626', '#fef08a', '#facc15'], 'gold_armor', { barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#fde047', shimmer: true }),
  fish_solar_eclipse_dragon: mk('mythic_dragon', ['#1c1018', '#ea580c', '#fef9c3', '#fde047', '#b91c1c', '#ffffff', '#fef08a', '#facc15', '#fb923c'], 'flame', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#fde047', shimmer: true }),

  // =========================================================================
  // 🌠 VÙNG 21: BẾN THIÊN HÀ TRÔI — ĐẦM TINH VÂN SAO BĂNG (6 loài độc quyền)
  // =========================================================================
  fish_stardust_minnow: mk('standard', ['#1e1b4b', '#38bdf8', '#ecfeff', '#67e8f9', '#312e81', '#fef08a', '#a5f3fc', '#67e8f9', '#38bdf8'], 'glow_lines', { tailType: 'forked', tailHighlight: '#e879f9', shimmer: true }),
  fish_indigo_goby: mk('whiskers', ['#1e1042', '#4f46e5', '#e0e7ff', '#818cf8', '#312e81', '#f5f3ff', '#67e8f9', '#ffffff', '#818cf8'], 'spots', { barbels: true, tailType: 'fan', shimmer: true }),
  fish_comet_beta: mk('exotic', ['#0f172a', '#06b6d4', '#fdf4ff', '#e879f9', '#0e7490', '#67e8f9', '#38bdf8', '#f0abfc', '#22d3ee'], 'glow_lines', { tailType: 'ribbon', wingFins: true, dorsalSpines: true, tailHighlight: '#67e8f9', shimmer: true }),
  fish_pulsar_jelly: mk('crystal', ['#3b0764', '#c084fc', '#ecfeff', '#22d3ee', '#7e22ce', '#f5d0fe', '#67e8f9', '#22d3ee', '#e879f9'], 'glow_lines', { wingFins: true, tailHighlight: '#22d3ee', shimmer: true }),
  fish_zodiac_sturgeon: mk('sturgeon', ['#172554', '#4338ca', '#e0e7ff', '#38bdf8', '#312e81', '#fde047', '#67e8f9', '#fef08a', '#818cf8'], 'frost', { barbels: true, tailHighlight: '#fde047', shimmer: true }),
  fish_astral_kitsune_koi: mk('mythic_dragon', ['#312e81', '#f5f3ff', '#ffffff', '#c084fc', '#4f46e5', '#67e8f9', '#e879f9', '#a78bfa', '#c084fc'], 'glow_lines', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, tailHighlight: '#67e8f9', shimmer: true }),

  // =========================================================================
  // 🌌 VÙNG 22: HỐ ĐEN PHA LÊ SAO BĂNG — ĐẦM TINH VÂN SAO BĂNG (6 loài độc quyền)
  // =========================================================================
  fish_meteor_dace: mk('crystal', ['#0f172a', '#1d4ed8', '#dbeafe', '#38bdf8', '#1e3a8a', '#bae6fd', '#67e8f9', '#93c5fd', '#38bdf8'], 'frost', { shimmer: true }),
  fish_eclipse_viperfish: mk('elongated', ['#09051a', '#3b0764', '#4c1d95', '#c084fc', '#1e1033', '#f0abfc', '#22d3ee', '#e879f9', '#a855f7'], 'glow_lines', { tailType: 'forked', dorsalSpines: true, electric: true, shimmer: true }),
  fish_quasar_lantern: mk('angler', ['#050314', '#1e1b4b', '#312e81', '#6366f1', '#0f172a', '#67e8f9', '#fde047', '#22d3ee', '#38bdf8'], 'glow_lines', { lantern: true, dorsalSpines: true, tailType: 'fan', tailHighlight: '#67e8f9', shimmer: true }),
  fish_crystal_manta: mk('flat', ['#064e3b', '#6d28d9', '#ecfeff', '#2dd4bf', '#4c1d95', '#f0abfc', '#67e8f9', '#5eead4', '#a855f7'], 'frost', { tailType: 'whip', wingFins: true, tailHighlight: '#2dd4bf', shimmer: true }),
  fish_supernova_oarfish: mk('elongated', ['#1e1b4b', '#e0e7ff', '#ffffff', '#f43f5e', '#7c3aed', '#fde047', '#22d3ee', '#fbbf24', '#ec4899'], 'flame', { tailType: 'ribbon', dorsalSpines: true, electric: true, tailHighlight: '#fde047', shimmer: true }),
  fish_void_star_leviathan: mk('mythic_dragon', ['#050214', '#4c1d95', '#67e8f9', '#e879f9', '#1e1b4b', '#fef08a', '#22d3ee', '#38bdf8', '#c084fc'], 'glow_lines', { horns: true, barbels: true, tailType: 'ribbon', wingFins: true, electric: true, tailHighlight: '#22d3ee', shimmer: true }),
};

/** Hàm băm tất định theo mã loài để tạo nét biến tấu vi mô (vây, vảy, bóng nước) */
function speciesSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Tạo spec khi một loài cá chưa có cấu hình riêng hoặc tra cứu theo từ khóa */
export function getFishArtSpec(fish: { id: string; name?: string; rarity?: any; season?: string; [key: string]: any }): FishVisualSpec {
  if (FISH_ART_REGISTRY[fish.id]) return FISH_ART_REGISTRY[fish.id];

  const rar = fish.rarity ?? 'common';
  const name = (fish.name ?? '').toLowerCase();
  const id = fish.id ?? '';

  let shape: FishBodyShape = 'standard';
  if (name.includes('đầu búa') || id.includes('hammer')) shape = 'hammerhead';
  else if (name.includes('cá voi') || name.includes('hổ kình') || name.includes('linh kình') || id.includes('whale') || id.includes('orca')) shape = 'whale';
  else if (name.includes('tầm') || id.includes('sturgeon')) shape = 'sturgeon';
  else if (name.includes('pha lê') || name.includes('băng tinh') || name.includes('lưu ly') || id.includes('crystal')) shape = 'crystal';
  else if (name.includes('rùa') || name.includes('quy ngư') || id.includes('turtle')) shape = 'turtle_fish';
  else if (name.includes('buồm') || name.includes('kiếm') || id.includes('sailfish') || id.includes('sword')) shape = 'swordfish';
  else if (name.includes('đuối') || name.includes('bơn') || id.includes('ray') || id.includes('manta') || id.includes('flounder')) shape = 'flat';
  else if (name.includes('lồng đèn') || name.includes('quỷ') || name.includes('bồ nông') || id.includes('angler') || id.includes('gulper')) shape = 'angler';
  else if (name.includes('nóc') || id.includes('puffer')) shape = 'puffer';
  else if (name.includes('rồng') || name.includes('long') || name.includes('leviathan') || name.includes('kỳ lân') || name.includes('thần ngư') || name.includes('bá vương')) shape = 'mythic_dragon';
  else if (name.includes('lóc') || name.includes('chình') || name.includes('lươn') || name.includes('nhồng') || name.includes('chạch') || name.includes('hải tượng') || name.includes('măng')) shape = 'elongated';
  else if (name.includes('trê') || name.includes('lăng') || name.includes('ngạnh') || name.includes('tra') || name.includes('bống')) shape = 'whiskers';
  else if (name.includes('đĩa') || name.includes('mặt trăng') || name.includes('sặc') || name.includes('tiên') || name.includes('rô phi') || name.includes('tráp') || name.includes('tai tượng') || name.includes('răng đao')) shape = 'deep';
  else if (name.includes('hề') || name.includes('sư tử') || name.includes('bướm') || name.includes('betta') || name.includes('chuồn') || name.includes('bảy màu')) shape = 'exotic';
  else if (name.includes('mập') || name.includes('ngừ')) shape = 'predator';

  if (rar === 'mythic') {
    return mk(shape, ['#831843', '#f43f5e', '#fef2f2', '#fbbf24', '#e11d48', '#fde047', '#dc2626', '#fde047', '#fb7185'], 'gold_armor', { barbels: true, horns: true, wingFins: true, shimmer: true, tailType: 'ribbon' });
  }
  if (rar === 'legendary') {
    return mk(shape, ['#92400e', '#f59e0b', '#fffbeb', '#fde047', '#d97706', '#ffffff', '#ea580c', '#fef08a', '#f59e0b'], 'scales', { barbels: true, wingFins: true, shimmer: true, tailType: 'forked' });
  }
  if (rar === 'epic') {
    return mk(shape, ['#4c1d95', '#7c3aed', '#faf5ff', '#a78bfa', '#6d28d9', '#e9d5ff', '#c084fc', '#ddd6fe', '#8b5cf6'], 'glow_lines', { wingFins: true, shimmer: true, tailType: 'ribbon' });
  }
  if (rar === 'rare') {
    return mk(shape, ['#0369a1', '#0284c7', '#f0f9ff', '#38bdf8', '#075985', '#e0f2fe', '#38bdf8', '#bae6fd'], 'spots', { tailType: 'forked', shimmer: true });
  }
  return mk(shape, ['#3f3f46', '#71717a', '#f4f4f5', '#a1a1aa', '#52525b', '#cbd5e1', '#eab308', '#d4d4d8'], 'scales', { tailType: 'fan' });
}

interface FishVisualProps {
  fish: { id: string; name?: string; rarity?: FishRarity; season?: string; [key: string]: any };
  size?: number;
  width?: number | string;
  height?: number | string;
  animated?: boolean;
  uncaught?: boolean;
  silhouette?: boolean;
  caught?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Component hiển thị mỹ thuật cá vector SVG sống động, sắc nét cho toàn bộ 182 loài:
 * - 16 hình thái sinh học chuẩn xác + biến tấu vi mô theo mã loài
 * - Độ bóng ướt ánh kim (wet sheen), vây rung nhẹ, bọt nước & hào quang lấp lánh
 * - Chế độ chưa bắt (uncaught/silhouette) hiển thị đúng bóng dáng thật của loài đó!
 */
export const FishVisual = React.memo(function FishVisual({
  fish,
  size,
  width,
  height,
  animated = false,
  uncaught = false,
  silhouette = false,
  caught,
  className = '',
  style = {},
}: FishVisualProps) {
  const baseSpec = getFishArtSpec(fish);
  const isSil = uncaught || silhouette || caught === false;
  const w = width ?? size ?? 80;
  const h = height ?? (typeof w === 'number' ? Math.round(w * 0.62) : 'auto');
  const uid = React.useId().replace(/:/g, '');
  const seed = speciesSeed(fish.id || 'fish');

  const silColors: FishVisualSpec['colors'] = {
    back: '#0b2d3f',
    mid: '#124159',
    belly: '#08202e',
    fin: '#0f364b',
    finRay: '#092434',
    accent: 'rgba(45, 212, 191, 0.45)',
    eye: '#14536e',
    patternColor: 'rgba(45, 212, 191, 0.14)',
    glow: undefined,
  };

  const { shape, pattern, features } = baseSpec;
  const colors = isSil ? silColors : baseSpec.colors;
  const rar = fish.rarity ?? 'common';
  const mutId = !isSil && fish.mutation && FISH_MUTATIONS[fish.mutation as FishMutationId]
    ? (fish.mutation as FishMutationId)
    : undefined;
  const mutDef = mutId ? FISH_MUTATIONS[mutId] : undefined;
  const isSparkly = !isSil && (Boolean(mutDef) || features?.shimmer || rar === 'rare' || rar === 'epic' || rar === 'legendary' || rar === 'mythic');

  // Biến tấu vi mô tất định theo mã loài (kích cỡ vây lưng, góc phản quang, nhịp bơi)
  const swimDur = `${(2.4 + (seed % 9) * 0.14).toFixed(2)}s`;
  const sparkleX1 = 56 + (seed % 24);
  const sparkleY1 = 30 + ((seed >> 3) % 16);
  const sparkleX2 = 90 + ((seed >> 5) % 24);
  const sparkleY2 = 28 + ((seed >> 7) % 18);

  const gradId = `grad_${uid}`;
  const finGradId = `fin_grad_${uid}`;
  const tailGradId = `tail_grad_${uid}`;
  const patternId = `pat_${uid}`;
  const organGradId = `organ_${uid}`;
  const sheenId = `sheen_${uid}`;

  const renderEye = (cx: number, cy: number, r = 4.0) => {
    if (isSil) {
      return <circle cx={cx} cy={cy} r={r * 0.55} fill="#2dd4bf" opacity="0.28" />;
    }
    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke={colors.eye} strokeWidth="1.2" />
        <circle cx={cx} cy={cy} r={r * 0.66} fill={colors.eye} />
        <circle cx={cx + r * 0.12} cy={cy} r={r * 0.4} fill="#09090b" />
        <circle cx={cx - r * 0.22} cy={cy - r * 0.24} r={r * 0.24} fill="#ffffff" />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 160 100"
      width={w}
      height={h}
      className={`fish-visual ${isSil ? 'uncaught' : animated ? 'animated-swim' : ''} ${className}`}
      style={{
        ...style,
        filter: isSil
          ? 'drop-shadow(0 2px 6px rgba(6, 182, 212, 0.25))'
          : mutDef
          ? `drop-shadow(0 0 10px ${mutDef.color}) drop-shadow(0 0 5px ${mutDef.glow}) drop-shadow(0 2px 4px rgba(0,0,0,0.45))`
          : colors.glow
          ? `drop-shadow(0 0 8px ${colors.glow}) drop-shadow(0 2px 4px rgba(0,0,0,0.45))`
          : 'drop-shadow(0 2px 4px rgba(0,0,0,0.35))',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={colors.back} />
          <stop offset="48%" stopColor={colors.mid} />
          <stop offset="100%" stopColor={colors.belly} />
        </linearGradient>

        <linearGradient id={finGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={colors.fin} stopOpacity="0.95" />
          <stop offset="100%" stopColor={colors.finRay ?? colors.fin} stopOpacity="0.76" />
        </linearGradient>

        <linearGradient id={tailGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isSil ? colors.fin : (features?.tailHighlight ?? colors.fin)} stopOpacity="0.96" />
          <stop offset="100%" stopColor={colors.finRay ?? colors.fin} stopOpacity="0.82" />
        </linearGradient>

        <linearGradient id={sheenId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#ffffff" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={organGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="60%" stopColor={colors.glow ?? '#38bdf8'} stopOpacity="0.7" />
          <stop offset="100%" stopColor={colors.mid} stopOpacity="0" />
        </radialGradient>

        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M 0,4 Q 4,8 8,4 Q 4,0 0,4" fill="none" stroke={colors.patternColor ?? 'rgba(255,255,255,0.22)'} strokeWidth="0.8" />
        </pattern>
      </defs>

      {/* ==============================================================
          1. HAMMERHEAD (Cá mập đầu búa)
          ============================================================== */}
      {shape === 'hammerhead' && (
        <g>
          <path d="M 64,30 L 78,8 C 82,18 84,26 88,31 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 38,44 L 43,38 L 46,46 Z" fill={`url(#${finGradId})`} />
          <path d="M 54,58 L 46,68 L 58,62 Z" fill={`url(#${finGradId})`} />
          <path d="M 96,56 L 82,76 L 104,62 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 25,50 L 5,12 C 15,44 14,50 6,76 L 16,58 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path
            d="M 25,50 C 45,30 85,28 114,36 C 117,26 122,18 132,18 C 140,18 144,22 144,30 C 141,38 139,48 139,50 C 139,52 141,62 144,70 C 144,78 140,82 132,82 C 122,82 117,74 114,64 C 85,72 45,70 25,50 Z"
            fill={`url(#${gradId})`}
            stroke={colors.accent ?? 'rgba(0,0,0,0.3)'}
            strokeWidth="1.2"
          />
          {!isSil && (
            <>
              <path d="M 42,40 C 66,30 96,30 116,38 C 96,38 68,38 42,40 Z" fill={`url(#${sheenId})`} />
              <path d="M 36,53 C 68,70 98,68 114,64 C 117,74 122,82 132,82 C 140,82 144,78 144,70 C 141,62 139,52 139,50 C 120,54 80,60 36,53 Z" fill={colors.belly} opacity="0.5" />
              <g stroke={colors.accent ?? 'rgba(0,0,0,0.35)'} strokeWidth="1.2" strokeLinecap="round">
                <line x1="98" y1="44" x2="97" y2="56" />
                <line x1="102" y1="44" x2="101" y2="56" />
                <line x1="106" y1="45" x2="105" y2="55" />
                <line x1="110" y1="46" x2="109" y2="54" />
              </g>
              {pattern === 'frost' && (
                <g stroke="#ffffff" strokeWidth="1.2" opacity="0.85">
                  <line x1="72" y1="36" x2="82" y2="36" />
                  <line x1="77" y1="31" x2="77" y2="41" />
                  <line x1="126" y1="38" x2="134" y2="38" />
                  <line x1="130" y1="34" x2="130" y2="42" />
                </g>
              )}
            </>
          )}
          {renderEye(136, 27, 3.1)}
          {renderEye(136, 73, 3.1)}
        </g>
      )}

      {/* ==============================================================
          2. WHALE (Cá voi trắng Beluga / Cá hổ kình Orca)
          ============================================================== */}
      {shape === 'whale' && (
        <g>
          {!isSil && (
            <g stroke={colors.accent ?? '#38bdf8'} strokeWidth="1.5" fill="none" opacity="0.85" strokeLinecap="round">
              <path d="M 115,25 Q 112,12 104,8" />
              <path d="M 116,25 Q 118,10 122,5" />
              <path d="M 117,25 Q 124,14 132,10" />
              <circle cx="103" cy="7" r="1.5" fill={colors.accent ?? '#38bdf8'} stroke="none" />
              <circle cx="122" cy="4" r="1.8" fill={colors.accent ?? '#38bdf8'} stroke="none" />
              <circle cx="133" cy="9" r="1.5" fill={colors.accent ?? '#38bdf8'} stroke="none" />
            </g>
          )}
          <path d="M 28,50 C 18,48 8,28 3,26 C 7,42 16,48 18,50 C 16,52 7,58 3,74 C 8,72 18,52 28,50 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.2" />
          {features?.isOrca && <path d="M 72,26 L 82,6 C 86,16 88,24 92,27 Z" fill={isSil ? colors.fin : '#09090b'} stroke={colors.accent ?? '#ffffff'} strokeWidth="0.8" />}
          <path d="M 28,50 C 48,28 85,24 115,26 C 128,26 148,32 148,50 C 148,62 136,72 118,74 C 85,78 48,72 28,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.25)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 46,37 C 75,26 112,26 138,38 C 110,36 74,36 46,37 Z" fill={`url(#${sheenId})`} />
              <g stroke={colors.accent ?? 'rgba(0,0,0,0.2)'} strokeWidth="1.2" fill="none" opacity="0.6" strokeLinecap="round">
                <path d="M 116,66 C 102,70 85,70 72,67" />
                <path d="M 120,62 C 106,66 90,66 78,63" />
                <path d="M 124,58 C 112,62 95,62 84,59" />
              </g>
              <path d="M 38,55 C 65,74 95,74 118,74 C 136,72 146,62 144,54 C 125,58 95,62 38,55 Z" fill={colors.belly} opacity="0.6" />
              <path d="M 146,52 C 138,55 130,55 122,52" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="1.4" strokeLinecap="round" />
              {features?.isOrca && <ellipse cx="118" cy="40" rx="6" ry="3.5" transform="rotate(-15 118 40)" fill="#ffffff" />}
              {pattern === 'glow_lines' && (
                <g>
                  <path d="M 38,48 Q 66,34 94,45 Q 116,52 136,42" fill="none" stroke={colors.patternColor ?? '#6ee7b7'} strokeWidth="2.4" opacity="0.88" strokeLinecap="round" />
                  <circle cx="58" cy="39" r="1.7" fill="#ffffff" opacity="0.92" />
                  <circle cx="76" cy="34" r="2.1" fill={colors.accent ?? '#fde047'} opacity="0.9" />
                  <circle cx="96" cy="37" r="1.6" fill="#ffffff" opacity="0.9" />
                  <circle cx="112" cy="42" r="1.4" fill={colors.accent ?? '#fde047'} opacity="0.85" />
                  <circle cx="68" cy="52" r="1.3" fill="#ffffff" opacity="0.75" />
                </g>
              )}
            </>
          )}
          {features?.bill && (
            <g>
              <polygon
                points="141,42 160,34 143,47"
                fill={isSil ? colors.fin : (colors.accent ?? '#e0f2fe')}
                stroke={isSil ? colors.accent : '#ffffff'}
                strokeWidth="0.9"
              />
              {!isSil && (
                <g stroke={colors.fin} strokeWidth="0.9" opacity="0.75" strokeLinecap="round">
                  <line x1="146" y1="41" x2="147" y2="45" />
                  <line x1="150" y1="39" x2="151" y2="42" />
                  <line x1="154" y1="37" x2="155" y2="39" />
                </g>
              )}
            </g>
          )}
          <path d="M 94,56 C 82,72 70,84 80,86 C 88,86 96,74 104,60 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          {renderEye(128, 46, 3.0)}
        </g>
      )}

      {/* ==============================================================
          3. STURGEON (Cá tầm gai cổ đại / Cá tầm sông băng)
          ============================================================== */}
      {shape === 'sturgeon' && (
        <g>
          <path d="M 25,50 L 5,14 C 14,44 14,50 8,72 L 17,56 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.2" />
          <path d="M 40,40 L 46,26 L 54,38 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 44,60 L 38,70 L 50,64 Z" fill={`url(#${finGradId})`} />
          <path d="M 95,58 L 80,74 L 102,64 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 25,50 C 45,34 85,32 118,34 C 130,36 142,38 150,42 C 144,48 135,52 124,54 C 95,68 55,68 25,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          <g fill={isSil ? colors.fin : (colors.accent ?? '#fbbf24')} stroke={isSil ? colors.accent : '#ffffff'} strokeWidth="0.7">
            <polygon points="50,33 55,25 60,33 55,36" />
            <polygon points="65,31 70,23 75,31 70,34" />
            <polygon points="80,31 85,23 90,31 85,34" />
            <polygon points="95,33 100,25 105,33 100,36" />
            <polygon points="110,34 114,28 118,34 114,37" />
          </g>
          {!isSil && (
            <>
              <g fill={colors.accent ?? '#fbbf24'} stroke="#ffffff" strokeWidth="0.6" opacity="0.88">
                <polygon points="46,49 51,45 56,49 51,53" />
                <polygon points="60,49 65,45 70,49 65,53" />
                <polygon points="74,49 79,45 84,49 79,53" />
                <polygon points="88,49 93,45 98,49 93,53" />
                <polygon points="102,49 107,45 112,49 107,53" />
                <polygon points="116,49 120,46 124,49 120,52" />
              </g>
              <g stroke={colors.accent ?? colors.fin} strokeWidth="1.4" strokeLinecap="round">
                <line x1="136" y1="49" x2="134" y2="60" />
                <line x1="133" y1="50" x2="130" y2="61" />
                <line x1="130" y1="51" x2="126" y2="62" />
                <line x1="127" y1="52" x2="123" y2="61" />
              </g>
            </>
          )}
          {renderEye(122, 42, 2.8)}
        </g>
      )}

      {/* ==============================================================
          4. CRYSTAL (Cá tuyết pha lê / Cá băng tinh / Cá lưu ly)
          ============================================================== */}
      {shape === 'crystal' && (
        <g>
          <path d="M 62,26 L 76,8 L 88,14 L 102,28 Z" fill={`url(#${finGradId})`} stroke={isSil ? colors.accent : '#ffffff'} strokeWidth="1" opacity="0.88" />
          <path d="M 25,50 L 5,20 L 14,50 L 5,80 Z" fill={`url(#${tailGradId})`} stroke={isSil ? colors.accent : '#ffffff'} strokeWidth="1" opacity="0.88" />
          <path d="M 86,56 L 74,78 L 94,62 Z" fill={`url(#${finGradId})`} stroke={isSil ? colors.accent : '#ffffff'} strokeWidth="1" opacity="0.88" />
          <path d="M 25,50 C 45,22 95,20 136,48 C 100,78 45,76 25,50 Z" fill={`url(#${gradId})`} stroke={isSil ? colors.accent : '#ffffff'} strokeWidth="1.5" opacity={isSil ? '0.95' : '0.84'} />
          {!isSil && (
            <>
              <path d="M 32,50 L 124,49" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.92" />
              <path d="M 32,50 L 124,49" stroke={colors.accent ?? '#38bdf8'} strokeWidth="1.2" strokeLinecap="round" />
              <g stroke="#ffffff" strokeWidth="1.2" fill="none" opacity="0.78" strokeLinecap="round">
                <path d="M 52,50 Q 48,38 44,32" />
                <path d="M 64,50 Q 60,36 54,28" />
                <path d="M 76,50 Q 72,34 66,26" />
                <path d="M 88,50 Q 84,36 78,28" />
                <path d="M 100,50 Q 96,38 90,32" />
                <path d="M 52,50 Q 48,62 44,68" />
                <path d="M 64,50 Q 60,64 54,72" />
                <path d="M 76,50 Q 72,66 66,74" />
                <path d="M 88,50 Q 84,64 78,72" />
                <path d="M 100,50 Q 96,62 90,68" />
              </g>
              <ellipse cx="108" cy="52" rx="7" ry="5" fill={`url(#${organGradId})`} />
              <g stroke="rgba(255,255,255,0.75)" strokeWidth="0.9" fill="none">
                <path d="M 70,26 L 85,38 L 105,32" />
                <path d="M 65,74 L 82,62 L 102,68" />
              </g>
            </>
          )}
          {renderEye(124, 45, 4.0)}
        </g>
      )}

      {/* ==============================================================
          5. MYTHIC DRAGON (Thần Ngư / Băng Long / Leviathan / Huyết Long)
          ============================================================== */}
      {shape === 'mythic_dragon' && (
        <g>
          <g>
            {animated && !isSil && (
              <animateTransform attributeName="transform" type="rotate" values="-4 24 50; 4 24 50; -4 24 50" dur={swimDur} repeatCount="indefinite" />
            )}
            <path d="M 18,50 C 8,20 -6,30 2,50 C -6,70 8,80 18,50 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.5" />
            <path d="M 16,46 C 4,16 -12,24 -4,42 C 4,50 12,50 16,46 Z" fill={`url(#${finGradId})`} opacity="0.82" />
            <path d="M 16,54 C 4,84 -12,76 -4,58 C 4,50 12,50 16,54 Z" fill={`url(#${finGradId})`} opacity="0.82" />
          </g>
          <path d="M 18,50 C 32,26 56,66 84,32 C 106,32 128,28 144,44 C 132,64 106,62 82,68 C 56,76 34,66 18,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.6" />
          {!isSil && pattern === 'gold_armor' && (
            <path d="M 18,50 C 32,26 56,66 84,32 C 106,32 128,28 144,44 C 132,64 106,62 82,68 C 56,76 34,66 18,50 Z" fill={`url(#${patternId})`} opacity="0.55" />
          )}
          {!isSil && pattern === 'flame' && (
            <path d="M 38,54 Q 56,42 74,52 Q 96,36 126,46" fill="none" stroke="#fef08a" strokeWidth="2.2" opacity="0.82" strokeLinecap="round" />
          )}
          {!isSil && pattern === 'glow_lines' && (
            <path d="M 32,52 C 54,40 76,58 102,42 C 116,38 128,44 138,46" fill="none" stroke={colors.patternColor ?? '#67e8f9'} strokeWidth="2" opacity="0.85" strokeLinecap="round" />
          )}
          <path d="M 52,44 L 58,30 L 64,40 L 72,24 L 80,34 L 88,18 L 96,30 L 104,20 L 112,32" fill="none" stroke={colors.accent ?? '#fbbf24'} strokeWidth="2" strokeLinecap="round" />
          <path d="M 94,52 C 84,68 70,82 82,85 C 92,85 102,70 106,54 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.2" />
          {features?.horns && (
            <g stroke={colors.accent ?? '#fbbf24'} strokeWidth="2.2" fill="none" strokeLinecap="round">
              <path d="M 124,32 Q 112,10 98,6 Q 106,16 114,24" />
              <path d="M 112,15 Q 102,12 94,14" />
            </g>
          )}
          <path d="M 136,50 Q 112,68 86,62 Q 68,58 52,64" fill="none" stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.8" strokeLinecap="round" />
          {renderEye(126, 40, 3.8)}
        </g>
      )}

      {/* ==============================================================
          6. SWORDFISH (Cá buồm / Cá kiếm / Cá cờ đại dương)
          ============================================================== */}
      {shape === 'swordfish' && (
        <g>
          <path d="M 52,32 C 64,4 96,2 118,28 L 115,32 C 95,12 68,14 52,32 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.4" />
          {!isSil && (
            <g stroke={colors.accent ?? '#ffffff'} strokeWidth="0.8" opacity="0.75">
              <line x1="62" y1="28" x2="62" y2="12" />
              <line x1="72" y1="26" x2="72" y2="7" />
              <line x1="82" y1="25" x2="82" y2="5" />
              <line x1="92" y1="26" x2="92" y2="7" />
              <line x1="102" y1="28" x2="102" y2="14" />
            </g>
          )}
          <path d="M 24,50 L 5,12 C 15,45 15,55 5,88 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.2" />
          <path d="M 24,50 C 45,30 85,28 134,48 C 85,72 45,70 24,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          {!isSil && <path d="M 42,40 C 70,30 100,32 124,44 C 98,38 70,38 42,40 Z" fill={`url(#${sheenId})`} />}
          <polygon points="134,48 160,50 134,52" fill={colors.back} stroke={colors.accent ?? '#ffffff'} strokeWidth="0.8" />
          <path d="M 94,56 L 82,78 L 102,62 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <line x1="88" y1="58" x2="72" y2="88" stroke={colors.accent ?? colors.fin} strokeWidth="1.4" strokeLinecap="round" />
          {renderEye(120, 46, 3.5)}
        </g>
      )}

      {/* ==============================================================
          7. ANGLER (Cá lồng đèn / Cá bồ nông đáy vực sâu)
          ============================================================== */}
      {shape === 'angler' && (
        <g>
          <path d="M 112,32 C 118,6 142,6 145,22" fill="none" stroke={isSil ? colors.accent : '#9ca3af'} strokeWidth="1.8" strokeLinecap="round" />
          {!isSil ? (
            <>
              <circle cx="145" cy="22" r="10" fill={colors.glow ?? '#38bdf8'} opacity="0.32">
                {animated && <animate attributeName="r" values="8;12;8" dur="1.8s" repeatCount="indefinite" />}
              </circle>
              <circle cx="145" cy="22" r="5" fill={colors.glow ?? '#38bdf8'} />
              <circle cx="145" cy="22" r="2.2" fill="#ffffff" />
            </>
          ) : (
            <circle cx="145" cy="22" r="4.5" fill={colors.fin} stroke={colors.accent} strokeWidth="1" />
          )}
          <path d="M 26,50 L 6,30 C 14,50 6,70 6,70 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 26,50 C 40,16 85,14 122,34 C 130,42 136,66 120,78 C 85,88 40,84 26,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.4)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 122,50 L 102,58" stroke="#09090b" strokeWidth="2" strokeLinecap="round" />
              <g stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round">
                <line x1="106" y1="56" x2="108" y2="62" />
                <line x1="112" y1="54" x2="114" y2="63" />
                <line x1="118" y1="52" x2="120" y2="64" />
                <line x1="104" y1="58" x2="106" y2="52" />
                <line x1="110" y1="60" x2="112" y2="51" />
                <line x1="116" y1="62" x2="118" y2="50" />
              </g>
            </>
          )}
          {renderEye(114, 38, 2.8)}
        </g>
      )}

      {/* ==============================================================
          8. FLAT (Cá đuối / Manta ray / Cá bơn)
          ============================================================== */}
      {shape === 'flat' && (
        <g>
          <path d="M 48,50 Q 24,50 4,49 L 3,50 L 4,51 Q 24,50 48,50" fill={colors.back} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          {!isSil && <polygon points="26,48 30,46 32,50 28,50" fill="#ffffff" />}
          <path d="M 48,50 C 68,16 102,14 132,48 C 136,50 136,50 132,52 C 102,86 68,84 48,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.4" />
          <path d="M 132,44 Q 144,40 142,47" fill="none" stroke={colors.accent ?? colors.fin} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 132,56 Q 144,60 142,53" fill="none" stroke={colors.accent ?? colors.fin} strokeWidth="2.2" strokeLinecap="round" />
          {!isSil && (
            <g fill={colors.patternColor ?? '#ffffff'} opacity="0.75">
              <circle cx="70" cy="40" r="2.2" />
              <circle cx="70" cy="60" r="2.2" />
              <circle cx="85" cy="32" r="2.8" />
              <circle cx="85" cy="68" r="2.8" />
              <circle cx="95" cy="45" r="2.5" />
              <circle cx="95" cy="55" r="2.5" />
              <circle cx="110" cy="50" r="3" />
            </g>
          )}
          {renderEye(118, 44, 2.5)}
          {renderEye(118, 56, 2.5)}
        </g>
      )}

      {/* ==============================================================
          9. TURTLE FISH (Xuân Thủy Linh Quy Ngư)
          ============================================================== */}
      {shape === 'turtle_fish' && (
        <g>
          <polygon points="35,50 20,50 32,54" fill={`url(#${tailGradId})`} />
          <path d="M 48,54 C 42,66 35,74 42,76 C 48,74 54,64 52,54 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="1" />
          <path d="M 95,54 C 92,72 82,86 90,88 C 98,86 106,72 104,56 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.2" />
          <path d="M 115,45 C 125,40 138,42 144,48 C 138,55 125,55 115,52 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.2" />
          <path d="M 136,52 Q 130,64 122,62" fill="none" stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 35,50 C 45,20 100,20 115,50 C 100,74 45,74 35,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? '#fbbf24'} strokeWidth="2" />
          {!isSil && (
            <g stroke={colors.accent ?? '#fbbf24'} strokeWidth="1.4" fill="none" opacity="0.85">
              <polygon points="65,36 75,30 85,36 85,48 75,54 65,48" />
              <polygon points="85,36 95,30 102,36 102,48 95,54 85,48" />
              <polygon points="48,38 58,32 65,36 65,48 58,52 48,46" />
            </g>
          )}
          {renderEye(132, 45, 2.8)}
        </g>
      )}

      {/* ==============================================================
          10. PUFFER (Cá bầu tròn dễ thương: Kim Ngân / Rô Béo / Thạch Liên)
          ============================================================== */}
      {shape === 'puffer' && (
        <g>
          <g>
            {animated && !isSil && (
              <animateTransform attributeName="transform" type="rotate" values="-6 38 50; 6 38 50; -6 38 50" dur={swimDur} repeatCount="indefinite" />
            )}
            <path d="M 38,50 L 14,34 C 22,50 14,66 14,66 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.1" />
          </g>
          <path d="M 52,24 C 60,11 76,12 82,22 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 52,76 C 60,88 74,86 78,78 Z" fill={`url(#${finGradId})`} />
          <ellipse cx="80" cy="50" rx="42" ry="31" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.3" />
          {!isSil && (
            <>
              <ellipse cx="80" cy="34" rx="28" ry="11" fill={`url(#${sheenId})`} />
              <ellipse cx="80" cy="59" rx="35" ry="19" fill={colors.belly} opacity="0.62" />
              {pattern === 'stripes' && (
                <g stroke={colors.patternColor ?? '#365314'} strokeWidth="2.4" opacity="0.6" strokeLinecap="round">
                  <line x1="58" y1="24" x2="60" y2="74" />
                  <line x1="74" y1="20" x2="76" y2="78" />
                  <line x1="90" y1="23" x2="92" y2="74" />
                </g>
              )}
              {pattern === 'spots' && (
                <g fill={colors.patternColor ?? '#fda4af'} opacity="0.72">
                  <circle cx="58" cy="40" r="3" />
                  <circle cx="72" cy="34" r="3.4" />
                  <circle cx="88" cy="40" r="3" />
                  <circle cx="68" cy="54" r="2.6" />
                </g>
              )}
              {pattern === 'gold_armor' && (
                <ellipse cx="80" cy="50" rx="40" ry="29" fill={`url(#${patternId})`} opacity="0.55" />
              )}
              {features?.dorsalSpines && (
                <g stroke={colors.accent ?? colors.back} strokeWidth="1.4" strokeLinecap="round">
                  <line x1="50" y1="26" x2="48" y2="20" />
                  <line x1="70" y1="19" x2="70" y2="13" />
                  <line x1="90" y1="21" x2="92" y2="15" />
                  <line x1="50" y1="74" x2="48" y2="80" />
                  <line x1="70" y1="81" x2="70" y2="87" />
                  <line x1="90" y1="79" x2="92" y2="85" />
                </g>
              )}
              <circle cx="102" cy="52" r="4" fill="#fb7185" opacity="0.32" />
              <path d="M 121,50 C 125,48 125,52 121,52" fill="none" stroke="#09090b" strokeWidth="1.8" strokeLinecap="round" />
            </>
          )}
          <path d="M 90,54 C 82,64 76,70 82,74 C 89,71 95,64 98,56 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="0.9" />
          {renderEye(106, 42, 5.0)}
        </g>
      )}

      {/* ==============================================================
          11. ELONGATED (Cá lóc / Cá chình điện / Lươn / Hải tượng / Cá nhồng)
          ============================================================== */}
      {shape === 'elongated' && (
        <g>
          <g>
            {animated && !isSil && (
              <animateTransform attributeName="transform" type="rotate" values="-5 20 50; 5 20 50; -5 20 50" dur={swimDur} repeatCount="indefinite" />
            )}
            <path
              d={features?.tailType === 'forked' ? 'M 18,50 L 3,30 C 12,48 12,52 3,70 Z' : 'M 18,50 L 4,36 C 12,50 4,64 4,64 Z'}
              fill={`url(#${tailGradId})`}
              stroke={colors.accent ?? colors.finRay}
              strokeWidth="1"
            />
          </g>
          <path d="M 40,38 C 70,29 115,31 130,42 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 40,62 C 70,71 115,69 130,58 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 18,50 C 40,34 95,32 142,46 C 145,50 145,52 142,56 C 95,68 40,66 18,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 32,42 C 66,34 108,35 136,45 C 108,42 66,42 32,42 Z" fill={`url(#${sheenId})`} />
              <path d="M 32,54 C 65,64 110,60 140,54 C 110,56 65,58 32,54 Z" fill={colors.belly} opacity="0.52" />
              {pattern === 'spots' && (
                <g fill={colors.patternColor ?? '#1c1917'} opacity="0.62">
                  <ellipse cx="50" cy="48" rx="4.5" ry="2.5" />
                  <ellipse cx="68" cy="47" rx="5.5" ry="3" />
                  <ellipse cx="86" cy="48" rx="6" ry="3.5" />
                  <ellipse cx="106" cy="49" rx="5" ry="3" />
                  <ellipse cx="124" cy="50" rx="4" ry="2.5" />
                </g>
              )}
              {pattern === 'stripes' && (
                <g stroke={colors.patternColor ?? '#0f172a'} strokeWidth="2" opacity="0.65" strokeLinecap="round">
                  <line x1="56" y1="38" x2="54" y2="56" />
                  <line x1="72" y1="36" x2="70" y2="56" />
                  <line x1="88" y1="36" x2="86" y2="56" />
                  <line x1="104" y1="38" x2="102" y2="55" />
                  <line x1="120" y1="41" x2="118" y2="54" />
                </g>
              )}
              {pattern === 'glow_lines' && (
                <path d="M 28,50 Q 54,44 82,50 Q 108,54 134,48" fill="none" stroke={colors.patternColor ?? '#22d3ee'} strokeWidth="2.1" opacity="0.9" strokeLinecap="round" />
              )}
              {features?.electric && (
                <g fill="none" stroke="#fde047" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="46,32 54,24 58,31 68,22">
                    {animated && <animate attributeName="opacity" values="0.15;1;0.15" dur="0.7s" repeatCount="indefinite" />}
                  </polyline>
                  <polyline points="92,70 100,78 106,70 114,76" stroke="#38bdf8">
                    {animated && <animate attributeName="opacity" values="1;0.15;1" dur="0.6s" repeatCount="indefinite" />}
                  </polyline>
                </g>
              )}
            </>
          )}
          <path d="M 96,54 C 88,62 80,66 84,72 C 90,70 96,62 102,56 Z" fill={`url(#${finGradId})`} />
          {renderEye(132, 46, 3.2)}
        </g>
      )}

      {/* ==============================================================
          12. WHISKERS (Cá trê / Cá tra dầu / Cá bống)
          ============================================================== */}
      {shape === 'whiskers' && (
        <g>
          <path d="M 25,50 L 6,32 C 15,50 6,68 6,68 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 65,28 C 75,15 88,18 90,30 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 32,56 C 50,68 75,68 90,62 Z" fill={`url(#${finGradId})`} />
          <path d="M 25,50 C 42,26 88,24 134,44 C 140,50 140,56 134,60 C 88,78 42,76 25,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 42,38 C 70,27 104,28 128,42 C 102,36 70,36 42,38 Z" fill={`url(#${sheenId})`} />
              {pattern === 'spots' && (
                <g fill={colors.patternColor ?? '#0f172a'} opacity="0.52">
                  <circle cx="56" cy="44" r="2.6" />
                  <circle cx="74" cy="40" r="3" />
                  <circle cx="92" cy="45" r="2.8" />
                  <circle cx="66" cy="56" r="2.2" />
                </g>
              )}
            </>
          )}
          <g stroke={colors.accent ?? colors.fin} strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M 132,46 Q 148,40 154,48" />
            <path d="M 132,46 Q 142,32 146,36" />
            <path d="M 130,58 Q 144,68 148,62" />
            <path d="M 130,58 Q 138,72 142,70" />
          </g>
          <path d="M 94,56 L 80,72 L 102,62 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          {renderEye(122, 41, 2.7)}
        </g>
      )}

      {/* ==============================================================
          13. DEEP (Cá đĩa / Cá mặt trăng / Cá sặc / Cá tiên / Rô phi / Bắp nẻ)
          ============================================================== */}
      {shape === 'deep' && (
        <g>
          <path d="M 48,22 C 68,2 96,6 108,28 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 48,78 C 68,98 96,94 108,72 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <g>
            {animated && !isSil && (
              <animateTransform attributeName="transform" type="rotate" values="-5 25 50; 5 25 50; -5 25 50" dur={swimDur} repeatCount="indefinite" />
            )}
            <path d="M 25,50 L 7,26 C 16,50 7,74 7,74 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          </g>
          <path d="M 25,50 C 40,10 92,10 130,48 C 92,90 40,90 25,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 44,30 C 66,15 96,18 118,38 C 94,28 66,28 44,30 Z" fill={`url(#${sheenId})`} />
              {pattern === 'stripes' && (
                <g stroke={colors.patternColor ?? '#18181b'} strokeWidth="2.5" opacity="0.65" strokeLinecap="round">
                  <line x1="55" y1="24" x2="55" y2="76" />
                  <line x1="72" y1="15" x2="72" y2="85" />
                  <line x1="88" y1="15" x2="88" y2="85" />
                  <line x1="104" y1="24" x2="104" y2="76" />
                </g>
              )}
              {(pattern === 'scales' || pattern === 'gold_armor') && (
                <path d="M 25,50 C 40,10 92,10 130,48 C 92,90 40,90 25,50 Z" fill={`url(#${patternId})`} opacity="0.48" />
              )}
              {pattern === 'spots' && (
                <g fill={colors.patternColor ?? '#ef4444'} opacity="0.72">
                  <circle cx="56" cy="40" r="2.8" />
                  <circle cx="74" cy="32" r="3" />
                  <circle cx="88" cy="52" r="3.2" />
                  <circle cx="68" cy="64" r="2.6" />
                  <circle cx="100" cy="42" r="2.4" />
                </g>
              )}
              {pattern === 'flame' && (
                <path d="M 40,54 Q 72,38 112,52" fill="none" stroke="#fde047" strokeWidth="2.4" opacity="0.82" strokeLinecap="round" />
              )}
            </>
          )}
          <path d="M 86,66 L 72,96 L 88,68" stroke={colors.accent ?? colors.fin} strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <path d="M 88,52 C 78,60 72,66 76,72 C 84,70 90,62 94,54 Z" fill={`url(#${finGradId})`} />
          {renderEye(118, 45, 4.1)}
        </g>
      )}

      {/* ==============================================================
          14. EXOTIC (Cá hề / Cá sư tử / Betta / Cá bướm / Cá chuồn / Cá mùa)
          ============================================================== */}
      {shape === 'exotic' && (
        <g>
          <g>
            {animated && !isSil && (
              <animateTransform attributeName="transform" type="rotate" values="-6 25 50; 6 25 50; -6 25 50" dur={swimDur} repeatCount="indefinite" />
            )}
            <path d="M 25,50 C 10,10 -8,25 0,50 C -8,75 10,90 25,50 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.4" />
            <path d="M 22,48 C 6,24 -4,34 2,48 C -4,62 6,72 22,48 Z" fill={`url(#${finGradId})`} opacity="0.75" />
          </g>
          <path d="M 45,26 C 60,6 90,8 115,28 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 25,50 C 45,24 95,22 135,50 C 95,78 45,76 25,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 44,36 C 72,24 102,26 124,44 C 98,35 70,35 44,36 Z" fill={`url(#${sheenId})`} />
              {pattern === 'stripes' && (
                <g>
                  <path d="M 68,26 C 62,35 62,65 68,74 L 75,72 C 69,63 69,37 75,28 Z" fill={colors.patternColor ?? '#ffffff'} stroke="#18181b" strokeWidth="1" />
                  <path d="M 96,28 C 90,36 90,64 96,72 L 103,70 C 97,62 97,38 103,30 Z" fill={colors.patternColor ?? '#ffffff'} stroke="#18181b" strokeWidth="1" />
                </g>
              )}
              {pattern === 'spots' && (
                <g fill={colors.patternColor ?? '#fbcfe8'} opacity="0.82">
                  <circle cx="56" cy="44" r="3" />
                  <circle cx="76" cy="36" r="3.4" />
                  <circle cx="94" cy="48" r="3.2" />
                  <circle cx="72" cy="58" r="2.6" />
                </g>
              )}
              {pattern === 'flame' && (
                <path d="M 38,50 Q 66,36 94,50 Q 112,56 128,48" fill="none" stroke="#fef08a" strokeWidth="2.4" opacity="0.88" strokeLinecap="round" />
              )}
            </>
          )}
          <path d="M 88,52 C 74,65 62,72 68,82 C 78,78 88,66 96,56 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1.2" />
          {renderEye(122, 46, 4.1)}
        </g>
      )}

      {/* ==============================================================
          15. PREDATOR (Cá mập / Cá ngừ / Cá hổ dạ minh)
          ============================================================== */}
      {shape === 'predator' && (
        <g>
          <path d="M 70,28 L 84,8 C 88,18 89,26 92,30 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 38,44 L 43,38 L 46,46 Z" fill={`url(#${finGradId})`} />
          <path d="M 25,50 L 5,16 C 14,48 14,52 5,84 Z" fill={`url(#${tailGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          <path d="M 25,50 C 45,28 95,26 142,48 C 95,74 45,72 25,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 42,38 C 72,27 108,28 134,44 C 106,37 72,37 42,38 Z" fill={`url(#${sheenId})`} />
              <path d="M 38,54 C 70,72 110,68 142,48 C 110,58 70,62 38,54 Z" fill={colors.belly} opacity="0.52" />
              {pattern === 'stripes' && (
                <g stroke={colors.patternColor ?? '#18181b'} strokeWidth="2.6" opacity="0.72" strokeLinecap="round">
                  <line x1="56" y1="34" x2="52" y2="62" />
                  <line x1="72" y1="30" x2="68" y2="66" />
                  <line x1="88" y1="30" x2="84" y2="66" />
                  <line x1="104" y1="34" x2="100" y2="62" />
                </g>
              )}
              <g stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.2" strokeLinecap="round">
                <line x1="100" y1="42" x2="99" y2="56" />
                <line x1="104" y1="42" x2="103" y2="56" />
                <line x1="108" y1="43" x2="107" y2="55" />
                <line x1="112" y1="44" x2="111" y2="54" />
              </g>
            </>
          )}
          <path d="M 94,56 L 80,76 L 102,62 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          {renderEye(128, 44, 3.2)}
        </g>
      )}

      {/* ==============================================================
          16. STANDARD (Cá chép / Cá diếc / Cá rô / Cá hồi / Cá than / Cá trắm)
          ============================================================== */}
      {shape === 'standard' && (
        <g>
          <path d="M 62,27 C 74,10 96,12 106,28 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="1" />
          {features?.adiposeFin && <path d="M 38,36 C 42,32 46,34 44,40 Z" fill={`url(#${finGradId})`} opacity="0.85" />}
          <g>
            {animated && !isSil && (
              <animateTransform attributeName="transform" type="rotate" values="-5 25 50; 5 25 50; -5 25 50" dur={swimDur} repeatCount="indefinite" />
            )}
            <path
              d={features?.tailType === 'fan' ? 'M 25,50 L 5,30 C 15,50 5,70 5,70 Z' : 'M 25,50 L 5,22 C 14,48 14,52 5,78 Z'}
              fill={`url(#${tailGradId})`}
              stroke={colors.accent ?? colors.finRay}
              strokeWidth="1"
            />
          </g>
          <path d="M 25,50 C 45,22 95,20 135,50 C 95,80 45,78 25,50 Z" fill={`url(#${gradId})`} stroke={colors.accent ?? 'rgba(0,0,0,0.25)'} strokeWidth="1.2" />
          {!isSil && (
            <>
              <path d="M 44,35 C 72,22 102,24 126,44 C 100,34 72,34 44,35 Z" fill={`url(#${sheenId})`} />
              {(pattern === 'scales' || pattern === 'gold_armor') && (
                <path d="M 25,50 C 45,22 95,20 135,50 C 95,80 45,78 25,50 Z" fill={`url(#${patternId})`} opacity="0.48" />
              )}
              {pattern === 'spots' && (
                <g fill={colors.patternColor ?? '#ea580c'} opacity="0.78">
                  <circle cx="55" cy="45" r="2.2" />
                  <circle cx="70" cy="40" r="2.6" />
                  <circle cx="74" cy="56" r="2" />
                  <circle cx="88" cy="46" r="2.8" />
                  <circle cx="92" cy="36" r="2" />
                  <circle cx="106" cy="44" r="2.4" />
                </g>
              )}
              {pattern === 'stripes' && (
                <g stroke={colors.patternColor ?? '#1a2e05'} strokeWidth="2.4" opacity="0.65" strokeLinecap="round">
                  <line x1="60" y1="28" x2="62" y2="72" />
                  <line x1="76" y1="24" x2="78" y2="76" />
                  <line x1="92" y1="26" x2="94" y2="74" />
                  <line x1="108" y1="32" x2="110" y2="68" />
                </g>
              )}
              {pattern === 'glow_lines' && (
                <path d="M 30,50 C 58,42 96,42 128,48" fill="none" stroke={colors.patternColor ?? '#00f5d4'} strokeWidth="3.2" opacity="0.92" strokeLinecap="round" />
              )}
              {pattern === 'koi_calico' && (
                <g opacity="0.88">
                  <path d="M 60,32 C 72,25 85,30 82,45 C 75,52 62,48 60,32 Z" fill="#dc2626" />
                  <path d="M 95,30 C 108,28 115,38 110,48 C 102,52 94,44 95,30 Z" fill="#dc2626" />
                  <circle cx="72" cy="52" r="3" fill="#18181b" />
                  <circle cx="102" cy="42" r="3.5" fill="#18181b" />
                </g>
              )}
              <path d="M 35,55 C 65,78 105,74 135,50 C 105,62 65,65 35,55 Z" fill={colors.belly} opacity="0.56" />
              <path d="M 112,38 C 116,48 116,56 110,64" fill="none" stroke={colors.accent ?? 'rgba(0,0,0,0.3)'} strokeWidth="1.5" strokeLinecap="round" />
            </>
          )}
          <path d="M 85,55 C 75,65 65,70 70,78 C 78,74 85,65 92,58 Z" fill={`url(#${finGradId})`} stroke={colors.accent ?? colors.finRay} strokeWidth="0.8" />
          {features?.barbels && (
            <g stroke={colors.accent ?? colors.fin} strokeWidth="1.4" fill="none" strokeLinecap="round">
              <path d="M 132,53 Q 128,66 112,70" />
              <path d="M 134,51 Q 128,42 115,44" />
            </g>
          )}
          {renderEye(124, 45, 4.1)}
        </g>
      )}

      {/* Bọt khí & ánh kim lấp lánh cho cá sống động / cá hiếm */}
      {!isSil && animated && (
        <g fill="#bae6fd" opacity="0.65">
          <circle cx="144" cy="36" r="2.1">
            <animate attributeName="cy" values="42;24;42" dur="2.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;0.75;0" dur="2.6s" repeatCount="indefinite" />
          </circle>
          <circle cx="150" cy="26" r="1.4">
            <animate attributeName="cy" values="32;14;32" dur="2.1s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;0.65;0" dur="2.1s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {isSparkly && (
        <g fill="#ffffff" opacity="0.92">
          <polygon
            points={`${sparkleX1},${sparkleY1 - 3} ${sparkleX1 + 1},${sparkleY1 - 1} ${sparkleX1 + 3},${sparkleY1} ${sparkleX1 + 1},${sparkleY1 + 1} ${sparkleX1},${sparkleY1 + 3} ${sparkleX1 - 1},${sparkleY1 + 1} ${sparkleX1 - 3},${sparkleY1} ${sparkleX1 - 1},${sparkleY1 - 1}`}
            fill={mutDef ? mutDef.glow : '#ffffff'}
          >
            {animated && <animate attributeName="opacity" values="0.25;1;0.25" dur="1.6s" repeatCount="indefinite" />}
          </polygon>
          <polygon
            points={`${sparkleX2},${sparkleY2 - 3.5} ${sparkleX2 + 1.1},${sparkleY2 - 1.1} ${sparkleX2 + 3.5},${sparkleY2} ${sparkleX2 + 1.1},${sparkleY2 + 1.1} ${sparkleX2},${sparkleY2 + 3.5} ${sparkleX2 - 1.1},${sparkleY2 + 1.1} ${sparkleX2 - 3.5},${sparkleY2} ${sparkleX2 - 1.1},${sparkleY2 - 1.1}`}
            fill={mutDef ? mutDef.color : (colors.accent ?? '#fef08a')}
          >
            {animated && <animate attributeName="opacity" values="1;0.2;1" dur="2.0s" repeatCount="indefinite" />}
          </polygon>
          {mutDef && (
            <>
              <polygon
                points="34,24 35.3,26.7 38,28 35.3,29.3 34,32 32.7,29.3 30,28 32.7,26.7"
                fill={mutDef.color}
              >
                {animated && <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" repeatCount="indefinite" />}
              </polygon>
              <polygon
                points="126,72 127.2,74.8 130,76 127.2,77.2 126,80 124.8,77.2 122,76 124.8,74.8"
                fill={mutDef.glow}
              >
                {animated && <animate attributeName="opacity" values="1;0.25;1" dur="1.7s" repeatCount="indefinite" />}
              </polygon>
            </>
          )}
        </g>
      )}

      {/* Huy hiệu "?" bí ẩn nổi mềm trên bóng loài chưa khám phá */}
      {isSil && (
        <g>
          <circle cx="80" cy="50" r="13" fill="rgba(7, 28, 41, 0.72)" stroke="rgba(45, 212, 191, 0.55)" strokeWidth="1.4" />
          <text
            x="80"
            y="56"
            fill="#5eead4"
            fontSize="18"
            fontWeight="900"
            textAnchor="middle"
            style={{ fontFamily: 'system-ui, sans-serif' }}
          >
            ?
          </text>
        </g>
      )}
    </svg>
  );
}, (prev, next) => {
  const pf = typeof prev.fish === 'string' ? prev.fish : `${prev.fish.id}|${prev.fish.mutation ?? ''}|${prev.fish.rarity ?? ''}`;
  const nf = typeof next.fish === 'string' ? next.fish : `${next.fish.id}|${next.fish.mutation ?? ''}|${next.fish.rarity ?? ''}`;
  return (
    pf === nf &&
    prev.size === next.size &&
    prev.width === next.width &&
    prev.height === next.height &&
    prev.animated === next.animated &&
    prev.uncaught === next.uncaught &&
    prev.silhouette === next.silhouette &&
    prev.caught === next.caught &&
    prev.className === next.className
  );
});
