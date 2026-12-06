import React, { useId } from 'react';
import { ROD_STYLE, type RodShape } from './rodArt';
import type { RodRarity } from '../game/config/shops';
import { BOBBERS, BOBBER_BY_ID, REEL_BY_ID, type BobberDef, type ReelDef } from '../game/config/tackle';
import { FISH_MUTATIONS, formatEventCountdown } from '../game/config/events';
import {
  ENCHANT_STAT_BY_ID,
  ENCHANT_TIER_COLOR,
  ENCHANT_TIER_GLOW,
  ROD_ENCHANT_BY_ID,
  WEATHER_TOTEM_BY_ID,
  formatEnchantLineLabel,
  getHighestEnchantLineRarity,
  summarizeRodEnchantLines,
} from '../game/config/enchants';
import type { FishMutationId, RodEnchantId, RodEnchantLine, WeatherTotemId } from '../game/types';

export interface RodVisualProps {
  rodId: string;
  rarity?: RodRarity;
  width?: number;
  height?: number;
  animated?: boolean;
  reelId?: string;
}

/**
 * Component vẽ minh họa mỹ thuật chi tiết cao cho từng loại Cần Câu (50 cần - 12 nhóm hình thái độc bản)
 * Mỗi cần có cấu trúc thân, chuôi bọc bần/da, máy câu spinning gắn theo reelId, khoen Fuji ánh kim, ngọn cần và hiệu ứng hạt.
 */
export const RodVisual: React.FC<RodVisualProps> = React.memo(({
  rodId,
  rarity = 'N',
  width = 140,
  height = 76,
  animated = true,
  reelId,
}) => {
  const uid = useId().replace(/:/g, '');
  const st = ROD_STYLE[rodId] ?? ROD_STYLE.rod_bamboo;
  const mountedReel: ReelDef | undefined = reelId ? (REEL_BY_ID[reelId] ?? REEL_BY_ID.reel_wood) : undefined;
  const shape: RodShape = st.shape;
  const c0 = st.shaft[0];
  const c1 = st.shaft[1];
  const handleCol = st.handle;
  const accentCol = st.handleAccent ?? '#fbbf24';
  const guardCol = st.guardColor ?? accentCol;
  const reelCol = mountedReel ? mountedReel.bodyColor : (st.reel ?? '#cbd5e1');
  const tipCol = st.tipColor ?? c0;

  const isSRPlus = rarity === 'SR' || rarity === 'SSR' || rarity === 'UR' || rarity === 'MYTHIC';
  const isHighTier = rarity === 'SSR' || rarity === 'UR' || rarity === 'MYTHIC';
  const isMythic = rarity === 'MYTHIC';
  const isUR = rarity === 'UR';
  const hasBespokeCenterReel =
    shape === 'chronos_timewheel' || shape === 'singularity_void' || shape === 'galaxy_orbit';

  return (
    <svg
      viewBox="0 0 160 88"
      width={width}
      height={height}
      style={{ overflow: 'visible', display: 'block', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id={`shaft_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={c1} />
          <stop offset="48%" stopColor={c0} />
          <stop offset="100%" stopColor={tipCol} />
        </linearGradient>

        <linearGradient id={`sheen_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.72" />
          <stop offset="80%" stopColor="#fef9c3" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.85" />
        </linearGradient>

        <linearGradient id={`gold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>

        <linearGradient id={`rainbow_${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="20%" stopColor="#f59e0b" />
          <stop offset="40%" stopColor="#10b981" />
          <stop offset="60%" stopColor="#06b6d4" />
          <stop offset="80%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>

        <radialGradient id={`aura_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={tipCol} stopOpacity={isMythic ? '0.58' : isUR ? '0.45' : isHighTier ? '0.32' : isSRPlus ? '0.2' : '0.12'} />
          <stop offset="65%" stopColor={c0} stopOpacity="0.09" />
          <stop offset="100%" stopColor={c1} stopOpacity="0" />
        </radialGradient>

        <filter id={`glow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation={isMythic ? '3.2' : isUR ? '2.4' : '1.5'} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 1. HÀO QUANG NỀN THEO CẤP ĐỘ */}
      <ellipse cx="82" cy="44" rx={isMythic ? 72 : 60} ry={isMythic ? 36 : 28} fill={`url(#aura_${uid})`} />

      {/* 2. VÒNG TRÒN PHÁP TRẬN / HÀO QUANG NỀN CHO UR & MYTHIC */}
      {isMythic && (
        <g opacity="0.55">
          <circle
            cx="118"
            cy="24"
            r="22"
            fill="none"
            stroke={tipCol}
            strokeWidth="1"
            strokeDasharray="4 3"
          >
            {animated && (
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 118 24"
                to="360 118 24"
                dur="8s"
                repeatCount="indefinite"
              />
            )}
          </circle>
          <circle
            cx="118"
            cy="24"
            r="16"
            fill="none"
            stroke={accentCol}
            strokeWidth="0.8"
            strokeDasharray="2 4"
          >
            {animated && (
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="360 118 24"
                to="0 118 24"
                dur="6s"
                repeatCount="indefinite"
              />
            )}
          </circle>
        </g>
      )}

      {/* =====================================================================
          3. HÌNH THÁI ĐỘC BẢN CỦA TỪNG DẠNG CẦN CÂU
         ===================================================================== */}

      {/* --- NHÓM A: CẦN TRE / TRÚC / LIỄU / THÔNG TỰ NHIÊN --- */}
      {(shape === 'bamboo' || shape === 'reed' || shape === 'curved_willow' || shape === 'branch') && (
        <g>
          {/* Tay cầm quấn dây mây mộc */}
          <path d="M 16,74 L 38,58" stroke={handleCol} strokeWidth="6" strokeLinecap="round" />
          <path d="M 18,72 L 36,59" stroke={accentCol} strokeWidth="5" strokeLinecap="butt" strokeDasharray="2 3" />
          {/* Thân cần uốn cong tự nhiên */}
          <path
            d={shape === 'curved_willow' ? 'M 38,58 Q 76,20 132,22' : 'M 38,58 Q 80,28 134,16'}
            fill="none"
            stroke={`url(#shaft_${uid})`}
            strokeWidth={shape === 'reed' ? '3' : '4.2'}
            strokeLinecap="round"
          />
          {/* Các mắt đốt tre gồ lên */}
          {shape !== 'branch' && (
            <g stroke={st.nodes ?? '#3f6212'} strokeWidth="2.4" strokeLinecap="round">
              <line x1="56" y1="43" x2="60" y2="48" />
              <line x1="80" y1="30" x2="83" y2="35" />
              <line x1="106" y1="20" x2="108" y2="25" />
            </g>
          )}
          {/* Chồi lá tre / lá liễu / cành thông */}
          {shape === 'bamboo' && (
            <g fill="#65a30d">
              <path d="M 58,44 Q 50,34 42,36 Q 50,42 58,44 Z" />
              <path d="M 82,31 Q 76,20 68,21 Q 75,28 82,31 Z" />
            </g>
          )}
          {shape === 'curved_willow' && (
            <g stroke="#84cc16" strokeWidth="1.3" fill="none">
              <path d="M 66,38 Q 64,52 60,58" />
              <path d="M 92,26 Q 90,42 86,50" />
              <path d="M 114,22 Q 113,36 110,44" />
              <circle cx="60" cy="58" r="1.8" fill="#a3e635" />
              <circle cx="86" cy="50" r="1.8" fill="#a3e635" />
              <circle cx="110" cy="44" r="1.8" fill="#a3e635" />
            </g>
          )}
          {shape === 'branch' && (
            <g>
              <path d="M 64,41 L 54,28" stroke={handleCol} strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="52" cy="26" r="6" fill="#2d6a4f" />
              <circle cx="56" cy="24" r="5" fill="#40916c" />
              <path d="M 96,26 L 90,15" stroke={handleCol} strokeWidth="2" strokeLinecap="round" />
              <circle cx="89" cy="14" r="5" fill="#52b788" />
              {/* Quả thông treo chuôi */}
              <ellipse cx="20" cy="77" rx="3" ry="4.5" fill="#78350f" />
            </g>
          )}
          {/* Dây câu & Phao hồ lô cổ điển */}
          <path d={shape === 'curved_willow' ? 'M 132,22 L 132,68' : 'M 134,16 L 134,68'} stroke={st.line} strokeWidth="1" strokeDasharray="2 1" />
          <circle cx={shape === 'curved_willow' ? 132 : 134} cy="45" r="3" fill="#ef4444" />
          <circle cx={shape === 'curved_willow' ? 132 : 134} cy="41" r="2" fill="#fef08a" />
          <path d={shape === 'curved_willow' ? 'M 132,68 C 132,74 126,74 127,69' : 'M 134,68 C 134,74 128,74 129,69'} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM B: CẦN GỖ CỔ ĐIỂN / ĐỒNG CỔ / GỐM MEN NGỌC --- */}
      {(shape === 'wood' || shape === 'bronze_pole' || shape === 'clay_vase' || shape === 'heavy_wood') && (
        <g>
          {/* Tay cầm cổ điển */}
          <path d="M 14,74 L 40,56" stroke={handleCol} strokeWidth="7" strokeLinecap="round" />
          {shape === 'clay_vase' ? (
            /* Bầu bình gốm men ngọc ở gốc cần */
            <g>
              <ellipse cx="38" cy="57" rx="9" ry="6" transform="rotate(-35 38 57)" fill="#f5ebe0" stroke={c0} strokeWidth="2" />
              <path d="M 33,59 Q 38,53 43,55" fill="none" stroke="#0d9488" strokeWidth="1.8" />
            </g>
          ) : (
            /* Guồng quay gỗ / đồng cổ điển */
            <g>
              <circle cx="40" cy="63" r="6.5" fill={reelCol} stroke="#27272a" strokeWidth="1.5" />
              <circle cx="40" cy="63" r="2.5" fill={handleCol} />
              <line x1="36" y1="60" x2="44" y2="66" stroke="#27272a" strokeWidth="1.2" />
            </g>
          )}
          {/* Thân cần đầm chắc có đai kim loại */}
          <path d="M 38,56 L 134,14" stroke={`url(#shaft_${uid})`} strokeWidth={shape === 'heavy_wood' ? '5.5' : '4.5'} strokeLinecap="round" />
          {/* Khuyên đai đồng / sắt */}
          <g stroke={accentCol} strokeWidth="2.5">
            <line x1="58" y1="44" x2="61" y2="50" />
            <line x1="84" y1="33" x2="87" y2="39" />
            <line x1="110" y1="22" x2="112" y2="27" />
          </g>
          {/* Khoen dẫn & Dây câu */}
          <circle cx="62" cy="51" r="2" fill="none" stroke={st.guide} strokeWidth="1.2" />
          <circle cx="88" cy="40" r="1.8" fill="none" stroke={st.guide} strokeWidth="1.2" />
          <circle cx="113" cy="28" r="1.5" fill="none" stroke={st.guide} strokeWidth="1.2" />
          <line x1="134" y1="14" x2="134" y2="68" stroke={st.line} strokeWidth="1.1" />
          <path d="M 134,68 C 134,74 128,74 129,69" fill="none" stroke={accentCol} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM C: CẦN MÁY THỂ THAO HIỆN ĐẠI / CARBON / HỢP KIM --- */}
      {(shape === 'iron_pipe' || shape === 'sport_light' || shape === 'flex_fiber' || shape === 'pro_carbon' || shape === 'chrome_blade' || shape === 'copper_spiral') && (
        <g>
          {/* Cán báng súng tách đôi (Split-Grip EVA) */}
          <path d="M 12,76 L 22,69" stroke={handleCol} strokeWidth="7" strokeLinecap="round" />
          <path d="M 22,69 L 30,63" stroke="#94a3b8" strokeWidth="3" />
          <path d="M 30,63 L 44,53" stroke={handleCol} strokeWidth="6.5" strokeLinecap="round" />
          {/* Chốt cò báng súng */}
          <path d="M 38,57 L 41,63 L 36,61 Z" fill={accentCol} />
          {/* Máy câu Spinning Cơ Khí Hiện Đại */}
          <g>
            <path d="M 42,55 L 47,64" stroke="#64748b" strokeWidth="2.5" />
            <ellipse cx="49" cy="66" rx="7" ry="5" transform="rotate(-30 49 66)" fill={reelCol} stroke={handleCol} strokeWidth="1.5" />
            <circle cx="49" cy="66" r="2.2" fill={accentCol} />
            {/* Tay quay máy câu */}
            <path d="M 49,66 L 56,71 L 59,69" fill="none" stroke="#e2e8f0" strokeWidth="1.8" strokeLinecap="round" />
          </g>
          {/* Thân cần thể thao uốn cong hoặc vát lưỡi kiếm */}
          {shape === 'chrome_blade' ? (
            <polygon points="42,51 45,55 138,14 134,12" fill={`url(#shaft_${uid})`} stroke="#f8fafc" strokeWidth="0.8" />
          ) : (
            <path
              d={shape === 'flex_fiber' ? 'M 43,53 Q 82,20 136,18' : 'M 43,53 Q 88,30 136,14'}
              fill="none"
              stroke={`url(#shaft_${uid})`}
              strokeWidth="4"
              strokeLinecap="round"
            />
          )}
          {/* Họa tiết xoắn ốc đồng hoặc vảy Carbon */}
          {(shape === 'pro_carbon' || shape === 'copper_spiral') && (
            <path
              d="M 46,51 Q 88,30 130,16"
              fill="none"
              stroke={accentCol}
              strokeWidth="3.2"
              strokeDasharray={shape === 'copper_spiral' ? '3 3' : '2 4'}
            />
          )}
          {/* Dàn khoen dẫn dây Fuji cao cấp */}
          <g stroke={st.guide} strokeWidth="1.3" fill="none">
            <circle cx="65" cy="45" r="2.6" />
            <circle cx="90" cy="34" r="2.1" />
            <circle cx="114" cy="24" r="1.6" />
          </g>
          {/* Dây cước luồn qua khoen xuống lưỡi câu */}
          <path d="M 49,62 L 65,45 L 90,34 L 114,24 L 136,15 L 136,68" fill="none" stroke={st.line} strokeWidth="0.9" opacity="0.85" />
          <path d="M 136,68 C 136,74 130,74 131,69" fill="none" stroke={st.guide} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM D: CỐT LONG / SAN HÔ / HỔ PHÁCH / ĐÁ VỰC SÂU --- */}
      {(shape === 'bone_spine' || shape === 'coral_branch' || shape === 'amber_gem' || shape === 'abyss_rock') && (
        <g>
          <path d="M 14,75 L 38,57" stroke={handleCol} strokeWidth="7" strokeLinecap="round" />
          {shape === 'bone_spine' && (
            /* CỘT SỐNG GAI XƯƠNG & HỘP SỌ CỰ NGƯ */
            <g>
              {/* Đuôi cán khớp xương */}
              <circle cx="13" cy="76" r="4" fill="#e2e8f0" />
              <circle cx="16" cy="79" r="3.5" fill="#cbd5e1" />
              {/* Trục đốt xương */}
              <path d="M 38,57 Q 82,28 128,16" fill="none" stroke="#f8fafc" strokeWidth="5" strokeDasharray="6 3" />
              {/* Gai xương sườn nhô ra 2 bên */}
              {[
                [52, 47],
                [68, 38],
                [84, 30],
                [100, 23],
                [114, 19],
              ].map(([bx, by], i) => (
                <g key={i} stroke="#e2e8f0" strokeWidth="2.2" strokeLinecap="round">
                  <line x1={bx} y1={by} x2={bx - 6} y2={by - 7} />
                  <line x1={bx} y1={by} x2={bx + 5} y2={by + 7} />
                </g>
              ))}
              {/* Đầu hộp sọ cá quái thú há miệng ở ngọn cần */}
              <path d="M 124,18 L 138,10 L 134,20 L 140,22 L 126,23 Z" fill="#f1f5f9" stroke="#475569" strokeWidth="1.2" />
              <circle cx="131" cy="15" r="1.8" fill="#ef4444" />
            </g>
          )}

          {shape === 'coral_branch' && (
            /* NHÁNH SAN HÔ ĐỎ ĐẠI DƯƠNG */
            <g>
              <path d="M 38,57 Q 78,36 132,16" fill="none" stroke="#ef4444" strokeWidth="5.5" strokeLinecap="round" />
              {/* Các nhánh san hô mọc rẽ */}
              <path d="M 62,45 Q 54,30 46,26" fill="none" stroke="#f87171" strokeWidth="4" strokeLinecap="round" />
              <path d="M 54,34 L 60,24" fill="none" stroke="#fca5a5" strokeWidth="3" strokeLinecap="round" />
              <path d="M 88,33 Q 96,46 106,46" fill="none" stroke="#f87171" strokeWidth="3.8" strokeLinecap="round" />
              <path d="M 108,24 Q 102,12 96,10" fill="none" stroke="#fca5a5" strokeWidth="3.2" strokeLinecap="round" />
              <circle cx="46" cy="26" r="3" fill="#fef08a" />
              <circle cx="106" cy="46" r="2.8" fill="#fef08a" />
              <circle cx="132" cy="16" r="4" fill="#fca5a5" stroke="#fef08a" strokeWidth="1.2" />
            </g>
          )}

          {(shape === 'amber_gem' || shape === 'abyss_rock') && (
            /* HỔ PHÁCH HÓA THẠCH / HUYỀN THẠCH ĐÁY VỰC */
            <g>
              <path d="M 38,57 L 130,16" stroke={c1} strokeWidth="6" strokeLinecap="butt" strokeDasharray="10 2" />
              <path d="M 38,57 L 130,16" stroke={c0} strokeWidth="3.5" />
              <polygon points="126,18 135,10 140,16 131,22" fill={tipCol} stroke="#ffffff" strokeWidth="1" />
              <circle cx="44" cy="62" r="5.5" fill={reelCol} stroke={handleCol} strokeWidth="1.5" />
            </g>
          )}

          <line x1="134" y1="18" x2="134" y2="68" stroke={st.line} strokeWidth="1.1" />
          <path d="M 134,68 C 134,74 128,74 129,69" fill="none" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM E: KIẾM LIỄU QUÝ TỘC / VƯƠNG TRƯỢNG / NHƯ Ý / HOÀNG KIM --- */}
      {(shape === 'silver_rapier' || shape === 'royal_sceptre' || shape === 'pearl_sceptre' || shape === 'golden_emperor' || shape === 'imperial_jade') && (
        <g>
          {/* Cán trượng có tua rua hoàng gia */}
          <path d="M 16,73 L 40,55" stroke={handleCol} strokeWidth="6.5" strokeLinecap="round" />
          <circle cx="14" cy="75" r="4.5" fill={accentCol} stroke="#ffffff" strokeWidth="1" />
          {/* Tua rua lụa đỏ ở đuôi cán */}
          <path d="M 14,78 Q 10,85 6,84 M 14,78 Q 14,86 11,87" stroke="#ef4444" strokeWidth="1.6" fill="none" />

          {/* Quai kiếm chữ S hoặc Chắn tay Hoàng Gia */}
          {shape === 'silver_rapier' ? (
            <path d="M 32,46 Q 24,58 40,56 Q 52,54 46,68" fill="none" stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round" />
          ) : (
            <g>
              <polygon points="34,47 46,63 42,66 30,50" fill={guardCol} stroke="#ffffff" strokeWidth="0.8" />
              <circle cx="38" cy="56" r="3.5" fill={tipCol} stroke="#ffffff" strokeWidth="1" />
            </g>
          )}

          {/* Thân kiếm / Vương trượng / Gậy Như Ý */}
          {shape === 'imperial_jade' ? (
            <path d="M 40,55 C 68,42 94,18 124,18 C 134,18 138,10 130,8 C 122,6 118,14 126,18" fill="none" stroke="#22c55e" strokeWidth="5.5" strokeLinecap="round" />
          ) : (
            <path d="M 40,55 L 130,15" stroke={`url(#shaft_${uid})`} strokeWidth="4.5" strokeLinecap="round" />
          )}

          {/* Hạt chuỗi ngọc trai dọc thân */}
          {shape === 'pearl_sceptre' && (
            <g fill="#fef9c3" stroke="#f59e0b" strokeWidth="0.8">
              <circle cx="60" cy="46" r="3" />
              <circle cx="82" cy="36" r="3" />
              <circle cx="104" cy="26" r="3" />
            </g>
          )}

          {/* Đỉnh Vương Miện Hoàng Gia */}
          {(shape === 'royal_sceptre' || shape === 'golden_emperor' || shape === 'pearl_sceptre') && (
            <g filter={`url(#glow_${uid})`}>
              <polygon points="124,16 130,6 134,13 141,8 137,19 126,21" fill="#facc15" stroke="#ffffff" strokeWidth="1" />
              <circle cx="132" cy="15" r="2.2" fill="#ef4444" />
            </g>
          )}

          <line x1="133" y1="18" x2="133" y2="68" stroke={st.line} strokeWidth="1.2" />
          <path d="M 133,68 C 133,74 127,74 128,69" fill="none" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM F: TINH THỂ PHA LÊ / THẠCH ANH / HOÀNG NGỌC / KIM CƯƠNG VĨNH CỬU --- */}
      {(shape === 'crystal_prism' || shape === 'amethyst_cluster' || shape === 'topaz_spike' || shape === 'diamond_regal') && (
        <g filter={`url(#glow_${uid})`}>
          {/* Cán tinh thể vát cạnh */}
          <polygon points="12,73 17,78 42,58 37,53" fill={handleCol} stroke={accentCol} strokeWidth="1.2" />
          <polygon points="35,50 45,60 49,54 39,46" fill={guardCol} />

          {/* Thân cần ghép từ chuỗi khối Kim Cương / Tinh Thể Đa Diện */}
          {[
            [48, 50],
            [66, 42],
            [84, 34],
            [102, 26],
            [118, 19],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <polygon
                points={`${cx - 8},${cy + 4} ${cx},${cy - 4} ${cx + 10},${cy - 4} ${cx + 2},${cy + 4}`}
                fill={i % 2 === 0 ? c0 : c1}
                stroke="#ffffff"
                strokeWidth="0.9"
              />
              {/* Cụm gai pha lê mọc chĩa sang 2 bên */}
              <polygon points={`${cx},${cy - 3} ${cx - 5},${cy - 12} ${cx + 3},${cy - 5}`} fill={tipCol} opacity="0.9" />
              <polygon points={`${cx + 2},${cy + 3} ${cx + 9},${cy + 11} ${cx + 6},${cy + 1}`} fill={c0} opacity="0.85" />
            </g>
          ))}

          {/* Đỉnh Đại Kim Cương Hoàng Gia */}
          <polygon points="122,17 132,6 144,10 140,22 126,23" fill={tipCol} stroke="#ffffff" strokeWidth="1.5" />
          <polygon points="127,16 133,10 139,13 135,19" fill="#ffffff" opacity="0.85" />

          {/* Tia lấp lánh 4 cánh (Sparkle Stars) */}
          <g fill="#ffffff">
            <polygon points="134,0 135,4 139,5 135,6 134,10 133,6 129,5 133,4">
              {animated && <animate attributeName="opacity" values="0.3;1;0.3" dur="1.4s" repeatCount="indefinite" />}
            </polygon>
            <polygon points="76,18 77,21 80,22 77,23 76,26 75,23 72,22 75,21">
              {animated && <animate attributeName="opacity" values="1;0.2;1" dur="1.8s" repeatCount="indefinite" />}
            </polygon>
          </g>

          <line x1="136" y1="20" x2="136" y2="68" stroke="#e0f2fe" strokeWidth="1.2" strokeDasharray="3 1" />
          <polygon points="136,65 140,70 136,75 132,70" fill={tipCol} stroke="#ffffff" strokeWidth="0.8" />
        </g>
      )}

      {/* --- NHÓM G: LƯỠI HÁI ÁNH TRĂNG / CỰC QUANG / CẦU VỒNG / DÂY LEO NGỌC --- */}
      {(shape === 'silver_crescent' || shape === 'moon_scythe' || shape === 'aurora_wave' || shape === 'rainbow_ribbon' || shape === 'emerald_vine') && (
        <g>
          <path d="M 15,74 L 40,56" stroke={handleCol} strokeWidth="6" strokeLinecap="round" />
          <circle cx="42" cy="61" r="5" fill={reelCol} stroke={accentCol} strokeWidth="1.5" />

          {/* Dải lụa Cực Quang / Cầu Vồng uốn sóng */}
          {(shape === 'aurora_wave' || shape === 'rainbow_ribbon') && (
            <path
              d="M 38,56 C 58,30 78,60 98,28 C 112,10 124,26 136,14"
              fill="none"
              stroke={shape === 'rainbow_ribbon' ? `url(#rainbow_${uid})` : `url(#shaft_${uid})`}
              strokeWidth="6"
              strokeLinecap="round"
              filter={`url(#glow_${uid})`}
            />
          )}

          {/* Thân chính */}
          <path
            d="M 40,56 Q 82,32 126,18"
            fill="none"
            stroke={shape === 'rainbow_ribbon' ? '#ffffff' : `url(#shaft_${uid})`}
            strokeWidth="3.8"
            strokeLinecap="round"
          />

          {/* Dây leo ngọc bích xoắn */}
          {shape === 'emerald_vine' && (
            <g>
              <path d="M 42,55 C 56,38 72,50 86,32 C 100,16 114,28 128,16" fill="none" stroke="#10b981" strokeWidth="2.5" />
              <circle cx="66" cy="40" r="3" fill="#6ee7b7" />
              <circle cx="98" cy="24" r="3" fill="#6ee7b7" />
            </g>
          )}

          {/* Đỉnh Lưỡi Hái Trăng Khuyết (Moon Scythe / Silver Crescent) */}
          {(shape === 'moon_scythe' || shape === 'silver_crescent') && (
            <path
              d="M 114,26 C 122,4 146,6 142,26 C 138,40 120,42 114,34 C 124,36 134,30 134,20 C 134,12 122,12 114,26 Z"
              fill={tipCol}
              stroke="#ffffff"
              strokeWidth="1.2"
              filter={`url(#glow_${uid})`}
            />
          )}

          <line x1="134" y1="22" x2="134" y2="68" stroke={st.line} strokeWidth="1.1" />
          <path d="M 134,68 C 134,74 128,74 129,69" fill="none" stroke={tipCol} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM H: TIA CHỚP LÔI ĐÌNH ZIG-ZAG --- */}
      {shape === 'thunder_bolt' && (
        <g filter={`url(#glow_${uid})`}>
          {/* Cán lõi từ Tesla */}
          <path d="M 14,75 L 38,57" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
          <circle cx="42" cy="61" r="6" fill="#0284c7" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="42" cy="61" r="2.5" fill="#fef08a" />

          {/* Thân cần gãy khúc ZIG-ZAG như tia sét */}
          <polyline
            points="38,57 62,46 54,36 88,28 80,18 114,16 108,8 138,10"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="5.5"
            strokeLinejoin="miter"
            strokeLinecap="square"
          />
          <polyline
            points="38,57 62,46 54,36 88,28 80,18 114,16 108,8 138,10"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2.4"
            strokeLinejoin="miter"
          />

          {/* Tia hồ quang điện phụ phóng quanh thân */}
          <polyline points="62,46 72,52 78,47" fill="none" stroke="#38bdf8" strokeWidth="1.5">
            {animated && <animate attributeName="opacity" values="0;1;0" dur="0.6s" repeatCount="indefinite" />}
          </polyline>
          <polyline points="88,28 96,35 104,30" fill="none" stroke="#38bdf8" strokeWidth="1.5">
            {animated && <animate attributeName="opacity" values="1;0;1" dur="0.5s" repeatCount="indefinite" />}
          </polyline>

          {/* Dây câu tia điện & lưỡi câu sét */}
          <polyline points="138,10 135,30 139,46 134,68" fill="none" stroke="#fef08a" strokeWidth="1.3" />
          <polyline points="134,66 138,71 131,74" fill="none" stroke="#38bdf8" strokeWidth="2" />
        </g>
      )}

      {/* --- NHÓM I: DUNG NHAM ĐỊA NGỤC / HẮC DIỆU THẠCH / HUYẾT NGỌC --- */}
      {(shape === 'magma_fissure' || shape === 'obsidian_jagged' || shape === 'ruby_flame') && (
        <g filter={`url(#glow_${uid})`}>
          {/* Cán đá núi lửa */}
          <polygon points="12,73 18,79 42,59 36,52" fill="#1c1917" stroke="#dc2626" strokeWidth="1.5" />
          {/* Thân đá gai góc nứt dung nham */}
          <polygon
            points="36,52 58,36 62,41 86,24 90,29 116,14 136,12 120,25 94,36 88,32 66,47 42,59"
            fill="#27272a"
            stroke="#ef4444"
            strokeWidth="1.4"
          />
          {/* Mạch dung nham nóng chảy bên trong */}
          <path d="M 39,55 L 62,41 L 88,28 L 130,14" fill="none" stroke="#facc15" strokeWidth="2.2" strokeDasharray="5 2" />
          {/* Quả cầu lửa Huyết Ngọc ở đỉnh cần */}
          <circle cx="134" cy="13" r="6" fill="#dc2626" stroke="#fef08a" strokeWidth="1.5" />
          <path d="M 130,9 Q 136,0 142,8 Q 146,14 134,18 Z" fill="#f97316" opacity="0.85" />

          <line x1="134" y1="19" x2="134" y2="68" stroke="#fca5a5" strokeWidth="1.2" />
          <path d="M 134,68 C 134,74 128,74 129,69" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM J: ĐINH BA TAM XOA KÍCH POSEIDON / LAM NGỌC / THÁI DƯƠNG --- */}
      {(shape === 'poseidon_trident' || shape === 'sapphire_trident' || shape === 'sun_glory') && (
        <g filter={`url(#glow_${uid})`}>
          {/* Cán thần binh */}
          <path d="M 14,74 L 118,22" stroke={`url(#shaft_${uid})`} strokeWidth="5" strokeLinecap="round" />
          {/* Dòng nước xoáy hoặc hoa văn vàng quấn quanh trục */}
          <path d="M 32,65 C 48,48 64,62 80,41 C 94,24 106,36 118,22" fill="none" stroke={accentCol} strokeWidth="2.2" />
          {/* Viên ngọc đại dương ở chuôi */}
          <circle cx="38" cy="62" r="5.5" fill={reelCol} stroke="#fef08a" strokeWidth="1.8" />

          {shape === 'sun_glory' ? (
            /* ĐĨA MẶT TRỜI THÁI DƯƠNG XOAY TRÒN */
            <g>
              <circle cx="128" cy="17" r="11" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="3 3">
                {animated && (
                  <animateTransform attributeName="transform" type="rotate" from="0 128 17" to="360 128 17" dur="6s" repeatCount="indefinite" />
                )}
              </circle>
              <circle cx="128" cy="17" r="6.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
            </g>
          ) : (
            /* ĐẦU ĐINH BA TAM XOA KÍCH 3 MŨI NHỌN UY NGHIÊM */
            <g>
              {/* Ngạnh ngang */}
              <path d="M 112,12 Q 118,24 126,30" fill="none" stroke={tipCol} strokeWidth="3.5" strokeLinecap="round" />
              {/* Mũi kích trái */}
              <path d="M 113,13 L 132,4 L 128,10" fill="none" stroke={tipCol} strokeWidth="2.8" strokeLinecap="round" />
              {/* Mũi kích giữa dài nhất */}
              <path d="M 118,22 L 144,9" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
              <polygon points="140,7 148,7 143,14" fill={tipCol} />
              {/* Mũi kích phải */}
              <path d="M 125,29 L 144,20 L 138,26" fill="none" stroke={tipCol} strokeWidth="2.8" strokeLinecap="round" />
              {/* Ngọc thủy triều giữa chạc ba */}
              <circle cx="120" cy="21" r="3.5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
            </g>
          )}

          <line x1="136" y1="20" x2="136" y2="68" stroke={st.line} strokeWidth="1.2" />
          {/* Lưỡi câu mỏ neo vàng */}
          <path d="M 132,68 L 136,74 L 140,68 M 136,64 L 136,74" fill="none" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM K: NGŨ ĐẠI THẦN THÚ HUYỀN THOẠI (UR) --- */}
      {shape === 'dragon_divine' && (
        /* 1. LONG VƯƠNG TRẤN HẢI: RỒNG VÀNG CUỘN QUANH TRỤ NGỌC ĐỎ, ĐẦU RỒNG NGẬM CHÂU */
        <g filter={`url(#glow_${uid})`}>
          {/* Trụ thần đỏ huyết long */}
          <path d="M 14,74 L 124,18" stroke="#991b1b" strokeWidth="6" strokeLinecap="round" />
          {/* Thân Rồng Vàng 3 khúc uốn lượn quanh trụ */}
          <path
            d="M 22,70 C 32,50 48,72 60,50 C 72,28 88,50 100,28 C 108,16 118,24 126,16"
            fill="none"
            stroke={`url(#gold_${uid})`}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M 22,70 C 32,50 48,72 60,50 C 72,28 88,50 100,28"
            fill="none"
            stroke="#fef08a"
            strokeWidth="2"
            strokeDasharray="3 3"
          />
          {/* Đầu Rồng Vàng Uy Nghiêm ở Ngọn Cần */}
          <path d="M 118,20 L 134,8 L 142,12 L 132,18 L 140,22 L 124,24 Z" fill="#facc15" stroke="#b45309" strokeWidth="1.2" />
          {/* Sừng rồng & Râu rồng */}
          <path d="M 124,13 L 116,4 M 128,11 L 123,2" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
          <path d="M 138,12 Q 148,6 152,14" fill="none" stroke="#ef4444" strokeWidth="1.5" />
          {/* Viên Long Châu Đỏ Rực trong miệng rồng */}
          <circle cx="141" cy="17" r="4.5" fill="#ef4444" stroke="#fef08a" strokeWidth="1.5">
            {animated && <animate attributeName="r" values="4;5.2;4" dur="1.5s" repeatCount="indefinite" />}
          </circle>
          <line x1="141" y1="22" x2="141" y2="68" stroke="#fef08a" strokeWidth="1.3" />
          <path d="M 141,68 C 141,75 134,75 135,69" fill="none" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'phoenix_blaze' && (
        /* 2. CHU TƯỚC NIẾT BÀN: ĐÔI CÁNH PHƯỢNG HOÀNG LỬA SẢI RỘNG & MÀO LỬA */
        <g filter={`url(#glow_${uid})`}>
          {/* Đuôi lông vũ phượng hoàng */}
          <path d="M 6,80 Q 16,74 26,64 M 10,84 Q 20,78 28,66" stroke="#f97316" strokeWidth="2.5" fill="none" />
          {/* Đôi Cánh Phượng Hoàng Lửa Khổng Lồ ở Chuôi Cần */}
          <path
            d="M 40,56 C 24,34 18,18 34,14 C 38,26 46,34 54,46 Z"
            fill="#f43f5e"
            stroke="#fef08a"
            strokeWidth="1.5"
          />
          <path
            d="M 44,58 C 56,74 72,78 78,66 C 66,60 58,54 50,48 Z"
            fill="#fb923c"
            stroke="#fef08a"
            strokeWidth="1.2"
          />
          {/* Thân cần rực lửa */}
          <path d="M 24,66 L 130,16" stroke={`url(#gold_${uid})`} strokeWidth="4.8" strokeLinecap="round" />
          {/* Đầu chim thần Chu Tước ở ngọn */}
          <path d="M 124,18 L 138,8 L 144,15 L 132,21 Z" fill="#f43f5e" stroke="#fef08a" strokeWidth="1.2" />
          <path d="M 128,12 Q 124,2 134,2 Q 138,2 136,10" fill="none" stroke="#fef08a" strokeWidth="2" />
          <line x1="140" y1="15" x2="140" y2="68" stroke="#fda4af" strokeWidth="1.2" />
          <path d="M 140,68 C 140,74 134,74 135,69" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'leviathan_fang' && (
        /* 3. NANH BĂNG CỰ THÚ LEVIATHAN: CHIẾC NANH BĂNG CONG VÚT & GAI BĂNG BẮC CỰC */
        <g filter={`url(#glow_${uid})`}>
          <path d="M 16,74 L 38,58" stroke="#082f49" strokeWidth="7" strokeLinecap="round" />
          {/* Chiếc Nanh Băng Khổng Lồ Uốn Cong */}
          <path
            d="M 36,60 C 66,46 98,28 138,8 C 110,16 74,34 34,54 Z"
            fill="#bae6fd"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          {/* Hàng vây gai băng dọc sống lưng */}
          <polygon points="56,43 52,30 66,38" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.8" />
          <polygon points="78,31 75,18 88,26" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.8" />
          <polygon points="100,20 98,8 110,16" fill="#ffffff" stroke="#0284c7" strokeWidth="0.8" />
          <line x1="136" y1="10" x2="136" y2="68" stroke="#e0f2fe" strokeWidth="1.2" strokeDasharray="3 2" />
          <path d="M 136,68 C 136,74 130,74 131,69" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'kraken_tentacle' && (
        /* 4. XÚC TU HẮC HẢI KRAKEN: XÚC TU BẠCH TUỘC CHỮ S & GIÁC HÚT PHÁT QUANG */
        <g filter={`url(#glow_${uid})`}>
          <path
            d="M 16,74 C 42,68 48,36 78,40 C 104,44 112,12 136,18"
            fill="none"
            stroke="#6d28d9"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M 16,74 C 42,68 48,36 78,40 C 104,44 112,12 136,18"
            fill="none"
            stroke="#a855f7"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Hàng giác hút hồng phát sáng dọc bụng xúc tu */}
          {[
            [38, 63],
            [52, 50],
            [68, 43],
            [86, 42],
            [104, 34],
            [120, 22],
          ].map(([sx, sy], i) => (
            <circle key={i} cx={sx} cy={sy} r="2.8" fill="#f472b6" stroke="#fdf2f8" strokeWidth="0.9" />
          ))}
          <circle cx="136" cy="18" r="4" fill="#c084fc" stroke="#ffffff" strokeWidth="1" />
          <line x1="136" y1="22" x2="136" y2="68" stroke="#f5d0fe" strokeWidth="1.2" />
          <path d="M 136,68 C 136,74 130,74 131,69" fill="none" stroke="#f472b6" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'valkyrie_wings' && (
        /* 5. CHIẾN NỮ VALKYRIE: ĐÔI CÁNH THIÊN THẦN TRẮNG MUỐT & HÀO QUANG HALO */
        <g filter={`url(#glow_${uid})`}>
          <path d="M 16,74 L 130,16" stroke={`url(#gold_${uid})`} strokeWidth="4.8" strokeLinecap="round" />
          {/* Đôi Cánh Thiên Thần Trắng Tuyết Viền Vàng */}
          <path
            d="M 46,54 C 28,36 22,18 38,12 C 44,24 52,36 60,46 Z"
            fill="#ffffff"
            stroke="#facc15"
            strokeWidth="1.5"
          />
          <path
            d="M 50,56 C 62,72 78,76 86,64 C 74,58 64,52 56,48 Z"
            fill="#f8fafc"
            stroke="#facc15"
            strokeWidth="1.5"
          />
          {/* Vòng Halo Thánh Khiết lơ lửng trên ngọn thương */}
          <ellipse cx="132" cy="10" rx="9" ry="4" transform="rotate(-20 132 10)" fill="none" stroke="#fef08a" strokeWidth="2.4" />
          <polygon points="124,19 138,12 131,23" fill="#ffffff" stroke="#eab308" strokeWidth="1" />
          <line x1="135" y1="16" x2="135" y2="68" stroke="#ffffff" strokeWidth="1.2" />
          <path d="M 135,68 C 135,74 129,74 130,69" fill="none" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'divine_lotus' && (
        /* 6. CỬU PHẨM KIM LIÊN: ĐÓA SEN VÀNG 9 CÁNH BUNG NỞ NƠI NGỌN CẦN */
        <g filter={`url(#glow_${uid})`}>
          <path d="M 16,74 Q 72,42 124,18" fill="none" stroke="#10b981" strokeWidth="4.8" strokeLinecap="round" />
          {/* Đài sen nhỏ ở chuôi */}
          <circle cx="38" cy="60" r="6" fill="#f472b6" stroke="#fde047" strokeWidth="1.5" />
          {/* Đóa Cửu Phẩm Kim Liên bung nở rực rỡ ở ngọn */}
          <g transform="translate(128, 16)">
            <ellipse cx="-6" cy="-2" rx="7" ry="3.5" transform="rotate(-35)" fill="#f472b6" stroke="#fef08a" strokeWidth="1" />
            <ellipse cx="6" cy="2" rx="7" ry="3.5" transform="rotate(25)" fill="#f472b6" stroke="#fef08a" strokeWidth="1" />
            <ellipse cx="0" cy="-6" rx="4" ry="8" fill="#fde047" stroke="#ffffff" strokeWidth="1" />
            <circle cx="0" cy="0" r="4" fill="#fef08a" />
          </g>
          <line x1="128" y1="22" x2="128" y2="68" stroke="#fbcfe8" strokeWidth="1.2" />
          <path d="M 128,68 C 128,74 122,74 123,69" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* --- NHÓM L: NGŨ ĐẠI THẦN KHÍ VŨ TRỤ (MYTHIC) --- */}
      {shape === 'genesis_creation' && (
        /* 1. CẦN KHỞI NGUYÊN TỐI THƯỢNG: TRƯỢNG ÁNH SÁNG TẠO HÓA & VƯƠNG MIỆN ĐA SẮC */
        <g filter={`url(#glow_${uid})`}>
          {/* Tia năng lượng sáng thế xuyên suốt */}
          <path d="M 14,74 L 132,14" stroke={`url(#rainbow_${uid})`} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M 14,74 L 132,14" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 3" />
          {/* Đôi cánh tinh thể lơ lửng */}
          <polygon points="40,56 26,34 38,30 48,50" fill="#00f5d4" stroke="#ffffff" strokeWidth="1" />
          <polygon points="46,60 64,74 68,64 52,54" fill="#ff007f" stroke="#ffffff" strokeWidth="1" />
          {/* Quả cầu Sáng Thế & Vương Miện Khởi Nguyên */}
          <circle cx="132" cy="14" r="8" fill="#ffd700" stroke="#ffffff" strokeWidth="2" />
          <circle cx="132" cy="14" r="4" fill="#00f5d4" />
          <line x1="132" y1="22" x2="132" y2="68" stroke="#00f5d4" strokeWidth="1.4" strokeDasharray="3 1" />
          <polygon points="132,64 137,70 132,76 127,70" fill="#ffd700" stroke="#ffffff" strokeWidth="1" />
        </g>
      )}

      {shape === 'galaxy_orbit' && (
        /* 2. CẦN TINH CẦU NGÂN HÀ: 2 VÀNH ĐAI QUỸ ĐẠO SAO ELIP XOAY QUANH TRỤC VŨ TRỤ */
        <g filter={`url(#glow_${uid})`}>
          <path d="M 14,74 L 130,16" stroke="#6366f1" strokeWidth="5" strokeLinecap="round" />
          <path d="M 14,74 L 130,16" stroke="#e0e7ff" strokeWidth="1.8" strokeDasharray="4 4" />
          {/* Vành đai Sao Thổ 1 ở giữa thân */}
          <ellipse cx="68" cy="46" rx="18" ry="6" transform="rotate(-28 68 46)" fill="none" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="52" cy="54" r="2.5" fill="#fef08a" />
          {/* Tinh cầu Ngân Hà & 2 Vành Đai Đan Chéo ở Ngọn */}
          <ellipse cx="126" cy="18" rx="16" ry="5.5" transform="rotate(-25 126 18)" fill="none" stroke="#00f5d4" strokeWidth="2" />
          <ellipse cx="126" cy="18" rx="16" ry="5.5" transform="rotate(35 126 18)" fill="none" stroke="#f43f5e" strokeWidth="1.8" />
          <circle cx="126" cy="18" r="6.5" fill="#312e81" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="126" cy="18" r="2.5" fill="#ffffff" />
          <line x1="126" y1="25" x2="126" y2="68" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="2 2" />
          <polygon points="126,65 130,70 126,75 122,70" fill="#38bdf8" stroke="#ffffff" strokeWidth="1" />
        </g>
      )}

      {shape === 'chronos_timewheel' && (
        /* 3. CẦN THỜI KHÔNG CHRONOS: BÁNH RĂNG ĐỒNG HỒ VÀNG XOAY TRÒN & KIM THỜI GIAN */
        <g filter={`url(#glow_${uid})`}>
          {/* Quả lắc đồng hồ ở đuôi cán */}
          <line x1="16" y1="73" x2="10" y2="83" stroke="#fbbf24" strokeWidth="2" />
          <circle cx="10" cy="83" r="3.5" fill="#67e8f9" stroke="#fbbf24" strokeWidth="1.2" />

          <path d="M 16,73 L 132,14" stroke={`url(#gold_${uid})`} strokeWidth="5" strokeLinecap="round" />

          {/* Bánh Răng Đồng Hồ Thời Không Xoay ở Giữa Cần */}
          <g>
            <circle
              cx="56"
              cy="52"
              r="12"
              fill="#451a03"
              stroke="#fbbf24"
              strokeWidth="3.5"
              strokeDasharray="4 3"
            >
              {animated && (
                <animateTransform attributeName="transform" type="rotate" from="0 56 52" to="360 56 52" dur="5s" repeatCount="indefinite" />
              )}
            </circle>
            <circle cx="56" cy="52" r="7" fill="none" stroke="#67e8f9" strokeWidth="1" />
            {/* Kim giờ & kim phút */}
            <line x1="56" y1="52" x2="56" y2="44" stroke="#67e8f9" strokeWidth="2" strokeLinecap="round" />
            <line x1="56" y1="52" x2="62" y2="52" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          </g>

          {/* Mũi kim Thời Không ở ngọn cần */}
          <polygon points="124,18 142,8 134,20 138,24" fill="#67e8f9" stroke="#fbbf24" strokeWidth="1.5" />
          <line x1="136" y1="16" x2="136" y2="68" stroke="#67e8f9" strokeWidth="1.3" />
          <path d="M 136,68 C 136,74 130,74 131,69" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'yggdrasil_tree' && (
        /* 4. CẦN THẾ GIỚI THỤ YGGDRASIL: CỘI RỄ THẦN THỤ ÔM NGỌC SINH MỆNH & TÁN LÁ THẦN */
        <g filter={`url(#glow_${uid})`}>
          {/* 2 nhánh thân gỗ thần thụ đan xoắn vào nhau */}
          <path d="M 14,75 C 40,66 56,36 84,38 C 104,40 116,18 132,14" fill="none" stroke="#047857" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M 18,77 C 44,50 64,62 88,32 C 106,12 118,28 132,14" fill="none" stroke="#10b981" strokeWidth="3.5" strokeLinecap="round" />
          {/* Viên Ngọc Sinh Mệnh Cửu Giới ở nút giao */}
          <circle cx="62" cy="48" r="6" fill="#fbbf24" stroke="#ffffff" strokeWidth="1.5" />
          {/* Tán lá thần Yggdrasil phát sáng ở đỉnh */}
          <circle cx="126" cy="14" r="9" fill="#059669" />
          <circle cx="134" cy="12" r="8" fill="#10b981" />
          <circle cx="130" cy="8" r="6" fill="#6ee7b7" />
          <circle cx="132" cy="13" r="2.5" fill="#fef08a" />
          <line x1="134" y1="20" x2="134" y2="68" stroke="#a7f3d0" strokeWidth="1.3" />
          <path d="M 134,68 C 134,74 128,74 129,69" fill="none" stroke="#34d399" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {shape === 'singularity_void' && (
        /* 5. CẦN LỖ ĐEN VÔ CỰC (SINGULARITY): LỖ ĐEN VŨ TRỤ & ĐĨA BỒI TỤ XOÁY CUỘN */
        <g filter={`url(#glow_${uid})`}>
          {/* Trục không gian bị bẻ cong */}
          <path d="M 14,74 Q 68,52 126,18" fill="none" stroke="#581c87" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M 14,74 Q 68,52 126,18" fill="none" stroke="#ec4899" strokeWidth="2" strokeDasharray="4 3" />

          {/* Lỗ Đen Phụ ở Máy Câu */}
          <ellipse cx="52" cy="56" rx="11" ry="5" transform="rotate(-25 52 56)" fill="none" stroke="#06b6d4" strokeWidth="2" />
          <circle cx="52" cy="56" r="5" fill="#020617" stroke="#ec4899" strokeWidth="1.5" />

          {/* ĐẠI LỖ ĐEN VÔ CỰC (EVENT HORIZON) Ở NGỌN CẦN */}
          <g>
            {/* Đĩa bồi tụ xoáy (Accretion Disk) */}
            <ellipse cx="126" cy="18" rx="18" ry="7" transform="rotate(-22 126 18)" fill="none" stroke="#ec4899" strokeWidth="2.8" />
            <ellipse cx="126" cy="18" rx="14" ry="4.5" transform="rotate(-22 126 18)" fill="none" stroke="#06b6d4" strokeWidth="1.8" />
            {/* Tia bức xạ cực (Relativistic Jets) */}
            <line x1="120" y1="4" x2="132" y2="32" stroke="#f472b6" strokeWidth="1.5" strokeDasharray="2 2" />
            {/* Chân trời sự kiện đen tuyệt đối */}
            <circle cx="126" cy="18" r="7.5" fill="#000000" stroke="#ffffff" strokeWidth="1.5">
              {animated && <animate attributeName="r" values="6.8;8.2;6.8" dur="1.6s" repeatCount="indefinite" />}
            </circle>
          </g>

          <line x1="126" y1="26" x2="126" y2="68" stroke="#ec4899" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="126" cy="70" r="3.5" fill="#000000" stroke="#06b6d4" strokeWidth="1.5" />
        </g>
      )}

      {/* 4. LỚP PHỦ ÁNH KIM (SPECULAR SHEEN), KHOEN FUJI, MÁY CÂU SPINNING & HẠT HÀO QUANG */}
      {/* Đường viền phản quang dọc thân cần tạo độ bóng kim loại/sơn mài */}
      {shape !== 'thunder_bolt' && shape !== 'kraken_tentacle' && shape !== 'yggdrasil_tree' && (
        <path
          d="M 41,53 Q 84,30 128,16"
          fill="none"
          stroke={`url(#sheen_${uid})`}
          strokeWidth="1.25"
          strokeLinecap="round"
          opacity="0.72"
        />
      )}

      {/* Nắp chuôi bọc đồng/kim loại & vòng cố định tay cầm */}
      <circle cx="14.5" cy="74.5" r="3.4" fill={guardCol} stroke="#0f172a" strokeWidth="0.9" />
      <circle cx="13.8" cy="73.7" r="1.1" fill="#ffffff" opacity="0.85" />
      <line x1="35" y1="54.5" x2="39.5" y2="60" stroke={guardCol} strokeWidth="2.4" strokeLinecap="round" />

      {/* Dàn khoen Fuji ánh kim sáng bóng (cho các nhóm cần chưa có khoen riêng) */}
      {shape !== 'iron_pipe' &&
        shape !== 'sport_light' &&
        shape !== 'flex_fiber' &&
        shape !== 'pro_carbon' &&
        shape !== 'chrome_blade' &&
        shape !== 'copper_spiral' && (
          <g>
            {[
              [66, 44, 2.2],
              [91, 33, 1.85],
              [113, 23, 1.55],
            ].map(([gx, gy, gr], idx) => (
              <g key={idx}>
                <line x1={gx - 1.5} y1={gy - 2.4} x2={gx} y2={gy} stroke="#0f172a" strokeWidth="1.2" />
                <circle cx={gx} cy={gy} r={gr} fill="none" stroke={st.guide} strokeWidth="1.2" />
                <circle cx={gx - 0.6} cy={gy - 0.6} r="0.6" fill="#ffffff" />
              </g>
            ))}
          </g>
        )}

      {/* Máy câu Spinning gắn thực tế trên giá đỡ (ưu tiên theo reelId đang trang bị) */}
      {mountedReel && !hasBespokeCenterReel && (
        <g transform="translate(46, 65)">
          {/* Chân đế máy câu bám chặt vào cần */}
          <path d="M -6,-9 L -2,-2" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M -6,-9 L -2,-2" stroke={mountedReel.accentColor} strokeWidth="1.5" strokeLinecap="round" />
          {/* Ống cước (Spool) với sợi cước lóng lánh */}
          <rect
            x="-9.5"
            y="-4.5"
            width="6.5"
            height="9"
            rx="2"
            fill={mountedReel.spoolColor}
            stroke="#0f172a"
            strokeWidth="1.1"
          />
          <line x1="-8.5" y1="-2" x2="-4" y2="-2" stroke="#e0f2fe" strokeWidth="0.9" opacity="0.85" />
          <line x1="-8.5" y1="0" x2="-4" y2="0" stroke="#ffffff" strokeWidth="0.9" opacity="0.9" />
          <line x1="-8.5" y1="2" x2="-4" y2="2" stroke="#bae6fd" strokeWidth="0.9" opacity="0.85" />
          {/* Dây gọng bẫy cước (Bail wire) */}
          <path d="M -9,-4.5 Q -12,0 -9,4.5" fill="none" stroke={mountedReel.accentColor} strokeWidth="1.1" />
          {/* Thân hộp số máy câu */}
          <ellipse cx="0.5" cy="0.5" rx="6.2" ry="5.2" fill={mountedReel.bodyColor} stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="-0.6" cy="-1.2" rx="3.2" ry="1.6" fill="#ffffff" opacity="0.32" />
          <circle cx="0.5" cy="0.5" r="2.2" fill={mountedReel.accentColor} stroke="#0f172a" strokeWidth="0.7" />
          {/* Tay quay & núm vặn */}
          <path d="M 1,0.5 L 7.5,5.5" stroke={mountedReel.crankColor} strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="8" cy="6" r="2.1" fill={mountedReel.accentColor} stroke="#0f172a" strokeWidth="0.8" />
          {mountedReel.glowColor && (
            <circle cx="0.5" cy="0.5" r="8" fill="none" stroke={mountedReel.glowColor} strokeWidth="0.9" opacity="0.55" />
          )}
        </g>
      )}

      {/* Ánh sáng lóe nhỏ trên dây cước câu */}
      <circle cx="134" cy="46" r="1.2" fill="#ffffff" opacity="0.75">
        {animated && <animate attributeName="opacity" values="0.2;0.95;0.2" dur="2.1s" repeatCount="indefinite" />}
      </circle>

      {/* Hiệu ứng hạt năng lượng & sao lấp lánh cho cần SR / SSR / UR / MYTHIC */}
      {isSRPlus && animated && (
        <g>
          <circle cx="48" cy="24" r="1.5" fill={tipCol}>
            <animate attributeName="cy" values="28;16;28" dur="2.2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.2;1;0.2" dur="2.2s" repeatCount="indefinite" />
          </circle>
          <circle cx="94" cy="54" r="1.8" fill={accentCol}>
            <animate attributeName="cy" values="58;44;58" dur="2.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.9;0.2;0.9" dur="2.6s" repeatCount="indefinite" />
          </circle>
          <circle cx="112" cy="12" r="1.4" fill="#ffffff">
            <animate attributeName="opacity" values="0.15;1;0.15" dur="1.5s" repeatCount="indefinite" />
          </circle>
          {isHighTier && (
            <>
              <polygon points="140,4 141,7.5 144.5,8.5 141,9.5 140,13 139,9.5 135.5,8.5 139,7.5" fill="#ffffff">
                <animate attributeName="opacity" values="0.2;1;0.2" dur="1.6s" repeatCount="indefinite" />
              </polygon>
              <polygon points="74,16 74.8,18.4 77.2,19.2 74.8,20 74,22.4 73.2,20 70.8,19.2 73.2,18.4" fill={tipCol}>
                <animate attributeName="opacity" values="0.9;0.15;0.9" dur="2.0s" repeatCount="indefinite" />
              </polygon>
            </>
          )}
        </g>
      )}
    </svg>
  );
});

// =========================================================================
// MÁY CÂU / LẪY QUAY (REEL VISUAL — ĐỦ 8 LOẠI TRONG REELS)
// =========================================================================

export interface ReelVisualProps {
  reelId: string;
  size?: number;
  spinning?: boolean;
  spinAngle?: number;
}

/**
 * Minh họa cơ khí cao cấp cho toàn bộ 8 Máy Câu / Lẫy Quay trong REELS:
 * Chân đế gắn cần, hộp số chạm khắc/carbon/gỗ, ống cước lóng lánh sợi cước,
 * gọng bẫy cước (bail arm), bánh sao chỉnh lực (star drag) & tay quay chuyển động mượt mà!
 */
export const ReelVisual: React.FC<ReelVisualProps> = React.memo(({
  reelId,
  size = 72,
  spinning = false,
  spinAngle = 0,
}) => {
  const uid = useId().replace(/:/g, '');
  const reel: ReelDef = REEL_BY_ID[reelId] ?? REEL_BY_ID.reel_wood;
  const st = reel.style;
  const isHigh = reel.rarity === 'SR' || reel.rarity === 'SSR' || reel.rarity === 'UR' || reel.rarity === 'MYTHIC';
  const isMythic = reel.rarity === 'MYTHIC';
  const isDragon = st === 'dragon';
  const isCarbon = st === 'carbon';
  const isWood = st === 'wood';
  const isBamboo = st === 'bamboo';
  const isClay = st === 'clay';
  const isIron = st === 'iron';
  const isBrass = st === 'brass';
  const isRoyal = st === 'royal';
  const isCoral = st === 'coral';
  const isSport = st === 'sport' || st === 'steel';
  const isAmber = st === 'amber';
  const isMoon = st === 'moon';
  const isCrystal = st === 'crystal' || st === 'leviathan';
  const isAmethyst = st === 'amethyst';
  const isPearl = st === 'pearl';
  const isThunder = st === 'thunder';
  const isMagma = st === 'magma';
  const isSapphire = st === 'sapphire' || st === 'poseidon';
  const isPhoenix = st === 'phoenix';
  const isChronos = st === 'chronos';
  const isGenesis = st === 'genesis';
  const isSingularity = st === 'singularity';
  const glow = reel.glowColor;

  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      style={{ overflow: 'visible', display: 'block', userSelect: 'none' }}
    >
      <defs>
        <linearGradient id={`rbody_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={reel.accentColor} stopOpacity="0.45" />
          <stop offset="28%" stopColor={reel.bodyColor} />
          <stop offset="85%" stopColor={reel.bodyColor} />
          <stop offset="100%" stopColor="#090d16" />
        </linearGradient>

        <linearGradient id={`rspool_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="24%" stopColor={reel.spoolColor} />
          <stop offset="76%" stopColor={reel.spoolColor} />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <linearGradient id={`rline_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#e0f2fe" />
          <stop offset="45%" stopColor="#7dd3fc" />
          <stop offset="55%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>

        <linearGradient id={`rcrank_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor={reel.crankColor} />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>

        <radialGradient id={`raura_${uid}`} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor={glow ?? reel.accentColor} stopOpacity={isMythic ? '0.52' : isHigh ? '0.34' : '0.12'} />
          <stop offset="70%" stopColor={glow ?? reel.bodyColor} stopOpacity="0.06" />
          <stop offset="100%" stopColor={reel.bodyColor} stopOpacity="0" />
        </radialGradient>

        {isCarbon && (
          <pattern id={`rcarb_${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#18181b" />
            <rect x="0" y="0" width="3" height="3" fill="#27272a" />
            <rect x="3" y="3" width="3" height="3" fill="#27272a" />
          </pattern>
        )}

        <filter id={`rglow_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation={isMythic ? '2.8' : '1.8'} result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Hào quang nền theo bậc máy câu */}
      <circle cx="48" cy="50" r="44" fill={`url(#raura_${uid})`} />

      {/* Vòng quỹ đạo / Pháp trận đặc biệt cho 4 Máy MYTHIC */}
      {isMythic && (
        <g opacity="0.85">
          {isChronos ? (
            <>
              <circle cx="52" cy="50" r="39" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeDasharray="5 3">
                <animateTransform attributeName="transform" type="rotate" from="0 52 50" to="360 52 50" dur="10s" repeatCount="indefinite" />
              </circle>
              <circle cx="52" cy="50" r="33" fill="none" stroke="#67e8f9" strokeWidth="1.2" strokeDasharray="2 5">
                <animateTransform attributeName="transform" type="rotate" from="360 52 50" to="0 52 50" dur="7s" repeatCount="indefinite" />
              </circle>
            </>
          ) : isSingularity ? (
            <>
              <ellipse cx="48" cy="50" rx="43" ry="14" transform="rotate(-18 48 50)" fill="none" stroke="#a855f7" strokeWidth="2.4" />
              <ellipse cx="48" cy="50" rx="39" ry="11" transform="rotate(-18 48 50)" fill="none" stroke="#06b6d4" strokeWidth="1.3" strokeDasharray="6 3">
                <animateTransform attributeName="transform" type="rotate" from="-18 48 50" to="342 48 50" dur="6s" repeatCount="indefinite" />
              </ellipse>
              <ellipse cx="48" cy="50" rx="36" ry="13" transform="rotate(24 48 50)" fill="none" stroke="#ec4899" strokeWidth="1.2" strokeDasharray="3 4" />
            </>
          ) : isGenesis ? (
            <>
              <ellipse cx="48" cy="50" rx="42" ry="16" transform="rotate(-22 48 50)" fill="none" stroke="#ffd700" strokeWidth="2" strokeDasharray="6 2">
                <animateTransform attributeName="transform" type="rotate" from="-22 48 50" to="338 48 50" dur="8s" repeatCount="indefinite" />
              </ellipse>
              <ellipse cx="48" cy="50" rx="40" ry="15" transform="rotate(22 48 50)" fill="none" stroke="#00f5d4" strokeWidth="1.6" strokeDasharray="4 3" />
              <polygon points="84,18 86,24 92,26 86,28 84,34 82,28 76,26 82,24" fill="#ffd700" />
            </>
          ) : (
            <>
              <ellipse cx="48" cy="50" rx="42" ry="15" transform="rotate(-24 48 50)" fill="none" stroke="#00f5d4" strokeWidth="1.6" strokeDasharray="5 3">
                <animateTransform attributeName="transform" type="rotate" from="-24 48 50" to="336 48 50" dur="9s" repeatCount="indefinite" />
              </ellipse>
              <ellipse cx="48" cy="50" rx="38" ry="13" transform="rotate(28 48 50)" fill="none" stroke="#f472b6" strokeWidth="1.2" strokeDasharray="3 4" />
            </>
          )}
        </g>
      )}

      {/* 1. CHÂN ĐẾ GẮN CẦN (REEL FOOT & STEM) */}
      <g>
        <path
          d="M 28,11 C 36,9 58,9 66,11 C 68,12 68,16 64,16 L 54,16 C 51,18 52,26 55,31 L 45,33 C 43,26 43,19 39,16 L 30,16 C 26,16 26,12 28,11 Z"
          fill={`url(#rbody_${uid})`}
          stroke="#090d16"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <line x1="33" y1="12.5" x2="61" y2="12.5" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
        <circle cx="34" cy="13.5" r="1.4" fill={reel.accentColor} />
        <circle cx="60" cy="13.5" r="1.4" fill={reel.accentColor} />
      </g>

      {/* 2. ỐNG CƯỚC PHÍA TRƯỚC (FRONT SPOOL) + SỢI CƯỚC LÓNG LÁNH */}
      <g>
        {/* Núm chỉnh lực trước (Front Drag Knob) */}
        <path
          d="M 10,45 L 16,42 L 16,60 L 10,57 Z"
          fill={reel.accentColor}
          stroke="#090d16"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Thân ống cước & mép vành kim loại */}
        <rect
          x="16"
          y="34"
          width="21"
          height="34"
          rx="4"
          fill={`url(#rspool_${uid})`}
          stroke="#090d16"
          strokeWidth="2.2"
        />
        {/* Cuộn dây cước monofilament quấn đều lấp lánh */}
        <rect x="20.5" y="38.5" width="12.5" height="25" rx="1.5" fill={`url(#rline_${uid})`} opacity="0.92" />
        <g stroke="#ffffff" strokeWidth="0.9" opacity="0.65">
          <line x1="21" y1="42" x2="32.5" y2="42" />
          <line x1="21" y1="46" x2="32.5" y2="46" />
          <line x1="21" y1="50" x2="32.5" y2="50" />
          <line x1="21" y1="54" x2="32.5" y2="54" />
          <line x1="21" y1="58" x2="32.5" y2="58" />
        </g>
        {/* Lỗ tản nhiệt CNC trên vành spool (Sport/Carbon/Royal/Dragon) */}
        {(isSport || isCarbon || isRoyal || isDragon) && (
          <g fill="#0f172a" opacity="0.72">
            <circle cx="18.5" cy="41" r="1.1" />
            <circle cx="18.5" cy="51" r="1.1" />
            <circle cx="18.5" cy="61" r="1.1" />
            <circle cx="34.5" cy="41" r="1.1" />
            <circle cx="34.5" cy="51" r="1.1" />
            <circle cx="34.5" cy="61" r="1.1" />
          </g>
        )}
        {/* Mép sáng bóng ống cước */}
        <line x1="18" y1="36.5" x2="35" y2="36.5" stroke="#ffffff" strokeWidth="1.4" opacity="0.78" strokeLinecap="round" />
      </g>

      {/* 3. GỌNG BẪY CƯỚC (BAIL WIRE ARM & LINE ROLLER) */}
      <g>
        <path
          d="M 37,33 C 27,26 14,31 13,44 C 12,59 17,73 35,70"
          fill="none"
          stroke="#090d16"
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        <path
          d="M 37,33 C 27,26 14,31 13,44 C 12,59 17,73 35,70"
          fill="none"
          stroke={reel.accentColor}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        {/* Con lăn dẫn dây (Line Roller) */}
        <circle cx="29" cy="29.5" r="3.4" fill="#fbbf24" stroke="#090d16" strokeWidth="1.3" />
        <circle cx="28.3" cy="28.8" r="1.1" fill="#ffffff" />
      </g>

      {/* 4. THÂN HỘP SỐ CHÍNH (SCULPTED GEARBOX HOUSING) */}
      <g filter={isHigh ? `url(#rglow_${uid})` : undefined}>
        <path
          d="M 36,33 C 42,27 64,26 74,36 C 82,45 81,62 71,71 C 61,78 44,75 37,68 Z"
          fill={isCarbon ? `url(#rcarb_${uid})` : `url(#rbody_${uid})`}
          stroke="#090d16"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Viền vát phản quang sáng bóng */}
        <path
          d="M 41,34 C 48,29 63,30 70,38"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.8"
          opacity="0.58"
          strokeLinecap="round"
        />

        {/* Họa tiết đặc trưng từng dòng máy */}
        {isWood && (
          <g stroke="#451a03" strokeWidth="1.1" fill="none" opacity="0.55">
            <path d="M 42,40 Q 56,36 72,44" />
            <path d="M 41,52 Q 56,48 74,56" />
            <path d="M 42,64 Q 56,60 69,67" />
          </g>
        )}
        {isBamboo && (
          <g stroke="#3f6212" strokeWidth="1.5" fill="none" opacity="0.72">
            <path d="M 43,37 L 43,69 M 56,34 L 56,72 M 69,39 L 69,66" />
            <path d="M 39,51 L 76,51" stroke="#bef264" strokeWidth="1.2" />
          </g>
        )}
        {isClay && (
          <g stroke="#2dd4bf" strokeWidth="1.6" fill="none" opacity="0.85">
            <path d="M 42,43 Q 56,35 70,45" />
            <path d="M 42,61 Q 56,69 70,59" />
          </g>
        )}
        {isIron && (
          <g fill="#cbd5e1" opacity="0.8">
            <circle cx="43" cy="39" r="1.7" />
            <circle cx="69" cy="39" r="1.7" />
            <circle cx="43" cy="65" r="1.7" />
            <circle cx="69" cy="65" r="1.7" />
          </g>
        )}
        {isBrass && (
          <g opacity="0.85">
            <circle cx="56" cy="52" r="14" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeDasharray="3 2.5" />
            <circle cx="43" cy="40" r="1.6" fill="#fef08a" />
            <circle cx="43" cy="64" r="1.6" fill="#fef08a" />
            <circle cx="71" cy="52" r="1.6" fill="#fef08a" />
          </g>
        )}
        {isSport && (
          <g stroke={reel.accentColor} strokeWidth="2" strokeLinecap="round" opacity="0.9">
            <path d="M 41,42 L 66,36" />
            <path d="M 43,66 L 69,61" />
          </g>
        )}
        {isAmber && (
          <g stroke="#fef08a" strokeWidth="1.5" fill="none" opacity="0.85">
            <polygon points="56,38 66,52 56,66 46,52" />
            <circle cx="56" cy="52" r="3" fill="#fef08a" stroke="none" opacity="0.7" />
          </g>
        )}
        {isCarbon && (
          <path d="M 40,38 L 69,36 L 75,50" fill="none" stroke="#ef4444" strokeWidth="2.1" strokeLinecap="round" />
        )}
        {isCoral && (
          <g stroke="#fb7185" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M 43,64 Q 48,54 44,44 M 46,54 Q 52,50 54,44" />
            <circle cx="44" cy="43" r="1.8" fill="#fbcfe8" stroke="none" />
            <circle cx="54" cy="43" r="1.6" fill="#5eead4" stroke="none" />
          </g>
        )}
        {isMoon && (
          <g fill="#e2e8f0" opacity="0.9">
            <path d="M 52,38 A 14,14 0 1,0 64,63 A 10,10 0 1,1 52,38 Z" fill="#93c5fd" />
          </g>
        )}
        {isCrystal && (
          <g stroke="#e0f2fe" strokeWidth="1.4" fill="none" opacity="0.9">
            <polygon points="56,35 68,45 64,63 48,63 44,45" />
            <line x1="56" y1="35" x2="56" y2="69" stroke="#67e8f9" strokeWidth="1.1" />
          </g>
        )}
        {isAmethyst && (
          <g stroke="#e9d5ff" strokeWidth="1.4" fill="none">
            <polygon points="48,40 56,34 64,40 60,52 52,52" fill="#a855f7" opacity="0.65" />
            <polygon points="45,62 56,52 67,62 56,69" fill="#c084fc" opacity="0.55" />
          </g>
        )}
        {isPearl && (
          <g>
            <circle cx="56" cy="52" r="14" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="3 3" />
            <circle cx="45" cy="44" r="2.2" fill="#ffffff" />
            <circle cx="67" cy="44" r="2.2" fill="#ffffff" />
            <circle cx="45" cy="60" r="2.2" fill="#ffffff" />
            <circle cx="67" cy="60" r="2.2" fill="#ffffff" />
          </g>
        )}
        {isRoyal && (
          <g>
            <circle cx="56" cy="52" r="15.5" fill="none" stroke="#fbbf24" strokeWidth="1.8" />
            <circle cx="56" cy="52" r="12.5" fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="2 3" />
          </g>
        )}
        {isThunder && (
          <g stroke="#facc15" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="46,38 56,48 50,53 64,65" />
            <polyline points="30,32 34,25 39,29 44,21" stroke="#38bdf8" strokeWidth="1.5" />
          </g>
        )}
        {isMagma && (
          <g stroke="#f97316" strokeWidth="1.9" fill="none" strokeLinecap="round">
            <path d="M 41,44 L 51,49 L 47,60 L 58,68" />
            <path d="M 72,42 L 62,50 L 68,61" stroke="#fde047" strokeWidth="1.4" />
          </g>
        )}
        {isSapphire && (
          <g stroke="#38bdf8" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M 43,45 Q 56,36 69,45" />
            <path d="M 43,59 Q 56,68 69,59" />
            <path d="M 56,37 L 56,67 M 50,42 L 56,37 L 62,42" stroke="#fde047" strokeWidth="1.4" />
          </g>
        )}
        {isPhoenix && (
          <g stroke="#fef08a" strokeWidth="1.6" fill="none" strokeLinecap="round">
            <path d="M 42,40 C 48,32 62,32 72,42" stroke="#fb923c" strokeWidth="2.2" />
            <path d="M 43,64 C 52,72 64,70 72,60" />
          </g>
        )}
        {isDragon && (
          <g stroke="#facc15" strokeWidth="1.5" fill="none" strokeLinecap="round">
            <path d="M 42,42 Q 49,36 56,40 Q 64,34 72,42" />
            <path d="M 42,64 Q 52,70 64,66" />
            <polyline points="28,34 32,26 37,30 41,22" stroke="#38bdf8" strokeWidth="1.4" />
          </g>
        )}
        {isMythic && (
          <g>
            <circle cx="56" cy="52" r="15" fill="none" stroke={reel.accentColor} strokeWidth="1.5" strokeDasharray="4 2" />
            <circle cx="44" cy="40" r="1.5" fill="#fde047" />
            <circle cx="71" cy="43" r="1.3" fill={reel.crankColor} />
            <circle cx="68" cy="66" r="1.4" fill={reel.spoolColor} />
          </g>
        )}
      </g>

      {/* 5. BÁNH RĂNG SAO HÃM LỰC (STAR DRAG CLUTCH) */}
      <g transform={`rotate(${spinAngle * 0.35} 56 52)`}>
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <rect
            key={deg}
            x="54"
            y="38"
            width="4"
            height="28"
            rx="2"
            fill={reel.accentColor}
            stroke="#090d16"
            strokeWidth="1.1"
            transform={`rotate(${deg} 56 52)`}
            opacity="0.88"
          />
        ))}
      </g>

      {/* 6. TRỤC QUAY & TAY QUAY (ROTATING CRANK HANDLE + KNOB) */}
      <g transform={!spinning ? `rotate(${spinAngle} 56 52)` : undefined}>
        {spinning && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 56 52"
            to="360 56 52"
            dur="1.05s"
            repeatCount="indefinite"
          />
        )}
        {/* Đối trọng phía sau tay quay */}
        <line x1="56" y1="52" x2="46" y2="45" stroke="#090d16" strokeWidth="5.2" strokeLinecap="round" />
        <line x1="56" y1="52" x2="46" y2="45" stroke={reel.accentColor} strokeWidth="2.6" strokeLinecap="round" />

        {/* Cánh tay quay chính */}
        <path
          d="M 56,52 L 77,67"
          stroke="#090d16"
          strokeWidth="7.2"
          strokeLinecap="round"
        />
        <path
          d="M 56,52 L 77,67"
          stroke={`url(#rcrank_${uid})`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <line x1="59" y1="53" x2="74" y2="64" stroke="#ffffff" strokeWidth="1" opacity="0.6" strokeLinecap="round" />

        {/* Trục trung tâm (Center Cap Jewel / Nut) */}
        <circle cx="56" cy="52" r="7.5" fill={reel.bodyColor} stroke="#090d16" strokeWidth="2" />
        <circle cx="56" cy="52" r="4.5" fill={reel.spoolColor} stroke={reel.accentColor} strokeWidth="1.3" />
        <circle cx="54.8" cy="50.8" r="1.5" fill="#ffffff" />

        {/* Núm nắm tay quay công thái học (Ergonomic Knob) */}
        <g transform="translate(79, 69) rotate(35)">
          <rect
            x="-5.5"
            y="-8.5"
            width="11"
            height="17"
            rx="5"
            fill={reel.crankColor}
            stroke="#090d16"
            strokeWidth="2"
          />
          <rect x="-2.2" y="-6.5" width="2.6" height="13" rx="1.2" fill="#ffffff" opacity="0.4" />
          <line x1="-5" y1="0" x2="5" y2="0" stroke={reel.accentColor} strokeWidth="1.6" />
        </g>
      </g>

      {/* Tia sáng lấp lánh cho máy SR / SSR / UR / MYTHIC */}
      {isHigh && (
        <g fill="#ffffff">
          <polygon points="82,22 83.2,26 87,27 83.2,28 82,32 80.8,28 77,27 80.8,26">
            <animate attributeName="opacity" values="0.25;1;0.25" dur="1.5s" repeatCount="indefinite" />
          </polygon>
          <polygon points="18,22 18.9,24.8 21.5,25.5 18.9,26.2 18,29 17.1,26.2 14.5,25.5 17.1,24.8" fill={glow ?? '#fde047'}>
            <animate attributeName="opacity" values="1;0.2;1" dur="1.9s" repeatCount="indefinite" />
          </polygon>
        </g>
      )}
    </svg>
  );
});

// =========================================================================
// PHAO CÂU (BOBBER VISUAL — ĐỦ 10 LOẠI TRONG BOBBERS)
// =========================================================================

export interface BobberVisualProps {
  bobberId: string;
  size?: number;
  animated?: boolean;
  /** Màu vòng sóng nước ngoài (mặc định theo màu biển chuẩn, có thể tùy biến theo từng vùng câu) */
  waterColor?: string;
  /** Màu gợn sáng bên trong vòng sóng */
  rippleColor?: string;
  /** Trạng thái phao: bình thường, chờ cá, cá rỉa nhẹ, hoặc cá cắn mạnh tung bọt nước */
  state?: 'idle' | 'wait' | 'nibble' | 'bite';
}

/**
 * Minh họa mỹ thuật vector cho cả 10 loại Phao Câu (classic, gourd, duck, lotus, lantern,
 * starfish, crystal, koi, dragon, galaxy) kèm gợn sóng nước, nhịp nhấp nhô, bọt nước tung tóe khi cắn câu & hào quang phát sáng!
 */
export const BobberVisual: React.FC<BobberVisualProps> = React.memo(({
  bobberId,
  size = 56,
  animated = true,
  waterColor = '#7dd3fc',
  rippleColor = '#e0f2fe',
  state = 'idle',
}) => {
  const uid = useId().replace(/:/g, '');
  const bob: BobberDef =
    BOBBER_BY_ID[bobberId] ??
    BOBBERS.find((b) => b.shape === bobberId) ??
    BOBBERS[0];
  const shape = bob.shape;
  const isBite = state === 'bite';
  const isNibble = state === 'nibble';
  const ringStroke = isBite ? '#fde047' : waterColor;
  const innerStroke = isBite ? '#ffffff' : rippleColor;
  const rippleDur = isBite ? '0.65s' : isNibble ? '1.1s' : '2.6s';
  const bobValues = isBite
    ? '0,6; 0,-3; 0,8; 0,-1; 0,6'
    : isNibble
      ? '0,1.5; 0,-1.5; 0,3; 0,-1; 0,1.5'
      : '0,1; 0,-3.5; 0,1';
  const bobDur = isBite ? '0.52s' : isNibble ? '0.85s' : '2.4s';

  return (
    <svg
      viewBox="0 0 80 80"
      width={size}
      height={size}
      style={{ overflow: 'visible', display: 'block', userSelect: 'none' }}
    >
      <defs>
        <radialGradient id={`bglow_${uid}`} cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor={bob.glow ?? bob.primary} stopOpacity={bob.glow ? '0.52' : '0.16'} />
          <stop offset="65%" stopColor={bob.glow ?? bob.secondary} stopOpacity="0.08" />
          <stop offset="100%" stopColor={bob.primary} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`bmain_${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="30%" stopColor={bob.primary} />
          <stop offset="100%" stopColor={bob.secondary} />
        </linearGradient>

        <filter id={`bflt_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Vòng hào quang nền cho phao phát sáng */}
      <circle cx="40" cy="40" r="35" fill={`url(#bglow_${uid})`} />

      {/* Vòng sóng nước lăn tăn bên dưới phao */}
      <g fill="none">
        <ellipse cx="40" cy="65" rx={isBite ? 26 : 22} ry={isBite ? 7.5 : 6} stroke={ringStroke} strokeWidth={isBite ? '2.2' : '1.6'} opacity="0.72">
          {animated && (
            <>
              <animate attributeName="rx" values={isBite ? '14;34;14' : isNibble ? '15;25;15' : '16;28;16'} dur={rippleDur} repeatCount="indefinite" />
              <animate attributeName="opacity" values={isBite ? '0.95;0.15;0.95' : '0.72;0.15;0.72'} dur={rippleDur} repeatCount="indefinite" />
            </>
          )}
        </ellipse>
        <ellipse cx="40" cy="65" rx={isBite ? 17 : 13} ry={isBite ? 4.8 : 3.5} stroke={innerStroke} strokeWidth={isBite ? '1.6' : '1.2'} opacity="0.65">
          {animated && <animate attributeName="rx" values={isBite ? '9;24;9' : '10;18;10'} dur={rippleDur} repeatCount="indefinite" />}
        </ellipse>
        {isBite && (
          <g stroke={innerStroke} strokeLinecap="round">
            <path d="M 22,58 Q 16,44 12,38" strokeWidth="2.2" opacity="0.9">
              {animated && <animate attributeName="opacity" values="1;0.2;1" dur="0.55s" repeatCount="indefinite" />}
            </path>
            <path d="M 58,58 Q 64,44 68,38" strokeWidth="2.2" opacity="0.9">
              {animated && <animate attributeName="opacity" values="1;0.2;1" dur="0.55s" repeatCount="indefinite" />}
            </path>
            <path d="M 29,56 Q 25,41 21,31" strokeWidth="1.8" opacity="0.85" />
            <path d="M 51,56 Q 55,41 59,31" strokeWidth="1.8" opacity="0.85" />
            <circle cx="12" cy="34" r="2.2" fill={innerStroke} stroke="none" />
            <circle cx="68" cy="34" r="2.2" fill={innerStroke} stroke="none" />
            <circle cx="21" cy="27" r="1.8" fill={ringStroke} stroke="none" />
            <circle cx="59" cy="27" r="1.8" fill={ringStroke} stroke="none" />
          </g>
        )}
      </g>

      {/* Thân phao nổi bồng bềnh theo nhịp sóng */}
      <g filter={bob.glow || isBite ? `url(#bflt_${uid})` : undefined}>
        {animated && (
          <animateTransform
            attributeName="transform"
            type="translate"
            values={bobValues}
            dur={bobDur}
            repeatCount="indefinite"
          />
        )}

        {/* 1. CLASSIC — Phao Tròn Đỏ Trắng Kinh Điển */}
        {shape === 'classic' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#0f172a" strokeWidth="3.6" strokeLinecap="round" />
            <line x1="40" y1="9" x2="40" y2="65" stroke={bob.accent} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="40" cy="10" r="3" fill={bob.primary} stroke="#0f172a" strokeWidth="1.2" />
            <circle cx="40" cy="41" r="18" fill={bob.secondary} stroke="#0f172a" strokeWidth="2.2" />
            <path d="M 22,41 A 18,18 0 0,1 58,41 Z" fill={bob.primary} stroke="#0f172a" strokeWidth="2" />
            <rect x="21.5" y="39" width="37" height="4" rx="2" fill={bob.accent} stroke="#0f172a" strokeWidth="1.2" />
            <ellipse cx="33" cy="31" rx="4" ry="7" transform="rotate(28 33 31)" fill="#ffffff" opacity="0.72" />
          </g>
        )}

        {/* 2. GOURD — Phao Hồ Lô Tre Thủ Công */}
        {shape === 'gourd' && (
          <g>
            <line x1="40" y1="7" x2="40" y2="66" stroke="#1c1917" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="40" y1="8" x2="40" y2="65" stroke={bob.accent} strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="40" cy="47" r="15" fill={bob.primary} stroke="#1c1917" strokeWidth="2.1" />
            <circle cx="40" cy="29" r="10.5" fill={bob.primary} stroke="#1c1917" strokeWidth="2.1" />
            <ellipse cx="40" cy="48" rx="11" ry="11" fill={bob.secondary} opacity="0.35" />
            {/* Dây lụa xanh thắt eo hồ lô */}
            <path d="M 30,36 Q 40,39 50,36" fill="none" stroke={bob.accent} strokeWidth="3.8" strokeLinecap="round" />
            <path d="M 48,37 Q 55,44 53,51" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx="35" cy="26" rx="2.8" ry="5" transform="rotate(22 35 26)" fill="#ffffff" opacity="0.68" />
          </g>
        )}

        {/* 3. DUCK — Phao Vịt Vàng Dễ Thương */}
        {shape === 'duck' && (
          <g>
            <line x1="40" y1="54" x2="40" y2="67" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" />
            {/* Thân vịt vàng bồng bềnh */}
            <path
              d="M 18,45 C 18,37 28,36 37,37 C 49,37 59,41 58,50 C 57,58 46,61 36,61 C 24,61 17,54 18,45 Z"
              fill={bob.primary}
              stroke="#78350f"
              strokeWidth="2"
            />
            {/* Đuôi vểnh & cánh xinh */}
            <path d="M 19,44 L 13,38 L 22,40 Z" fill={bob.primary} stroke="#78350f" strokeWidth="1.6" />
            <path d="M 28,47 Q 37,43 44,50 Q 36,56 28,47 Z" fill="#eab308" stroke="#92400e" strokeWidth="1.3" />
            {/* Đầu vịt tròn */}
            <circle cx="46" cy="31" r="11.5" fill={bob.primary} stroke="#78350f" strokeWidth="2" />
            {/* Mỏ cam & má hồng */}
            <ellipse cx="58" cy="33" rx="6.5" ry="3.4" fill={bob.secondary} stroke="#7c2d12" strokeWidth="1.5" />
            <circle cx="49" cy="35.5" r="2.6" fill="#fb7185" opacity="0.65" />
            {/* Mắt long lanh */}
            <circle cx="50" cy="28.5" r="2.6" fill="#0f172a" />
            <circle cx="49.2" cy="27.6" r="1" fill="#ffffff" />
            {/* Chỏm tóc & vệt bóng */}
            <path d="M 43,19 Q 45,13 49,17" fill="none" stroke="#eab308" strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx="41" cy="25" rx="2.5" ry="4.5" transform="rotate(28 41 25)" fill="#ffffff" opacity="0.72" />
          </g>
        )}

        {/* 4. LOTUS — Phao Hoa Sen Hồng */}
        {shape === 'lotus' && (
          <g>
            <line x1="40" y1="52" x2="40" y2="66" stroke="#065f46" strokeWidth="2.6" strokeLinecap="round" />
            {/* Lá sen xanh ngọc bích */}
            <ellipse cx="40" cy="54" rx="24" ry="8" fill="#16a34a" stroke="#064e3b" strokeWidth="1.8" />
            <path d="M 40,54 L 58,51" stroke="#064e3b" strokeWidth="1.6" />
            {/* Cánh sen xếp lớp bung nở */}
            <ellipse cx="26" cy="44" rx="10" ry="6" transform="rotate(-25 26 44)" fill={bob.primary} stroke="#9d174d" strokeWidth="1.5" />
            <ellipse cx="54" cy="44" rx="10" ry="6" transform="rotate(25 54 44)" fill={bob.primary} stroke="#9d174d" strokeWidth="1.5" />
            <ellipse cx="32" cy="39" rx="8" ry="13" transform="rotate(-20 32 39)" fill={bob.secondary} stroke="#be185d" strokeWidth="1.5" />
            <ellipse cx="48" cy="39" rx="8" ry="13" transform="rotate(20 48 39)" fill={bob.secondary} stroke="#be185d" strokeWidth="1.5" />
            <ellipse cx="40" cy="36" rx="8.5" ry="15" fill={bob.primary} stroke="#be185d" strokeWidth="1.6" />
            {/* Nhụy vàng phát sáng */}
            <circle cx="40" cy="42" r="5.5" fill={bob.accent} stroke="#b45309" strokeWidth="1.2" />
            <circle cx="38.5" cy="40.5" r="1.8" fill="#ffffff" opacity="0.8" />
          </g>
        )}

        {/* 5. LANTERN — Phao Đèn Lồng Dạ Quang */}
        {shape === 'lantern' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#7c2d12" strokeWidth="3" strokeLinecap="round" />
            <circle cx="40" cy="10" r="3" fill="none" stroke="#fde047" strokeWidth="2" />
            {/* Bầu đèn lồng phát sáng ấm áp */}
            <ellipse cx="40" cy="38" rx="18" ry="19" fill={bob.primary} stroke="#7c2d12" strokeWidth="2.1" />
            <ellipse cx="40" cy="38" rx="12" ry="18" fill={bob.secondary} opacity="0.55" />
            <ellipse cx="40" cy="38" rx="6" ry="18" fill="none" stroke="#b45309" strokeWidth="1.2" />
            {/* Ánh nến bên trong */}
            <circle cx="40" cy="38" r="7" fill="#fef9c3" opacity="0.88">
              {animated && <animate attributeName="r" values="6;8;6" dur="1.6s" repeatCount="indefinite" />}
            </circle>
            {/* Nắp & đáy son vàng + tua rua */}
            <rect x="29" y="17" width="22" height="5" rx="2" fill={bob.accent} stroke="#7c2d12" strokeWidth="1.4" />
            <rect x="29" y="54" width="22" height="5" rx="2" fill={bob.accent} stroke="#7c2d12" strokeWidth="1.4" />
            <path d="M 37,59 L 36,66 M 40,59 L 40,67 M 43,59 L 44,66" stroke="#fde047" strokeWidth="1.5" strokeLinecap="round" />
            <ellipse cx="32" cy="30" rx="3" ry="6" transform="rotate(20 32 30)" fill="#ffffff" opacity="0.65" />
          </g>
        )}

        {/* 6. STARFISH — Phao Sao Biển San Hô */}
        {shape === 'starfish' && (
          <g>
            <line x1="40" y1="14" x2="40" y2="66" stroke="#0c4a6e" strokeWidth="2.8" strokeLinecap="round" />
            <polygon
              points="40,16 46,32 63,33 50,43 54,60 40,50 26,60 30,43 17,33 34,32"
              fill={bob.primary}
              stroke="#881337"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <polygon
              points="40,22 44,34 56,35 47,42 50,53 40,46 30,53 33,42 24,35 36,34"
              fill="#fda4af"
              opacity="0.45"
            />
            {/* Chấm san hô lam ngọc & viên ngọc giữa */}
            <g fill={bob.secondary}>
              <circle cx="40" cy="25" r="1.8" />
              <circle cx="53" cy="36" r="1.8" />
              <circle cx="48" cy="51" r="1.8" />
              <circle cx="32" cy="51" r="1.8" />
              <circle cx="27" cy="36" r="1.8" />
            </g>
            <circle cx="40" cy="40" r="5" fill={bob.accent} stroke="#ffffff" strokeWidth="1.4" />
            <circle cx="38.5" cy="38.5" r="1.6" fill="#ffffff" />
          </g>
        )}

        {/* 7. CRYSTAL — Phao Tinh Thể Băng */}
        {shape === 'crystal' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#0369a1" strokeWidth="2.4" strokeLinecap="round" />
            <polygon
              points="40,12 58,39 40,62 22,39"
              fill={`url(#bmain_${uid})`}
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon points="40,12 49,39 40,62 31,39" fill="#e0f2fe" opacity="0.52" />
            <line x1="22" y1="39" x2="58" y2="39" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
            <polygon points="40,18 45,35 40,40 35,35" fill="#ffffff" opacity="0.85" />
            {/* Ngôi sao băng lấp lánh */}
            <polygon points="58,18 59.2,21.5 62.5,22.5 59.2,23.5 58,27 56.8,23.5 53.5,22.5 56.8,21.5" fill="#ffffff">
              {animated && <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" repeatCount="indefinite" />}
            </polygon>
          </g>
        )}

        {/* 8. KOI — Phao Cá Koi Tài Lộc */}
        {shape === 'koi' && (
          <g>
            <line x1="40" y1="10" x2="40" y2="66" stroke="#7c2d12" strokeWidth="2.5" strokeLinecap="round" />
            {/* Vây đuôi cá Koi xòe phía trên */}
            <path d="M 40,22 C 30,10 25,18 35,26 C 45,26 55,18 50,10 C 46,16 42,20 40,22 Z" fill={bob.accent} stroke="#c2410c" strokeWidth="1.4" />
            {/* Thân cá Koi tròn bầu đáng yêu */}
            <ellipse cx="40" cy="42" rx="15.5" ry="18" fill={bob.secondary} stroke="#9a3412" strokeWidth="2.1" />
            {/* Đốm cam đỏ Kohaku */}
            <path d="M 27,34 C 33,26 47,26 51,36 C 46,42 35,44 27,34 Z" fill={bob.primary} />
            <circle cx="47" cy="48" r="5.5" fill={bob.primary} />
            <circle cx="33" cy="50" r="3.2" fill="#18181b" />
            {/* Vây ngực 2 bên */}
            <ellipse cx="22" cy="43" rx="6" ry="3.5" transform="rotate(-20 22 43)" fill={bob.accent} stroke="#c2410c" strokeWidth="1.2" />
            <ellipse cx="58" cy="43" rx="6" ry="3.5" transform="rotate(20 58 43)" fill={bob.accent} stroke="#c2410c" strokeWidth="1.2" />
            {/* Mắt cá Koi dễ thương */}
            <circle cx="34" cy="48" r="2.2" fill="#0f172a" />
            <circle cx="46" cy="48" r="2.2" fill="#0f172a" />
            <ellipse cx="34" cy="31" rx="3" ry="5.5" transform="rotate(24 34 31)" fill="#ffffff" opacity="0.7" />
          </g>
        )}

        {/* 9. DRAGON — Phao Long Châu Thần Thoại */}
        {shape === 'dragon' && (
          <g>
            <line x1="40" y1="9" x2="40" y2="66" stroke="#7f1d1d" strokeWidth="3" strokeLinecap="round" />
            {/* Vòng lửa bao quanh */}
            <circle cx="40" cy="39" r="22" fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="6 4" opacity="0.8">
              {animated && (
                <animateTransform attributeName="transform" type="rotate" from="0 40 39" to="360 40 39" dur="5s" repeatCount="indefinite" />
              )}
            </circle>
            {/* Viên Long Châu đỏ rực */}
            <circle cx="40" cy="39" r="16.5" fill={bob.primary} stroke="#fde047" strokeWidth="2.2" />
            <circle cx="40" cy="39" r="11" fill="#f97316" opacity="0.65" />
            {/* Bóng rồng vàng cuộn bên trong */}
            <path d="M 31,44 C 33,31 48,30 48,40 C 48,47 38,48 41,34" fill="none" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
            {/* Móng vuốt rồng vàng ôm đáy ngọc */}
            <path d="M 24,47 Q 31,58 40,57 Q 49,58 56,47" fill="none" stroke="#facc15" strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="33" cy="30" rx="3.4" ry="5.8" transform="rotate(28 33 30)" fill="#ffffff" opacity="0.78" />
          </g>
        )}

        {/* 10. GALAXY — Phao Tinh Cầu Ngân Hà */}
        {shape === 'galaxy' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#312e81" strokeWidth="2.6" strokeLinecap="round" />
            {/* Vành sao sau */}
            <ellipse cx="40" cy="39" rx="28" ry="8.5" transform="rotate(-24 40 39)" fill="none" stroke={bob.accent} strokeWidth="2.4" opacity="0.85" />
            {/* Tinh cầu vũ trụ */}
            <circle cx="40" cy="39" r="15.5" fill="#1e1b4b" stroke={bob.secondary} strokeWidth="2.2" />
            <circle cx="38" cy="37" r="11" fill={bob.primary} opacity="0.7" />
            <circle cx="35" cy="34" r="5" fill={bob.secondary} opacity="0.75" />
            {/* Vành sao trước cắt ngang */}
            <path d="M 15,49 A 28,8.5 -24 0,0 65,29" fill="none" stroke={bob.secondary} strokeWidth="2.8" strokeLinecap="round" />
            {/* Tinh tú lấp lánh */}
            <circle cx="24" cy="24" r="2" fill="#fde047">
              {animated && <animate attributeName="opacity" values="0.3;1;0.3" dur="1.5s" repeatCount="indefinite" />}
            </circle>
            <circle cx="59" cy="48" r="1.8" fill="#ffffff">
              {animated && <animate attributeName="opacity" values="1;0.2;1" dur="1.8s" repeatCount="indefinite" />}
            </circle>
            <ellipse cx="34" cy="31" rx="3" ry="5.2" transform="rotate(28 34 31)" fill="#ffffff" opacity="0.75" />
          </g>
        )}

        {/* 11. CORK — Phao Nút Bần Mộc */}
        {shape === 'cork' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#451a03" strokeWidth="3" strokeLinecap="round" />
            <path d="M 27,26 L 53,26 L 49,54 L 31,54 Z" fill={bob.primary} stroke="#451a03" strokeWidth="2.1" strokeLinejoin="round" />
            <rect x="27" y="25" width="26" height="7" rx="2" fill={bob.accent} stroke="#451a03" strokeWidth="1.5" />
            <circle cx="35" cy="39" r="1.4" fill="#78350f" opacity="0.6" />
            <circle cx="44" cy="44" r="1.7" fill="#78350f" opacity="0.6" />
            <circle cx="38" cy="49" r="1.2" fill="#78350f" opacity="0.6" />
          </g>
        )}

        {/* 12. QUILL — Phao Lông Nhím Thanh Mảnh */}
        {shape === 'quill' && (
          <g>
            <line x1="40" y1="6" x2="40" y2="67" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
            <ellipse cx="40" cy="38" rx="6.5" ry="24" fill={bob.primary} stroke="#0f172a" strokeWidth="2" />
            <rect x="34.5" y="22" width="11" height="5" fill={bob.accent} />
            <rect x="34" y="34" width="12" height="6" fill={bob.secondary} />
            <rect x="34.5" y="47" width="11" height="5" fill={bob.accent} />
            <circle cx="40" cy="11" r="3" fill={bob.accent} stroke="#0f172a" strokeWidth="1.2" />
          </g>
        )}

        {/* 13. LEAF — Phao Lá Xanh Đầm Sen */}
        {shape === 'leaf' && (
          <g>
            <line x1="40" y1="14" x2="40" y2="66" stroke="#14532d" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 40,16 C 58,24 60,48 40,58 C 20,48 22,24 40,16 Z" fill={bob.primary} stroke="#14532d" strokeWidth="2" />
            <path d="M 40,20 L 40,54 M 40,30 L 50,36 M 40,40 L 30,45" stroke={bob.secondary} strokeWidth="2" strokeLinecap="round" />
            <circle cx="40" cy="15" r="3.2" fill={bob.accent} stroke="#14532d" strokeWidth="1.2" />
          </g>
        )}

        {/* 14. MUSHROOM — Phao Nấm Đỏ Rừng Sâu */}
        {shape === 'mushroom' && (
          <g>
            <line x1="40" y1="54" x2="40" y2="67" stroke="#451a03" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 32,42 L 48,42 L 46,58 L 34,58 Z" fill={bob.secondary} stroke="#78350f" strokeWidth="2" strokeLinejoin="round" />
            <path d="M 18,43 C 18,22 62,22 62,43 Z" fill={bob.primary} stroke="#7f1d1d" strokeWidth="2.2" />
            <circle cx="31" cy="33" r="4" fill={bob.accent} />
            <circle cx="46" cy="29" r="3.4" fill={bob.accent} />
            <circle cx="52" cy="38" r="2.8" fill={bob.accent} />
          </g>
        )}

        {/* 15. FROG — Phao Ếch Cốm Đầm Lầy */}
        {shape === 'frog' && (
          <g>
            <line x1="40" y1="54" x2="40" y2="67" stroke="#14532d" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="40" cy="45" rx="19" ry="14" fill={bob.primary} stroke="#14532d" strokeWidth="2" />
            <ellipse cx="40" cy="50" rx="12" ry="7" fill={bob.secondary} />
            <circle cx="29" cy="31" r="6.5" fill={bob.primary} stroke="#14532d" strokeWidth="1.8" />
            <circle cx="51" cy="31" r="6.5" fill={bob.primary} stroke="#14532d" strokeWidth="1.8" />
            <circle cx="29" cy="30" r="3" fill="#0f172a" />
            <circle cx="51" cy="30" r="3" fill="#0f172a" />
            <circle cx="28" cy="29" r="1.1" fill="#ffffff" />
            <circle cx="50" cy="29" r="1.1" fill="#ffffff" />
            <circle cx="25" cy="43" r="3" fill={bob.accent} opacity="0.65" />
            <circle cx="55" cy="43" r="3" fill={bob.accent} opacity="0.65" />
            <path d="M 34,43 Q 40,48 46,43" fill="none" stroke="#14532d" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}

        {/* 16. SHELL — Phao Vỏ Ốc Biển Xanh */}
        {shape === 'shell' && (
          <g>
            <line x1="40" y1="10" x2="40" y2="66" stroke="#0c4a6e" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 40,14 C 52,20 58,34 52,48 C 46,58 28,58 25,46 C 22,34 30,22 40,14 Z" fill={bob.primary} stroke="#0c4a6e" strokeWidth="2.1" />
            <path d="M 32,32 C 42,28 50,36 46,45 C 42,52 33,50 32,43 C 32,38 38,37 40,41" fill="none" stroke={bob.secondary} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="40" cy="14" r="3" fill={bob.accent} stroke="#0c4a6e" strokeWidth="1.2" />
          </g>
        )}

        {/* 17. BELL — Phao Chuông Gió Bạc */}
        {shape === 'bell' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#334155" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 40,18 C 52,18 55,34 59,48 L 21,48 C 25,34 28,18 40,18 Z" fill={bob.primary} stroke="#1e293b" strokeWidth="2.1" strokeLinejoin="round" />
            <rect x="24" y="44" width="32" height="5" rx="2" fill={bob.accent} />
            <circle cx="40" cy="54" r="4.5" fill={bob.secondary} stroke="#1e293b" strokeWidth="1.6" />
            <ellipse cx="34" cy="31" rx="2.8" ry="7" transform="rotate(15 34 31)" fill="#ffffff" opacity="0.72" />
          </g>
        )}

        {/* 18. JELLY — Phao Sứa Dạ Quang Vực Thẳm */}
        {shape === 'jelly' && (
          <g>
            <path d="M 28,44 Q 25,54 29,63 M 36,46 Q 34,56 37,65 M 44,46 Q 46,56 43,65 M 52,44 Q 55,54 51,63" fill="none" stroke={bob.secondary} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M 20,44 C 20,18 60,18 60,44 Q 50,48 40,44 Q 30,48 20,44 Z" fill={bob.primary} stroke="#ffffff" strokeWidth="1.8" />
            <ellipse cx="40" cy="32" rx="11" ry="8" fill={bob.accent} opacity="0.65" />
            <circle cx="34" cy="29" r="2.2" fill="#ffffff" opacity="0.85" />
          </g>
        )}

        {/* 19. PEARL — Phao Ngọc Trai Đáy Biển */}
        {shape === 'pearl' && (
          <g>
            <line x1="40" y1="54" x2="40" y2="66" stroke="#0c4a6e" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 18,44 C 18,22 62,22 62,44 C 54,54 26,54 18,44 Z" fill={bob.secondary} stroke="#0c4a6e" strokeWidth="2" />
            <ellipse cx="40" cy="44" rx="18" ry="8" fill="#0f172a" opacity="0.45" />
            <circle cx="40" cy="39" r="10.5" fill={bob.primary} stroke="#ffffff" strokeWidth="1.8" />
            <circle cx="36" cy="35" r="3.2" fill="#ffffff" opacity="0.92" />
          </g>
        )}

        {/* 20. MOON — Phao Trăng Khuyết Bạch Ngân */}
        {shape === 'moon' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#312e81" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M 46,16 A 21,21 0 1,0 56,52 A 16,16 0 1,1 46,16 Z" fill={bob.primary} stroke="#ffffff" strokeWidth="1.8" />
            <polygon points="50,26 51.5,30 55.5,31.5 51.5,33 50,37 48.5,33 44.5,31.5 48.5,30" fill={bob.accent}>
              {animated && <animate attributeName="opacity" values="0.3;1;0.3" dur="1.5s" repeatCount="indefinite" />}
            </polygon>
          </g>
        )}

        {/* 21. CROWN — Phao Vương Miện Hoàng Kim */}
        {shape === 'crown' && (
          <g>
            <line x1="40" y1="52" x2="40" y2="66" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="18,52 22,25 32,36 40,18 48,36 58,25 62,52" fill={bob.primary} stroke="#78350f" strokeWidth="2.2" strokeLinejoin="round" />
            <rect x="19" y="47" width="42" height="7" rx="2.5" fill={bob.secondary} stroke="#78350f" strokeWidth="1.6" />
            <circle cx="40" cy="39" r="4.5" fill={bob.accent} stroke="#ffffff" strokeWidth="1.3" />
            <circle cx="28" cy="41" r="2.6" fill="#38bdf8" />
            <circle cx="52" cy="41" r="2.6" fill="#38bdf8" />
          </g>
        )}

        {/* 22. THUNDER — Phao Lôi Cầu Sấm Sét */}
        {shape === 'thunder' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke="#0c4a6e" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="40" cy="39" r="17" fill={bob.primary} stroke={bob.secondary} strokeWidth="2.2" />
            <polyline points="44,23 34,39 42,39 36,55" fill="none" stroke={bob.secondary} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="44,23 34,39 42,39 36,55" fill="none" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="40" cy="39" r="22" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="5 4" />
          </g>
        )}

        {/* 23. MAGMA — Phao Hỏa Ngọc Nham Thạch */}
        {shape === 'magma' && (
          <g>
            <line x1="40" y1="10" x2="40" y2="66" stroke="#450a0a" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="40,14 58,31 53,53 27,53 22,31" fill="#27272a" stroke={bob.primary} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M 40,18 L 36,34 L 46,42 L 38,52" fill="none" stroke={bob.accent} strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="40" cy="35" r="7" fill={bob.secondary} opacity="0.85" />
            <circle cx="40" cy="35" r="3.5" fill={bob.accent} />
          </g>
        )}

        {/* 24. TRIDENT — Phao Tam Xoa Hải Thần */}
        {shape === 'trident' && (
          <g>
            <line x1="40" y1="14" x2="40" y2="66" stroke={bob.secondary} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="40" cy="43" r="14" fill={bob.primary} stroke={bob.secondary} strokeWidth="2.2" />
            <path d="M 27,26 L 27,36 Q 27,44 40,44 Q 53,44 53,36 L 53,26" fill="none" stroke={bob.secondary} strokeWidth="3" strokeLinecap="round" />
            <polygon points="40,11 44,21 36,21" fill={bob.secondary} />
            <polygon points="27,19 30,27 24,27" fill={bob.secondary} />
            <polygon points="53,19 56,27 50,27" fill={bob.secondary} />
            <circle cx="40" cy="44" r="4.5" fill={bob.accent} stroke="#ffffff" strokeWidth="1.2" />
          </g>
        )}

        {/* 25. VALKYRIE — Phao Linh Cánh Valkyrie */}
        {shape === 'valkyrie' && (
          <g>
            <line x1="40" y1="14" x2="40" y2="66" stroke={bob.secondary} strokeWidth="2.8" strokeLinecap="round" />
            <ellipse cx="40" cy="14" rx="13" ry="4" fill="none" stroke={bob.secondary} strokeWidth="2.4" />
            <path d="M 28,42 C 12,32 10,20 22,22 C 26,28 30,33 34,38 Z" fill={bob.primary} stroke={bob.secondary} strokeWidth="1.6" />
            <path d="M 52,42 C 68,32 70,20 58,22 C 54,28 50,33 46,38 Z" fill={bob.primary} stroke={bob.secondary} strokeWidth="1.6" />
            <circle cx="40" cy="40" r="11.5" fill={bob.accent} stroke={bob.secondary} strokeWidth="2.2" />
            <circle cx="37" cy="36" r="3.5" fill="#ffffff" opacity="0.85" />
          </g>
        )}

        {/* 26. GENESIS — Phao Sáng Thế Khởi Nguyên (MYTHIC) */}
        {shape === 'genesis' && (
          <g>
            <line x1="40" y1="7" x2="40" y2="66" stroke={bob.accent} strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="40" cy="39" r="24" fill="none" stroke={bob.secondary} strokeWidth="1.8" strokeDasharray="5 3">
              {animated && <animateTransform attributeName="transform" type="rotate" from="0 40 39" to="360 40 39" dur="7s" repeatCount="indefinite" />}
            </circle>
            <polygon points="40,14 57,39 40,62 23,39" fill={bob.primary} stroke={bob.accent} strokeWidth="2.2" />
            <polygon points="40,21 50,39 40,55 30,39" fill={bob.secondary} opacity="0.82" />
            <circle cx="40" cy="39" r="5.5" fill="#ffffff" />
          </g>
        )}

        {/* 27. CHRONOS — Phao Đồng Hồ Thời Không (MYTHIC) */}
        {shape === 'chronos' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke={bob.primary} strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="40" cy="39" r="22" fill="none" stroke={bob.primary} strokeWidth="2.5" strokeDasharray="4 3">
              {animated && <animateTransform attributeName="transform" type="rotate" from="0 40 39" to="360 40 39" dur="8s" repeatCount="indefinite" />}
            </circle>
            <circle cx="40" cy="39" r="16" fill="#1c1917" stroke={bob.accent} strokeWidth="2.2" />
            <circle cx="40" cy="39" r="11.5" fill="none" stroke={bob.secondary} strokeWidth="1.3" strokeDasharray="2 3" />
            <line x1="40" y1="39" x2="40" y2="28" stroke={bob.secondary} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="40" y1="39" x2="49" y2="42" stroke={bob.accent} strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="40" cy="39" r="2.5" fill="#ffffff" />
          </g>
        )}

        {/* 28. SINGULARITY — Phao Lỗ Đen Vô Cực (MYTHIC) */}
        {shape === 'singularity' && (
          <g>
            <line x1="40" y1="8" x2="40" y2="66" stroke={bob.secondary} strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="40" cy="39" rx="28" ry="8.5" transform="rotate(-20 40 39)" fill="none" stroke={bob.secondary} strokeWidth="2.8" />
            <ellipse cx="40" cy="39" rx="24" ry="6.5" transform="rotate(24 40 39)" fill="none" stroke={bob.accent} strokeWidth="1.8" strokeDasharray="5 3" />
            <circle cx="40" cy="39" r="14" fill="#020617" stroke={bob.accent} strokeWidth="2.4" />
            <circle cx="40" cy="39" r="9.5" fill="#020617" stroke={bob.secondary} strokeWidth="1.4" opacity="0.9" />
            <path d="M 14,48 A 28,8.5 -20 0,0 66,30" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.88" strokeLinecap="round" />
          </g>
        )}
      </g>
    </svg>
  );
});

export interface BaitVisualProps {
  baitId: string;
  size?: number;
}

/**
 * Component vẽ minh họa mỹ thuật riêng biệt, sắc nét và uy tín cho từng loại trong 10 Mồi Câu Cá
 */
export const BaitVisual: React.FC<BaitVisualProps> = ({ baitId, size = 48 }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg viewBox="0 0 64 64" width={size} height={size} style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <filter id={`bglow_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 1. MỒI GIUN ĐÀO ĐẤT ĐỎ (bait_worm) */}
      {baitId === 'bait_worm' && (
        <g>
          <circle cx="32" cy="32" r="24" fill="rgba(180, 83, 9, 0.18)" />
          {/* Lưỡi câu thép */}
          <path d="M 32,8 L 32,36 C 32,46 20,46 20,37" fill="none" stroke="#94a3b8" strokeWidth="2.8" strokeLinecap="round" />
          {/* Thân con giun đỏ uốn cong sống động */}
          <path
            d="M 16,24 C 24,14 38,22 36,34 C 34,46 46,52 50,40"
            fill="none"
            stroke="#dc2626"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 16,24 C 24,14 38,22 36,34 C 34,46 46,52 50,40"
            fill="none"
            stroke="#fca5a5"
            strokeWidth="3"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* 2. MỒI CÁM THƠM NGŨ CỐC (bait_dough) */}
      {baitId === 'bait_dough' && (
        <g>
          <circle cx="32" cy="34" r="24" fill="rgba(245, 158, 11, 0.2)" />
          {/* Làn hương thơm bốc lên */}
          <path d="M 24,18 Q 20,10 26,6 M 38,16 Q 42,8 36,4" fill="none" stroke="#fde047" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          {/* Viên cám ngũ cốc tròn đầy */}
          <circle cx="32" cy="36" r="16" fill="#d97706" stroke="#fef08a" strokeWidth="2" />
          <circle cx="28" cy="32" r="12" fill="#f59e0b" />
          {/* Hạt bắp & vừng rang lấm tấm */}
          <circle cx="26" cy="30" r="2" fill="#fef08a" />
          <circle cx="36" cy="34" r="2.2" fill="#fef08a" />
          <circle cx="30" cy="40" r="1.8" fill="#fde68a" />
          <circle cx="38" cy="27" r="1.5" fill="#fffbeb" />
        </g>
      )}

      {/* 3. MỒI DẾ CƠM BÉO NGẬY (bait_cricket) */}
      {baitId === 'bait_cricket' && (
        <g>
          <circle cx="32" cy="32" r="24" fill="rgba(101, 163, 13, 0.2)" />
          {/* Càng nhảy khỏe khoắn phía sau */}
          <path d="M 36,34 L 48,18 L 52,42" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Thân dế cơm nâu vàng bóng */}
          <ellipse cx="30" cy="36" rx="14" ry="8" transform="rotate(-15 30 36)" fill="#b45309" stroke="#fde047" strokeWidth="1.5" />
          <circle cx="17" cy="38" r="5.5" fill="#78350f" />
          <circle cx="15" cy="36" r="1.8" fill="#fef08a" />
          {/* Râu dế dài */}
          <path d="M 13,36 Q 4,28 6,18 M 14,40 Q 4,42 4,50" fill="none" stroke="#d97706" strokeWidth="1.5" />
        </g>
      )}

      {/* 4. MỒI TÔM BẠC TƯƠI SỐNG (bait_shrimp) */}
      {baitId === 'bait_shrimp' && (
        <g>
          <circle cx="32" cy="32" r="24" fill="rgba(56, 189, 248, 0.22)" />
          {/* Thân tôm bạc uốn cong chữ C */}
          <path
            d="M 44,20 C 22,12 12,34 26,46 C 34,52 44,48 40,40"
            fill="none"
            stroke="#fb7185"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M 44,20 C 22,12 12,34 26,46"
            fill="none"
            stroke="#e0f2fe"
            strokeWidth="5"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />
          {/* Đuôi tôm xòe & râu tôm */}
          <polygon points="40,40 48,46 44,52" fill="#f43f5e" />
          <circle cx="45" cy="20" r="2" fill="#0f172a" />
          <path d="M 48,18 Q 58,12 56,6 M 48,22 Q 58,24 58,32" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
        </g>
      )}

      {/* 5. MỒI MỰC ỐNG CẮT KHỨA (bait_squid) */}
      {baitId === 'bait_squid' && (
        <g>
          <circle cx="32" cy="32" r="24" fill="rgba(244, 114, 182, 0.22)" />
          {/* Thân mực ống trắng hồng khứa vảy rồng */}
          <polygon points="32,8 48,24 42,40 22,40 16,24" fill="#fce7f3" stroke="#ec4899" strokeWidth="2" />
          <line x1="22" y1="24" x2="42" y2="24" stroke="#f472b6" strokeWidth="1.5" />
          <line x1="24" y1="31" x2="40" y2="31" stroke="#f472b6" strokeWidth="1.5" />
          {/* Râu mực uốn lượn */}
          <path d="M 24,40 Q 20,52 16,56 M 30,40 Q 30,54 28,58 M 36,40 Q 38,54 42,58 M 40,40 Q 46,50 50,54" fill="none" stroke="#f9a8d4" strokeWidth="3" strokeLinecap="round" />
          <circle cx="26" cy="34" r="2" fill="#0f172a" />
          <circle cx="38" cy="34" r="2" fill="#0f172a" />
        </g>
      )}

      {/* 6. MỒI SỨA DẠ QUANG VỰC THẲM (bait_glow) */}
      {baitId === 'bait_glow' && (
        <g filter={`url(#bglow_${uid})`}>
          <circle cx="32" cy="32" r="25" fill="rgba(139, 92, 246, 0.28)" />
          {/* Mũ sứa phát quang xanh-tím */}
          <path d="M 14,32 C 14,12 50,12 50,32 C 42,28 22,28 14,32 Z" fill="#a855f7" stroke="#67e8f9" strokeWidth="2" />
          <ellipse cx="32" cy="23" rx="10" ry="5" fill="#67e8f9" opacity="0.7" />
          {/* Xúc tu dạ quang phát sáng */}
          <path d="M 22,32 Q 18,46 24,56 M 29,31 Q 32,46 28,58 M 36,31 Q 34,46 40,58 M 42,32 Q 46,46 42,54" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="18" cy="18" r="2" fill="#67e8f9" />
          <circle cx="48" cy="42" r="2" fill="#e879f9" />
        </g>
      )}

      {/* 7. MỒI CÁ GIẢ BẠC CƠ KHÍ MINNOW (bait_lure_silver) */}
      {baitId === 'bait_lure_silver' && (
        <g filter={`url(#bglow_${uid})`}>
          <circle cx="32" cy="32" r="25" fill="rgba(59, 130, 246, 0.25)" />
          {/* Thân cá giả kim loại 3D */}
          <path d="M 10,32 Q 28,16 50,28 L 58,22 L 54,32 L 58,42 L 50,36 Q 28,48 10,32 Z" fill="#e2e8f0" stroke="#0284c7" strokeWidth="2" />
          <path d="M 12,31 Q 28,20 48,29" fill="none" stroke="#38bdf8" strokeWidth="4" />
          {/* Mắt đỏ săn mồi & Lưỡi câu ba tiêu (Treble hook) */}
          <circle cx="18" cy="30" r="2.8" fill="#ef4444" stroke="#ffffff" strokeWidth="1" />
          <path d="M 32,40 L 32,54 M 32,54 C 26,54 26,48 28,48 M 32,54 C 38,54 38,48 36,48" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {/* 8. MỒI KIM THIỀN HOÀNG KIM 24K (bait_gold) */}
      {baitId === 'bait_gold' && (
        <g filter={`url(#bglow_${uid})`}>
          <circle cx="32" cy="32" r="26" fill="rgba(250, 204, 21, 0.3)" />
          {/* Đôi cánh ve sầu vàng kim óng ánh */}
          <ellipse cx="22" cy="34" rx="8" ry="16" transform="rotate(20 22 34)" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.8" opacity="0.9" />
          <ellipse cx="42" cy="34" rx="8" ry="16" transform="rotate(-20 42 34)" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.8" opacity="0.9" />
          {/* Thân nhộng vàng ròng 24K */}
          <ellipse cx="32" cy="32" rx="9" ry="15" fill="#facc15" stroke="#b45309" strokeWidth="2" />
          <line x1="25" y1="28" x2="39" y2="28" stroke="#b45309" strokeWidth="1.5" />
          <line x1="24" y1="34" x2="40" y2="34" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="28" cy="20" r="2.2" fill="#ef4444" />
          <circle cx="36" cy="20" r="2.2" fill="#ef4444" />
        </g>
      )}

      {/* 9. MỒI HUYẾT TINH HẢI VƯƠNG (bait_dragon_blood) */}
      {baitId === 'bait_dragon_blood' && (
        <g filter={`url(#bglow_${uid})`}>
          <circle cx="32" cy="32" r="26" fill="rgba(220, 38, 38, 0.32)" />
          {/* Vòng xung năng lượng huyết tinh */}
          <circle cx="32" cy="34" r="20" fill="none" stroke="#f87171" strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Giọt Huyết Tinh Cổ Đại */}
          <path d="M 32,8 C 32,8 50,28 50,40 C 50,50 42,56 32,56 C 22,56 14,50 14,40 C 14,28 32,8 32,8 Z" fill="#dc2626" stroke="#fef08a" strokeWidth="2" />
          <path d="M 32,16 C 32,16 42,30 42,39 C 42,45 37,49 32,49" fill="none" stroke="#fca5a5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="27" cy="36" r="3.5" fill="#fef08a" />
        </g>
      )}

      {/* 10. MỒI LONG CHÂU THẦN THOẠI (bait_abyss) */}
      {baitId === 'bait_abyss' && (
        <g filter={`url(#bglow_${uid})`}>
          <circle cx="32" cy="32" r="28" fill="rgba(236, 72, 153, 0.32)" />
          {/* 2 Vành đai thần thánh xoay quanh Long Châu */}
          <ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(-25 32 32)" fill="none" stroke="#00f5d4" strokeWidth="2.2" />
          <ellipse cx="32" cy="32" rx="26" ry="9" transform="rotate(35 32 32)" fill="none" stroke="#facc15" strokeWidth="2" />
          {/* Viên Ngọc Long Châu Ngũ Sắc */}
          <circle cx="32" cy="32" r="15" fill="#7e22ce" stroke="#fef08a" strokeWidth="2.5" />
          <circle cx="32" cy="32" r="11" fill="#ec4899" />
          {/* Bóng Kim Long uốn lượn bên trong viên ngọc */}
          <path d="M 24,36 C 26,24 38,24 38,32 C 38,38 30,40 32,26" fill="none" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" />
          <circle cx="27" cy="26" r="2.5" fill="#ffffff" />
        </g>
      )}
    </svg>
  );
};

// =========================================================================
// BẢNG MÀU, BỐI CẢNH & MINH HỌA SINH THÁI 6 THẾ GIỚI · 22 VÙNG CÂU (V1–V22)
// =========================================================================

export type FishingWorldId =
  | 'lake'
  | 'coral_island'
  | 'lantern_town'
  | 'aurora_fjord'
  | 'sunset_mirage'
  | 'starfall_abyss';

export type ZoneVisualMotif =
  | 'dawn_pier'
  | 'lotus_tea'
  | 'abyss_island'
  | 'firefly_willow'
  | 'coral_lighthouse'
  | 'frost_waterfall'
  | 'tiki_reef'
  | 'pirate_wreck'
  | 'pearl_shrine'
  | 'volcano_trench'
  | 'lantern_river'
  | 'bamboo_mist'
  | 'pagoda_lotus'
  | 'moon_galaxy_river'
  | 'aurora_harbor'
  | 'viking_iceberg'
  | 'snow_onsen'
  | 'glacier_crystals'
  | 'sunset_mirror'
  | 'sun_gate'
  | 'galaxy_pier'
  | 'starfall_crater';

export interface WorldFishingMeta {
  id: FishingWorldId;
  name: string;
  shortName: string;
  emoji: string;
  accent: string;
  badgeBg: string;
}

export const WORLD_FISHING_META: Record<FishingWorldId, WorldFishingMeta> = {
  lake: {
    id: 'lake',
    name: 'Vịnh Thanh Bình',
    shortName: 'Vịnh Thanh Bình',
    emoji: '🏞️',
    accent: '#34d399',
    badgeBg: 'rgba(6, 78, 59, 0.72)',
  },
  coral_island: {
    id: 'coral_island',
    name: 'Quần Đảo San Hô Hoàng Hôn',
    shortName: 'Quần Đảo San Hô',
    emoji: '🏝️',
    accent: '#2dd4bf',
    badgeBg: 'rgba(19, 78, 74, 0.74)',
  },
  lantern_town: {
    id: 'lantern_town',
    name: 'Cổ Trấn Hoa Đăng Ven Sông',
    shortName: 'Cổ Trấn Hoa Đăng',
    emoji: '🏮',
    accent: '#fbbf24',
    badgeBg: 'rgba(120, 53, 15, 0.74)',
  },
  aurora_fjord: {
    id: 'aurora_fjord',
    name: 'Vịnh Cực Quang Bắc Cực',
    shortName: 'Vịnh Cực Quang',
    emoji: '🌌',
    accent: '#38bdf8',
    badgeBg: 'rgba(12, 74, 110, 0.74)',
  },
  sunset_mirage: {
    id: 'sunset_mirage',
    name: 'Đảo Ảo Ảnh Hoàng Hôn',
    shortName: 'Ảo Ảnh Hoàng Hôn',
    emoji: '🌅',
    accent: '#fb923c',
    badgeBg: 'linear-gradient(135deg, rgba(159, 18, 57, 0.84), rgba(194, 65, 12, 0.84))',
  },
  starfall_abyss: {
    id: 'starfall_abyss',
    name: 'Đầm Tinh Vân Sao Băng',
    shortName: 'Đầm Sao Băng',
    emoji: '🌠',
    accent: '#c084fc',
    badgeBg: 'linear-gradient(135deg, rgba(59, 7, 100, 0.86), rgba(14, 116, 144, 0.82))',
  },
};

export interface ZoneFishingTheme {
  zoneId: number;
  worldId: FishingWorldId;
  motif: ZoneVisualMotif;
  waterNoun: string;
  accent: string;
  secondary: string;
  panelBg: string;
  panelBorder: string;
  panelGlow: string;
  skyTop: string;
  skyBottom: string;
  waterTop: string;
  waterMid: string;
  waterDeep: string;
  rippleColor: string;
  foamColor: string;
  sweetSpotBg: string;
  sweetSpotBorder: string;
  sweetSpotGlow: string;
  aimFill: string;
  fishSilhouetteFill: string;
  fishSilhouetteStroke: string;
}

export const ZONE_FISHING_THEMES: Record<number, ZoneFishingTheme> = {
  // ---------------- WORLD 1: VỊNH THANH BÌNH (V1–V6) ----------------
  1: {
    zoneId: 1,
    worldId: 'lake',
    motif: 'dawn_pier',
    waterNoun: 'mặt hồ bình minh',
    accent: '#34d399',
    secondary: '#fde047',
    panelBg: 'linear-gradient(180deg, rgba(13, 46, 54, 0.94), rgba(7, 24, 34, 0.97))',
    panelBorder: 'rgba(52, 211, 153, 0.48)',
    panelGlow: 'rgba(16, 185, 129, 0.22)',
    skyTop: '#164e63',
    skyBottom: '#f59e0b',
    waterTop: '#0d9488',
    waterMid: '#0f5e69',
    waterDeep: '#082f3c',
    rippleColor: '#6ee7b7',
    foamColor: '#fef08a',
    sweetSpotBg: 'linear-gradient(180deg, rgba(16, 185, 129, 0.78), rgba(250, 204, 21, 0.48))',
    sweetSpotBorder: '#6ee7b7',
    sweetSpotGlow: 'rgba(52, 211, 153, 0.65)',
    aimFill: 'linear-gradient(90deg, #0d9488, #34d399)',
    fishSilhouetteFill: '#fefce8',
    fishSilhouetteStroke: '#0d9488',
  },
  2: {
    zoneId: 2,
    worldId: 'lake',
    motif: 'lotus_tea',
    waterNoun: 'đầm sen hồng',
    accent: '#f472b6',
    secondary: '#6ee7b7',
    panelBg: 'linear-gradient(180deg, rgba(46, 20, 44, 0.94), rgba(17, 14, 30, 0.97))',
    panelBorder: 'rgba(244, 114, 182, 0.5)',
    panelGlow: 'rgba(236, 72, 153, 0.24)',
    skyTop: '#4c1d4b',
    skyBottom: '#db2777',
    waterTop: '#134e4a',
    waterMid: '#0f3d3e',
    waterDeep: '#08222a',
    rippleColor: '#f9a8d4',
    foamColor: '#fbcfe8',
    sweetSpotBg: 'linear-gradient(180deg, rgba(236, 72, 153, 0.72), rgba(16, 185, 129, 0.5))',
    sweetSpotBorder: '#f9a8d4',
    sweetSpotGlow: 'rgba(244, 114, 182, 0.65)',
    aimFill: 'linear-gradient(90deg, #db2777, #f472b6)',
    fishSilhouetteFill: '#fdf2f8',
    fishSilhouetteStroke: '#be185d',
  },
  3: {
    zoneId: 3,
    worldId: 'lake',
    motif: 'abyss_island',
    waterNoun: 'vực thẳm lòng hồ',
    accent: '#60a5fa',
    secondary: '#38bdf8',
    panelBg: 'linear-gradient(180deg, rgba(12, 28, 62, 0.95), rgba(5, 13, 34, 0.98))',
    panelBorder: 'rgba(96, 165, 250, 0.5)',
    panelGlow: 'rgba(59, 130, 246, 0.26)',
    skyTop: '#0f172a',
    skyBottom: '#1d4ed8',
    waterTop: '#1e3a8a',
    waterMid: '#0f2557',
    waterDeep: '#050d26',
    rippleColor: '#93c5fd',
    foamColor: '#dbeafe',
    sweetSpotBg: 'linear-gradient(180deg, rgba(56, 189, 248, 0.76), rgba(37, 99, 235, 0.55))',
    sweetSpotBorder: '#7dd3fc',
    sweetSpotGlow: 'rgba(59, 130, 246, 0.7)',
    aimFill: 'linear-gradient(90deg, #1d4ed8, #38bdf8)',
    fishSilhouetteFill: '#eff6ff',
    fishSilhouetteStroke: '#1d4ed8',
  },
  4: {
    zoneId: 4,
    worldId: 'lake',
    motif: 'firefly_willow',
    waterNoun: 'đầm sương dạ minh',
    accent: '#c084fc',
    secondary: '#fde047',
    panelBg: 'linear-gradient(180deg, rgba(31, 18, 58, 0.95), rgba(14, 9, 32, 0.98))',
    panelBorder: 'rgba(192, 132, 252, 0.52)',
    panelGlow: 'rgba(168, 85, 247, 0.28)',
    skyTop: '#1e1038',
    skyBottom: '#581c87',
    waterTop: '#3b0764',
    waterMid: '#240b47',
    waterDeep: '#100626',
    rippleColor: '#d8b4fe',
    foamColor: '#fef08a',
    sweetSpotBg: 'linear-gradient(180deg, rgba(168, 85, 247, 0.74), rgba(250, 204, 21, 0.45))',
    sweetSpotBorder: '#d8b4fe',
    sweetSpotGlow: 'rgba(192, 132, 252, 0.68)',
    aimFill: 'linear-gradient(90deg, #7e22ce, #c084fc)',
    fishSilhouetteFill: '#faf5ff',
    fishSilhouetteStroke: '#7e22ce',
  },
  5: {
    zoneId: 5,
    worldId: 'lake',
    motif: 'coral_lighthouse',
    waterNoun: 'vịnh biển san hô',
    accent: '#22d3ee',
    secondary: '#fbbf24',
    panelBg: 'linear-gradient(180deg, rgba(8, 47, 64, 0.94), rgba(4, 23, 36, 0.97))',
    panelBorder: 'rgba(34, 211, 238, 0.5)',
    panelGlow: 'rgba(6, 182, 212, 0.26)',
    skyTop: '#0369a1',
    skyBottom: '#38bdf8',
    waterTop: '#0891b2',
    waterMid: '#0e5a72',
    waterDeep: '#062c3d',
    rippleColor: '#67e8f9',
    foamColor: '#cffafe',
    sweetSpotBg: 'linear-gradient(180deg, rgba(6, 182, 212, 0.78), rgba(251, 191, 36, 0.46))',
    sweetSpotBorder: '#67e8f9',
    sweetSpotGlow: 'rgba(34, 211, 238, 0.68)',
    aimFill: 'linear-gradient(90deg, #0284c7, #22d3ee)',
    fishSilhouetteFill: '#ecfeff',
    fishSilhouetteStroke: '#0e7490',
  },
  6: {
    zoneId: 6,
    worldId: 'lake',
    motif: 'frost_waterfall',
    waterNoun: 'dòng thác băng tuyết',
    accent: '#7dd3fc',
    secondary: '#e0f2fe',
    panelBg: 'linear-gradient(180deg, rgba(12, 39, 64, 0.95), rgba(6, 20, 38, 0.98))',
    panelBorder: 'rgba(125, 211, 252, 0.55)',
    panelGlow: 'rgba(56, 189, 248, 0.28)',
    skyTop: '#0c4a6e',
    skyBottom: '#7dd3fc',
    waterTop: '#0284c7',
    waterMid: '#0c4a6e',
    waterDeep: '#07223d',
    rippleColor: '#bae6fd',
    foamColor: '#ffffff',
    sweetSpotBg: 'linear-gradient(180deg, rgba(56, 189, 248, 0.78), rgba(224, 242, 254, 0.48))',
    sweetSpotBorder: '#e0f2fe',
    sweetSpotGlow: 'rgba(125, 211, 252, 0.72)',
    aimFill: 'linear-gradient(90deg, #0284c7, #7dd3fc)',
    fishSilhouetteFill: '#f0f9ff',
    fishSilhouetteStroke: '#0369a1',
  },

  // ---------------- WORLD 2: QUẦN ĐẢO SAN HÔ HOÀNG HÔN (V7–V10) ----------------
  7: {
    zoneId: 7,
    worldId: 'coral_island',
    motif: 'tiki_reef',
    waterNoun: 'đầm phá san hô Hải Đường',
    accent: '#2dd4bf',
    secondary: '#fb923c',
    panelBg: 'linear-gradient(180deg, rgba(14, 52, 58, 0.94), rgba(10, 26, 36, 0.97))',
    panelBorder: 'rgba(45, 212, 191, 0.52)',
    panelGlow: 'rgba(20, 184, 166, 0.28)',
    skyTop: '#9a3412',
    skyBottom: '#fb923c',
    waterTop: '#0d9488',
    waterMid: '#115e59',
    waterDeep: '#062f35',
    rippleColor: '#5eead4',
    foamColor: '#fed7aa',
    sweetSpotBg: 'linear-gradient(180deg, rgba(20, 184, 166, 0.8), rgba(251, 146, 60, 0.52))',
    sweetSpotBorder: '#5eead4',
    sweetSpotGlow: 'rgba(45, 212, 191, 0.72)',
    aimFill: 'linear-gradient(90deg, #0d9488, #2dd4bf, #fb923c)',
    fishSilhouetteFill: '#f0fdfa',
    fishSilhouetteStroke: '#0f766e',
  },
  8: {
    zoneId: 8,
    worldId: 'coral_island',
    motif: 'pirate_wreck',
    waterNoun: 'vịnh xác tàu hải tặc',
    accent: '#fbbf24',
    secondary: '#38bdf8',
    panelBg: 'linear-gradient(180deg, rgba(44, 30, 18, 0.95), rgba(14, 22, 30, 0.98))',
    panelBorder: 'rgba(245, 158, 11, 0.55)',
    panelGlow: 'rgba(245, 158, 11, 0.26)',
    skyTop: '#1c1917',
    skyBottom: '#b45309',
    waterTop: '#115e59',
    waterMid: '#133742',
    waterDeep: '#091a24',
    rippleColor: '#fcd34d',
    foamColor: '#fef3c7',
    sweetSpotBg: 'linear-gradient(180deg, rgba(245, 158, 11, 0.78), rgba(16, 185, 129, 0.48))',
    sweetSpotBorder: '#fde047',
    sweetSpotGlow: 'rgba(245, 158, 11, 0.72)',
    aimFill: 'linear-gradient(90deg, #b45309, #fbbf24)',
    fishSilhouetteFill: '#fffbeb',
    fishSilhouetteStroke: '#b45309',
  },
  9: {
    zoneId: 9,
    worldId: 'coral_island',
    motif: 'pearl_shrine',
    waterNoun: 'đầm xà cừ Ngọc Trai',
    accent: '#e879f9',
    secondary: '#67e8f9',
    panelBg: 'linear-gradient(180deg, rgba(46, 18, 60, 0.95), rgba(14, 15, 38, 0.98))',
    panelBorder: 'rgba(232, 121, 249, 0.55)',
    panelGlow: 'rgba(217, 70, 239, 0.3)',
    skyTop: '#3b0764',
    skyBottom: '#a21caf',
    waterTop: '#581c87',
    waterMid: '#1e3a5f',
    waterDeep: '#0f172a',
    rippleColor: '#f5d0fe',
    foamColor: '#a5f3fc',
    sweetSpotBg: 'linear-gradient(180deg, rgba(232, 121, 249, 0.76), rgba(34, 211, 238, 0.54))',
    sweetSpotBorder: '#f5d0fe',
    sweetSpotGlow: 'rgba(232, 121, 249, 0.74)',
    aimFill: 'linear-gradient(90deg, #a21caf, #e879f9, #67e8f9)',
    fishSilhouetteFill: '#fdf4ff',
    fishSilhouetteStroke: '#a21caf',
  },
  10: {
    zoneId: 10,
    worldId: 'coral_island',
    motif: 'volcano_trench',
    waterNoun: 'hố sâu núi lửa biển',
    accent: '#fb7185',
    secondary: '#f97316',
    panelBg: 'linear-gradient(180deg, rgba(52, 16, 22, 0.95), rgba(20, 10, 14, 0.98))',
    panelBorder: 'rgba(251, 113, 133, 0.58)',
    panelGlow: 'rgba(239, 68, 68, 0.32)',
    skyTop: '#1c1917',
    skyBottom: '#991b1b',
    waterTop: '#450a0a',
    waterMid: '#290d14',
    waterDeep: '#12070a',
    rippleColor: '#fb923c',
    foamColor: '#fde047',
    sweetSpotBg: 'linear-gradient(180deg, rgba(249, 115, 22, 0.8), rgba(244, 63, 94, 0.56))',
    sweetSpotBorder: '#fdba74',
    sweetSpotGlow: 'rgba(249, 115, 22, 0.76)',
    aimFill: 'linear-gradient(90deg, #dc2626, #f97316, #facc15)',
    fishSilhouetteFill: '#fff7ed',
    fishSilhouetteStroke: '#c2410c',
  },

  // ---------------- WORLD 3: CỔ TRẤN HOA ĐĂNG VEN SÔNG (V11–V14) ----------------
  11: {
    zoneId: 11,
    worldId: 'lantern_town',
    motif: 'lantern_river',
    waterNoun: 'dòng sông hoa đăng Phố Cổ',
    accent: '#fbbf24',
    secondary: '#fb923c',
    panelBg: 'linear-gradient(180deg, rgba(50, 28, 14, 0.95), rgba(22, 13, 12, 0.98))',
    panelBorder: 'rgba(251, 191, 36, 0.56)',
    panelGlow: 'rgba(245, 158, 11, 0.28)',
    skyTop: '#1e1b4b',
    skyBottom: '#92400e',
    waterTop: '#312e4f',
    waterMid: '#251a2e',
    waterDeep: '#140e1c',
    rippleColor: '#fde047',
    foamColor: '#fef3c7',
    sweetSpotBg: 'linear-gradient(180deg, rgba(245, 158, 11, 0.8), rgba(234, 88, 12, 0.54))',
    sweetSpotBorder: '#fef08a',
    sweetSpotGlow: 'rgba(251, 191, 36, 0.74)',
    aimFill: 'linear-gradient(90deg, #d97706, #fbbf24, #fef08a)',
    fishSilhouetteFill: '#fffbeb',
    fishSilhouetteStroke: '#b45309',
  },
  12: {
    zoneId: 12,
    worldId: 'lantern_town',
    motif: 'bamboo_mist',
    waterNoun: 'vịnh trúc sương mù',
    accent: '#34d399',
    secondary: '#a7f3d0',
    panelBg: 'linear-gradient(180deg, rgba(12, 45, 36, 0.95), rgba(7, 23, 20, 0.98))',
    panelBorder: 'rgba(52, 211, 153, 0.54)',
    panelGlow: 'rgba(16, 185, 129, 0.26)',
    skyTop: '#064e3b',
    skyBottom: '#34d399',
    waterTop: '#0f766e',
    waterMid: '#064e3b',
    waterDeep: '#042720',
    rippleColor: '#a7f3d0',
    foamColor: '#ecfdf5',
    sweetSpotBg: 'linear-gradient(180deg, rgba(16, 185, 129, 0.8), rgba(52, 211, 153, 0.5))',
    sweetSpotBorder: '#a7f3d0',
    sweetSpotGlow: 'rgba(16, 185, 129, 0.72)',
    aimFill: 'linear-gradient(90deg, #059669, #34d399, #a7f3d0)',
    fishSilhouetteFill: '#ecfdf5',
    fishSilhouetteStroke: '#047857',
  },
  13: {
    zoneId: 13,
    worldId: 'lantern_town',
    motif: 'pagoda_lotus',
    waterNoun: 'dòng sông Cổ Tự hoa sen',
    accent: '#fb7185',
    secondary: '#fde047',
    panelBg: 'linear-gradient(180deg, rgba(56, 16, 28, 0.95), rgba(24, 10, 18, 0.98))',
    panelBorder: 'rgba(244, 63, 94, 0.56)',
    panelGlow: 'rgba(244, 63, 94, 0.28)',
    skyTop: '#31102f',
    skyBottom: '#be123c',
    waterTop: '#4c112a',
    waterMid: '#2d0c1e',
    waterDeep: '#180712',
    rippleColor: '#fda4af',
    foamColor: '#fef08a',
    sweetSpotBg: 'linear-gradient(180deg, rgba(244, 63, 94, 0.78), rgba(251, 191, 36, 0.54))',
    sweetSpotBorder: '#fda4af',
    sweetSpotGlow: 'rgba(244, 63, 94, 0.72)',
    aimFill: 'linear-gradient(90deg, #e11d48, #fb7185, #fbbf24)',
    fishSilhouetteFill: '#fff1f2',
    fishSilhouetteStroke: '#be123c',
  },
  14: {
    zoneId: 14,
    worldId: 'lantern_town',
    motif: 'moon_galaxy_river',
    waterNoun: 'sông Ngân Hà hoa đăng',
    accent: '#818cf8',
    secondary: '#fde047',
    panelBg: 'linear-gradient(180deg, rgba(22, 22, 62, 0.95), rgba(10, 12, 34, 0.98))',
    panelBorder: 'rgba(129, 140, 248, 0.56)',
    panelGlow: 'rgba(99, 102, 241, 0.3)',
    skyTop: '#0f172a',
    skyBottom: '#3730a3',
    waterTop: '#1e1b4b',
    waterMid: '#15183c',
    waterDeep: '#090b22',
    rippleColor: '#c7d2fe',
    foamColor: '#fef9c3',
    sweetSpotBg: 'linear-gradient(180deg, rgba(99, 102, 241, 0.78), rgba(250, 204, 21, 0.48))',
    sweetSpotBorder: '#c7d2fe',
    sweetSpotGlow: 'rgba(129, 140, 248, 0.74)',
    aimFill: 'linear-gradient(90deg, #4f46e5, #818cf8, #fde047)',
    fishSilhouetteFill: '#eef2ff',
    fishSilhouetteStroke: '#4338ca',
  },

  // ---------------- WORLD 4: VỊNH CỰC QUANG BẮC CỰC (V15–V18) ----------------
  15: {
    zoneId: 15,
    worldId: 'aurora_fjord',
    motif: 'aurora_harbor',
    waterNoun: 'vịnh Cực Quang Bắc Cực',
    accent: '#34d399',
    secondary: '#a78bfa',
    panelBg: 'linear-gradient(180deg, rgba(10, 38, 50, 0.95), rgba(8, 16, 36, 0.98))',
    panelBorder: 'rgba(52, 211, 153, 0.56)',
    panelGlow: 'rgba(52, 211, 153, 0.28)',
    skyTop: '#09122b',
    skyBottom: '#0d5c63',
    waterTop: '#0e4b5e',
    waterMid: '#0b2d47',
    waterDeep: '#06162b',
    rippleColor: '#6ee7b7',
    foamColor: '#c4b5fd',
    sweetSpotBg: 'linear-gradient(180deg, rgba(52, 211, 153, 0.78), rgba(139, 92, 246, 0.54))',
    sweetSpotBorder: '#6ee7b7',
    sweetSpotGlow: 'rgba(52, 211, 153, 0.75)',
    aimFill: 'linear-gradient(90deg, #10b981, #38bdf8, #a78bfa)',
    fishSilhouetteFill: '#ecfdf5',
    fishSilhouetteStroke: '#0d9488',
  },
  16: {
    zoneId: 16,
    worldId: 'aurora_fjord',
    motif: 'viking_iceberg',
    waterNoun: 'vịnh băng Viking',
    accent: '#38bdf8',
    secondary: '#cbd5e1',
    panelBg: 'linear-gradient(180deg, rgba(12, 34, 58, 0.95), rgba(6, 16, 32, 0.98))',
    panelBorder: 'rgba(56, 189, 248, 0.56)',
    panelGlow: 'rgba(14, 165, 233, 0.28)',
    skyTop: '#0f172a',
    skyBottom: '#1e3a5f',
    waterTop: '#164e63',
    waterMid: '#0f2d47',
    waterDeep: '#071729',
    rippleColor: '#7dd3fc',
    foamColor: '#f1f5f9',
    sweetSpotBg: 'linear-gradient(180deg, rgba(56, 189, 248, 0.78), rgba(203, 213, 225, 0.45))',
    sweetSpotBorder: '#bae6fd',
    sweetSpotGlow: 'rgba(56, 189, 248, 0.72)',
    aimFill: 'linear-gradient(90deg, #0369a1, #38bdf8, #e0f2fe)',
    fishSilhouetteFill: '#f0f9ff',
    fishSilhouetteStroke: '#0284c7',
  },
  17: {
    zoneId: 17,
    worldId: 'aurora_fjord',
    motif: 'snow_onsen',
    waterNoun: 'đầm suối nóng Onsen Tuyết',
    accent: '#fb923c',
    secondary: '#2dd4bf',
    panelBg: 'linear-gradient(180deg, rgba(46, 28, 22, 0.95), rgba(14, 29, 34, 0.98))',
    panelBorder: 'rgba(251, 146, 60, 0.56)',
    panelGlow: 'rgba(251, 146, 60, 0.28)',
    skyTop: '#1e293b',
    skyBottom: '#7c2d12',
    waterTop: '#0f766e',
    waterMid: '#134e4a',
    waterDeep: '#092b2c',
    rippleColor: '#5eead4',
    foamColor: '#ffedd5',
    sweetSpotBg: 'linear-gradient(180deg, rgba(251, 146, 60, 0.78), rgba(45, 212, 191, 0.54))',
    sweetSpotBorder: '#fed7aa',
    sweetSpotGlow: 'rgba(251, 146, 60, 0.72)',
    aimFill: 'linear-gradient(90deg, #0d9488, #fb923c, #fde047)',
    fishSilhouetteFill: '#fff7ed',
    fishSilhouetteStroke: '#ea580c',
  },
  18: {
    zoneId: 18,
    worldId: 'aurora_fjord',
    motif: 'glacier_crystals',
    waterNoun: 'vực thẳm sông băng tinh tú',
    accent: '#a78bfa',
    secondary: '#67e8f9',
    panelBg: 'linear-gradient(180deg, rgba(26, 18, 60, 0.96), rgba(8, 12, 34, 0.98))',
    panelBorder: 'rgba(167, 139, 250, 0.6)',
    panelGlow: 'rgba(139, 92, 246, 0.34)',
    skyTop: '#090924',
    skyBottom: '#4c1d95',
    waterTop: '#1e1b4b',
    waterMid: '#162756',
    waterDeep: '#070c24',
    rippleColor: '#c4b5fd',
    foamColor: '#a5f3fc',
    sweetSpotBg: 'linear-gradient(180deg, rgba(167, 139, 250, 0.8), rgba(56, 189, 248, 0.56))',
    sweetSpotBorder: '#ddd6fe',
    sweetSpotGlow: 'rgba(167, 139, 250, 0.78)',
    aimFill: 'linear-gradient(90deg, #6d28d9, #a78bfa, #67e8f9)',
    fishSilhouetteFill: '#f5f3ff',
    fishSilhouetteStroke: '#6d28d9',
  },

  // ---------------- WORLD 5: ĐẢO ẢO ẢNH HOÀNG HÔN (V19–V20 · KHUNG GIỜ) ----------------
  19: {
    zoneId: 19,
    worldId: 'sunset_mirage',
    motif: 'sunset_mirror',
    waterNoun: 'biển gương hoàng hôn',
    accent: '#fda4af',
    secondary: '#fde047',
    panelBg: 'linear-gradient(180deg, rgba(84, 24, 52, 0.95), rgba(34, 12, 30, 0.98))',
    panelBorder: 'rgba(253, 164, 175, 0.62)',
    panelGlow: 'rgba(244, 114, 182, 0.34)',
    skyTop: '#581c4f',
    skyBottom: '#fb923c',
    waterTop: '#e15b79',
    waterMid: '#83244c',
    waterDeep: '#2e0d24',
    rippleColor: '#fde68a',
    foamColor: '#ffe4e6',
    sweetSpotBg: 'linear-gradient(180deg, rgba(251, 146, 60, 0.84), rgba(244, 114, 182, 0.6))',
    sweetSpotBorder: '#fef08a',
    sweetSpotGlow: 'rgba(251, 146, 60, 0.78)',
    aimFill: 'linear-gradient(90deg, #e11d48, #fb923c, #fde047)',
    fishSilhouetteFill: '#fff1f2',
    fishSilhouetteStroke: '#9f1239',
  },
  20: {
    zoneId: 20,
    worldId: 'sunset_mirage',
    motif: 'sun_gate',
    waterNoun: 'cổng Mặt Trời chìm',
    accent: '#fbbf24',
    secondary: '#fb7185',
    panelBg: 'linear-gradient(180deg, rgba(72, 32, 16, 0.96), rgba(28, 12, 24, 0.98))',
    panelBorder: 'rgba(251, 191, 36, 0.68)',
    panelGlow: 'rgba(245, 158, 11, 0.38)',
    skyTop: '#4c1130',
    skyBottom: '#f59e0b',
    waterTop: '#b45309',
    waterMid: '#581c3a',
    waterDeep: '#1d0a1a',
    rippleColor: '#fef08a',
    foamColor: '#fde68a',
    sweetSpotBg: 'linear-gradient(180deg, rgba(250, 204, 21, 0.86), rgba(249, 115, 22, 0.6))',
    sweetSpotBorder: '#fef9c3',
    sweetSpotGlow: 'rgba(250, 204, 21, 0.84)',
    aimFill: 'linear-gradient(90deg, #b45309, #fbbf24, #fef08a)',
    fishSilhouetteFill: '#fffbeb',
    fishSilhouetteStroke: '#b45309',
  },

  // ---------------- WORLD 6: ĐẦM TINH VÂN SAO BĂNG (V21–V22 · KHUNG GIỜ) ----------------
  21: {
    zoneId: 21,
    worldId: 'starfall_abyss',
    motif: 'galaxy_pier',
    waterNoun: 'bến Thiên Hà trôi',
    accent: '#67e8f9',
    secondary: '#e879f9',
    panelBg: 'linear-gradient(180deg, rgba(22, 16, 62, 0.96), rgba(7, 9, 28, 0.98))',
    panelBorder: 'rgba(103, 232, 249, 0.62)',
    panelGlow: 'rgba(192, 132, 252, 0.36)',
    skyTop: '#07041c',
    skyBottom: '#3b1d7a',
    waterTop: '#1e1b5e',
    waterMid: '#131642',
    waterDeep: '#050618',
    rippleColor: '#67e8f9',
    foamColor: '#f5d0fe',
    sweetSpotBg: 'linear-gradient(180deg, rgba(34, 211, 238, 0.82), rgba(192, 132, 252, 0.6))',
    sweetSpotBorder: '#a5f3fc',
    sweetSpotGlow: 'rgba(34, 211, 238, 0.8)',
    aimFill: 'linear-gradient(90deg, #6366f1, #22d3ee, #e879f9)',
    fishSilhouetteFill: '#ecfeff',
    fishSilhouetteStroke: '#4f46e5',
  },
  22: {
    zoneId: 22,
    worldId: 'starfall_abyss',
    motif: 'starfall_crater',
    waterNoun: 'hố đen pha lê sao băng',
    accent: '#e879f9',
    secondary: '#38bdf8',
    panelBg: 'linear-gradient(180deg, rgba(34, 12, 64, 0.96), rgba(6, 6, 22, 0.99))',
    panelBorder: 'rgba(232, 121, 249, 0.68)',
    panelGlow: 'rgba(217, 70, 239, 0.42)',
    skyTop: '#030112',
    skyBottom: '#2e1065',
    waterTop: '#240b4c',
    waterMid: '#0e143a',
    waterDeep: '#03030e',
    rippleColor: '#f0abfc',
    foamColor: '#67e8f9',
    sweetSpotBg: 'linear-gradient(180deg, rgba(232, 121, 249, 0.84), rgba(56, 189, 248, 0.62))',
    sweetSpotBorder: '#f5d0fe',
    sweetSpotGlow: 'rgba(232, 121, 249, 0.84)',
    aimFill: 'linear-gradient(90deg, #9333ea, #e879f9, #38bdf8)',
    fishSilhouetteFill: '#fdf4ff',
    fishSilhouetteStroke: '#86198f',
  },
};

export function getZoneFishingTheme(zoneId?: number): ZoneFishingTheme {
  if (zoneId && ZONE_FISHING_THEMES[zoneId]) return ZONE_FISHING_THEMES[zoneId];
  return ZONE_FISHING_THEMES[1];
}

// =========================================================================
// MINH HỌA PHÔNG NỀN CẢNH SẮC 18 VÙNG CÂU (ZONE FISHING BACKDROP SVG)
// =========================================================================

export interface ZoneFishingBackdropProps {
  zoneId: number;
  night?: boolean;
  rain?: boolean;
  frenzy?: boolean;
  phase?: string;
  height?: number;
  className?: string;
}

/**
 * Phông nền toàn cảnh minh họa vector riêng biệt cho từng vùng trong 18 vùng câu (V1–V18)
 * thuộc 4 thế giới (Vịnh Thanh Bình, Quần Đảo San Hô, Cổ Trấn Hoa Đăng, Vịnh Cực Quang).
 * Tự động đổi sắc theo Đêm (night), Mưa (rain), Cơn Sốt Cá Vàng (frenzy) & pha Cá Cắn Câu (bite).
 */
export const ZoneFishingBackdrop: React.FC<ZoneFishingBackdropProps> = ({
  zoneId,
  night = false,
  rain = false,
  frenzy = false,
  phase = 'bait',
  height = 76,
  className,
}) => {
  const uid = useId().replace(/:/g, '');
  const theme = getZoneFishingTheme(zoneId);
  const { motif } = theme;
  const isBite = phase === 'bite';

  return (
    <svg
      viewBox="0 10 640 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{
        width: '100%',
        height,
        display: 'block',
        userSelect: 'none',
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`zsky_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={night ? '#060918' : theme.skyTop} />
          <stop offset="100%" stopColor={night ? '#162040' : theme.skyBottom} stopOpacity={night ? '0.92' : '0.88'} />
        </linearGradient>

        <linearGradient id={`zwater_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={theme.waterTop} />
          <stop offset="52%" stopColor={theme.waterMid} />
          <stop offset="100%" stopColor={theme.waterDeep} />
        </linearGradient>

        <linearGradient id={`zfade_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#020617" stopOpacity="0.16" />
          <stop offset="68%" stopColor="#020617" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0.72" />
        </linearGradient>

        <linearGradient id={`zaur_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
          <stop offset="28%" stopColor="#34d399" stopOpacity="0.72" />
          <stop offset="58%" stopColor="#38bdf8" stopOpacity="0.65" />
          <stop offset="82%" stopColor="#a78bfa" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={`zglow_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={frenzy ? '#fde047' : theme.accent} stopOpacity="0.65" />
          <stop offset="60%" stopColor={frenzy ? '#f59e0b' : theme.secondary} stopOpacity="0.18" />
          <stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`zpearl_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#f5d0fe" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
        </radialGradient>

        <radialGradient id={`zsun_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.98" />
          <stop offset="32%" stopColor="#fde047" stopOpacity="0.86" />
          <stop offset="68%" stopColor="#fb7185" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`zneb_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
          <stop offset="26%" stopColor="#38bdf8" stopOpacity="0.62" />
          <stop offset="56%" stopColor="#c084fc" stopOpacity="0.72" />
          <stop offset="82%" stopColor="#f472b6" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#e879f9" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`zmeteor_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="55%" stopColor="#67e8f9" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
        </linearGradient>
      </defs>

      {/* 1. BẦU TRỜI & MẶT NƯỚC CƠ BẢN */}
      <rect x="0" y="0" width="640" height="68" fill={`url(#zsky_${uid})`} />
      <rect x="0" y="64" width="640" height="52" fill={`url(#zwater_${uid})`} />

      {/* Sao đêm tự động cho vùng đêm hoặc vùng cực quang / sông ngân hà / vực băng / sao băng */}
      {(night ||
        motif === 'firefly_willow' ||
        motif === 'moon_galaxy_river' ||
        motif === 'aurora_harbor' ||
        motif === 'glacier_crystals' ||
        motif === 'lantern_river' ||
        motif === 'galaxy_pier' ||
        motif === 'starfall_crater') && (
        <g fill="#ffffff" opacity={night ? '0.85' : '0.55'}>
          <circle cx="52" cy="14" r="1.1" />
          <circle cx="118" cy="24" r="1.4" />
          <circle cx="192" cy="12" r="1" />
          <circle cx="274" cy="20" r="1.3" />
          <circle cx="356" cy="11" r="1.5" />
          <circle cx="430" cy="22" r="1.1" />
          <circle cx="516" cy="14" r="1.4" />
          <circle cx="588" cy="25" r="1.2" />
          <circle cx="478" cy="34" r="0.9" />
          <circle cx="236" cy="32" r="1" />
        </g>
      )}

      {/* ================================================================= */}
      {/* 2. CẢNH QUAN ĐỘC BẢN CHO TỪNG VÙNG TRONG 18 VÙNG CÂU (V1–V18)    */}
      {/* ================================================================= */}

      {/* V1: Bờ Hồ Bình Minh — Mặt trời mọc, đồi xanh, cọc cầu gỗ làng & ánh nắng sớm */}
      {motif === 'dawn_pier' && (
        <g>
          <circle cx="468" cy="58" r="24" fill="#fde047" opacity="0.88" />
          <circle cx="468" cy="58" r="44" fill={`url(#zglow_${uid})`} opacity="0.65" />
          <path d="M 0,66 Q 90,34 195,58 Q 290,40 390,64 L 640,64 L 640,68 L 0,68 Z" fill="#065f46" opacity="0.72" />
          <path d="M 410,65 Q 520,42 640,56 L 640,68 L 410,68 Z" fill="#047857" opacity="0.7" />
          {/* Bóng nắng lấp lánh trên hồ */}
          <ellipse cx="468" cy="76" rx="54" ry="5" fill="#fde047" opacity="0.34" />
          <ellipse cx="468" cy="88" rx="34" ry="3.2" fill="#fef08a" opacity="0.28" />
          {/* Cọc cầu gỗ & đèn bến làng bên trái */}
          <g fill="#78350f" opacity="0.85">
            <rect x="26" y="48" width="7" height="34" rx="2" />
            <rect x="64" y="52" width="7" height="30" rx="2" />
            <rect x="18" y="58" width="64" height="5" rx="2" fill="#92400e" />
          </g>
          <circle cx="29.5" cy="44" r="3.8" fill="#fef08a" opacity="0.92" />
        </g>
      )}

      {/* V2: Đầm Sen Cổ Thụ — Chòi trà cổ tích, lá sen, đóa sen hồng & cánh hoa anh đào */}
      {motif === 'lotus_tea' && (
        <g>
          <ellipse cx="320" cy="56" rx="180" ry="26" fill="#f472b6" opacity="0.16" />
          {/* Bóng Chòi Trà cổ tích bờ xa */}
          <g fill="#3b0764" opacity="0.75">
            <path d="M 484,54 L 520,34 L 556,54 Z" />
            <path d="M 490,46 L 520,28 L 550,46 Z" />
            <rect x="498" y="54" width="44" height="14" />
            <rect x="513" y="57" width="14" height="8" rx="1.5" fill="#fde047" opacity="0.8" />
          </g>
          {/* Lá sen & đóa sen hồng nổi trên mặt nước */}
          <g>
            <ellipse cx="94" cy="86" rx="26" ry="7" fill="#15803d" opacity="0.82" />
            <ellipse cx="220" cy="96" rx="22" ry="6" fill="#166534" opacity="0.82" />
            <ellipse cx="430" cy="88" rx="28" ry="7.5" fill="#15803d" opacity="0.82" />
            <ellipse cx="556" cy="95" rx="22" ry="6" fill="#166534" opacity="0.8" />
            {/* Hoa sen hồng */}
            {[
              [94, 81],
              [430, 82],
              [556, 89],
            ].map(([lx, ly], i) => (
              <g key={i} transform={`translate(${lx},${ly})`}>
                <ellipse cx="-6" cy="0" rx="6" ry="3.2" transform="rotate(-22)" fill="#f472b6" />
                <ellipse cx="6" cy="0" rx="6" ry="3.2" transform="rotate(22)" fill="#f472b6" />
                <ellipse cx="0" cy="-2" rx="4" ry="6" fill="#fbcfe8" />
                <circle cx="0" cy="1" r="2.2" fill="#fde047" />
              </g>
            ))}
          </g>
          {/* Cánh hoa anh đào bay lả tả */}
          <g fill="#fbcfe8" opacity="0.85">
            <ellipse cx="160" cy="24" rx="3.2" ry="1.8" transform="rotate(28 160 24)">
              <animate attributeName="cy" values="14;64;14" dur="5.2s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="328" cy="36" rx="3" ry="1.6" transform="rotate(-20 328 36)">
              <animate attributeName="cy" values="18;70;18" dur="6.1s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="458" cy="20" rx="2.8" ry="1.6" transform="rotate(35 458 20)">
              <animate attributeName="cy" values="10;62;10" dur="4.8s" repeatCount="indefinite" />
            </ellipse>
          </g>
        </g>
      )}

      {/* V3: Vực Thẳm Lòng Hồ — Đảo Ngọc trung tâm, ánh lửa trại & bọt sáng từ vực sâu */}
      {motif === 'abyss_island' && (
        <g>
          <path d="M 218,66 Q 320,24 422,66 Z" fill="#1e293b" opacity="0.86" />
          <circle cx="292" cy="40" r="14" fill="#be185d" opacity="0.55" />
          <circle cx="348" cy="38" r="16" fill="#9d174d" opacity="0.52" />
          {/* Đốm lửa trại trên Đảo Ngọc */}
          <circle cx="320" cy="58" r="3.2" fill="#fb923c" />
          <circle cx="320" cy="58" r="10" fill="#fb923c" opacity="0.28" />
          {/* Vòng xoáy & bọt khí dạ quang dưới vực nước thẳm */}
          <ellipse cx="320" cy="92" rx="124" ry="11" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.32" strokeDasharray="10 8" />
          <g fill="#7dd3fc" opacity="0.72">
            <circle cx="144" cy="96" r="2.2">
              <animate attributeName="cy" values="112;70;112" dur="4.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="486" cy="88" r="2.6">
              <animate attributeName="cy" values="110;68;110" dur="3.6s" repeatCount="indefinite" />
            </circle>
            <circle cx="378" cy="100" r="1.8">
              <animate attributeName="cy" values="112;74;112" dur="4.8s" repeatCount="indefinite" />
            </circle>
          </g>
        </g>
      )}

      {/* V4: Đầm Sương Đom Đóm — Trăng khuyết, liễu rủ tím, màn sương & đom đóm lập lòe */}
      {motif === 'firefly_willow' && (
        <g>
          {/* Trăng khuyết huyền ảo */}
          <path d="M 520,14 A 15,15 0 1,0 534,34 A 12,12 0 1,1 520,14 Z" fill="#fef08a" opacity="0.9" />
          {/* Làn sương tím mờ sát mặt nước */}
          <ellipse cx="220" cy="68" rx="220" ry="16" fill="#a855f7" opacity="0.2" />
          <ellipse cx="480" cy="70" rx="180" ry="14" fill="#c084fc" opacity="0.18" />
          {/* Tán liễu rủ hai bên bờ */}
          <g stroke="#4c1d95" strokeWidth="2.4" fill="none" opacity="0.78">
            <path d="M 14,0 Q 22,34 10,66" />
            <path d="M 32,0 Q 44,32 30,62" />
            <path d="M 52,0 Q 60,26 50,54" />
            <path d="M 624,0 Q 614,34 626,64" />
            <path d="M 604,0 Q 594,28 606,56" />
          </g>
          {/* Đom đóm dạ minh lập lòe */}
          {[
            [92, 42, '#fde047', '2.1s'],
            [176, 54, '#67e8f9', '2.8s'],
            [290, 34, '#fde047', '2.4s'],
            [408, 48, '#e879f9', '1.9s'],
            [562, 44, '#fde047', '2.6s'],
          ].map(([fx, fy, col, dur], i) => (
            <g key={i}>
              <circle cx={Number(fx)} cy={Number(fy)} r="5.5" fill={String(col)} opacity="0.28">
                <animate attributeName="opacity" values="0.1;0.55;0.1" dur={String(dur)} repeatCount="indefinite" />
              </circle>
              <circle cx={Number(fx)} cy={Number(fy)} r="2" fill={String(col)}>
                <animate attributeName="opacity" values="0.3;1;0.3" dur={String(dur)} repeatCount="indefinite" />
              </circle>
            </g>
          ))}
        </g>
      )}

      {/* V5: Vịnh Biển San Hô — Bãi cát vàng, Hải Đăng quét tia sáng & rạn san hô ngũ sắc */}
      {motif === 'coral_lighthouse' && (
        <g>
          {/* Tia đèn Hải Đăng quét ngang vịnh */}
          <polygon points="534,26 320,8 320,48" fill="#fef08a" opacity="0.22">
            <animate attributeName="opacity" values="0.12;0.3;0.12" dur="3.4s" repeatCount="indefinite" />
          </polygon>
          {/* Bãi cát vàng & tháp Hải Đăng */}
          <path d="M 466,66 Q 545,48 640,62 L 640,68 L 466,68 Z" fill="#f59e0b" opacity="0.65" />
          <g>
            <polygon points="528,60 532,24 540,24 544,60" fill="#f8fafc" opacity="0.92" />
            <rect x="530.5" y="34" width="11" height="6" fill="#ef4444" />
            <rect x="529" y="47" width="14" height="6" fill="#ef4444" />
            <circle cx="536" cy="24" r="4" fill="#fde047" />
          </g>
          {/* Bóng rạn san hô sặc sỡ dưới mặt nước trong */}
          <g fill="none" strokeLinecap="round" opacity="0.78">
            <path d="M 76,102 Q 76,84 64,76 M 76,92 Q 88,82 94,74" stroke="#fb7185" strokeWidth="4.2" />
            <path d="M 134,102 Q 134,86 124,80 M 134,94 Q 144,86 150,78" stroke="#f59e0b" strokeWidth="3.6" />
            <path d="M 442,102 Q 442,86 432,78 M 442,94 Q 452,84 460,76" stroke="#2dd4bf" strokeWidth="4" />
          </g>
        </g>
      )}

      {/* V6: Thác Băng Cực Phong — Vách đá tuyết, dải thác băng tuôn trào & hoa tuyết */}
      {motif === 'frost_waterfall' && (
        <g>
          <polygon points="410,66 476,10 554,22 640,66" fill="#0f3460" opacity="0.88" />
          <polygon points="476,10 518,32 554,22 508,4" fill="#e0f2fe" opacity="0.72" />
          {/* Dòng thác băng trắng xóa đổ xuống */}
          <rect x="498" y="20" width="28" height="48" fill="#bae6fd" opacity="0.72" />
          <line x1="505" y1="20" x2="505" y2="68" stroke="#ffffff" strokeWidth="2.4" strokeDasharray="6 4" opacity="0.85">
            <animate attributeName="stroke-dashoffset" values="0;-20" dur="1.1s" repeatCount="indefinite" />
          </line>
          <line x1="518" y1="20" x2="518" y2="68" stroke="#e0f2fe" strokeWidth="2" strokeDasharray="5 5" opacity="0.8">
            <animate attributeName="stroke-dashoffset" values="0;-20" dur="0.9s" repeatCount="indefinite" />
          </line>
          {/* Đám sương bọt chân thác */}
          <ellipse cx="512" cy="68" rx="46" ry="9" fill="#e0f2fe" opacity="0.48" />
          {/* Bông tuyết rơi */}
          <g fill="#ffffff" opacity="0.85">
            <circle cx="96" cy="24" r="1.8" />
            <circle cx="182" cy="40" r="1.4" />
            <circle cx="288" cy="18" r="2" />
            <circle cx="372" cy="36" r="1.6" />
            <circle cx="590" cy="26" r="1.8" />
          </g>
        </g>
      )}

      {/* V7: Bãi Biển Hải Đường (Coral Island) — Hoàng hôn nhiệt đới, dừa Tiki & rạn san hô pha lê */}
      {motif === 'tiki_reef' && (
        <g>
          {/* Mặt trời hoàng hôn lặn trên đầm phá */}
          <circle cx="352" cy="56" r="24" fill="#fde047" opacity="0.86" />
          <circle cx="352" cy="56" r="52" fill="#fb923c" opacity="0.3" />
          <ellipse cx="352" cy="76" rx="72" ry="5" fill="#fdba74" opacity="0.35" />
          {/* Bờ Tiki & hàng dừa nghiêng bờ Tây */}
          <path d="M 0,66 Q 70,48 148,66 Z" fill="#7c2d12" opacity="0.8" />
          <g stroke="#431407" strokeWidth="3.5" fill="none" strokeLinecap="round">
            <path d="M 42,58 Q 52,32 68,18" />
            <path d="M 94,60 Q 100,40 112,28" />
          </g>
          <g stroke="#065f46" strokeWidth="2.4" fill="none" strokeLinecap="round">
            <path d="M 68,18 Q 50,12 36,22 M 68,18 Q 84,10 98,20 M 68,18 Q 76,26 84,36" />
            <path d="M 112,28 Q 98,22 88,30 M 112,28 Q 126,22 134,32" />
          </g>
          {/* Rạn san hô Hải Đường nhiệt đới dưới làn nước ngọc */}
          <g fill="none" strokeLinecap="round" opacity="0.86">
            <path d="M 164,102 Q 164,82 150,74 M 164,92 Q 178,80 186,72 M 164,84 L 166,70" stroke="#fb7185" strokeWidth="4.4" />
            <path d="M 484,102 Q 484,82 470,74 M 484,92 Q 498,82 508,72" stroke="#f472b6" strokeWidth="4.2" />
            <path d="M 548,102 Q 548,86 538,78 M 548,94 Q 560,84 568,78" stroke="#fbbf24" strokeWidth="3.8" />
            <ellipse cx="222" cy="96" rx="18" ry="8" fill="#0d9488" stroke="#5eead4" strokeWidth="1.4" opacity="0.72" />
          </g>
        </g>
      )}

      {/* V8: Xác Tàu Hải Tặc Cổ (Coral Island) — Bóng chiến thuyền cướp biển đắm, cột buồm gãy & kho báu */}
      {motif === 'pirate_wreck' && (
        <g>
          <ellipse cx="436" cy="54" rx="140" ry="30" fill="#f59e0b" opacity="0.16" />
          {/* Đảo đá cướp biển & bóng xác chiến thuyền nghiêng */}
          <path d="M 358,66 Q 445,38 566,66 Z" fill="#1c1917" opacity="0.84" />
          <g transform="translate(432, 60) rotate(-10)" opacity="0.92">
            {/* Thân tàu gỗ đắm */}
            <path d="M -56,10 L -46,-8 L 54,-4 L 66,10 Z" fill="#292524" stroke="#78350f" strokeWidth="1.4" />
            {/* Cột buồm chính & buồm gãy */}
            <line x1="-8" y1="-6" x2="-8" y2="-39" stroke="#44403c" strokeWidth="3.2" />
            <line x1="26" y1="-5" x2="35" y2="-28" stroke="#44403c" strokeWidth="2.6" />
            {/* Đài quan sát & cờ rách hải tặc */}
            <rect x="-15" y="-28" width="14" height="5" fill="#292524" />
            <path d="M -8,-38 L 14,-34 L 6,-29 L 16,-25 L -8,-26 Z" fill="#991b1b" />
            {/* Buồm rách bay trong gió */}
            <path d="M -8,-23 Q 10,-18 8,-8 L -8,-12 Z" fill="#fef3c7" opacity="0.28" />
          </g>
          {/* Ánh vàng rương kho báu lấp lánh dưới đáy vịnh */}
          <circle cx="440" cy="96" r="18" fill="#fbbf24" opacity="0.22">
            <animate attributeName="opacity" values="0.12;0.34;0.12" dur="2.6s" repeatCount="indefinite" />
          </circle>
          <polygon points="440,86 442,92 448,94 442,96 440,102 438,96 432,94 438,92" fill="#fef08a" opacity="0.9" />
          <polygon points="154,90 155.5,94 159.5,95.5 155.5,97 154,101 152.5,97 148.5,95.5 152.5,94" fill="#fcd34d" opacity="0.7" />
        </g>
      )}

      {/* V9: Đền Ngọc Trai Huyền Ảo (Coral Island) — Vỏ sò đền thờ khổng lồ tỏa hào quang xà cừ */}
      {motif === 'pearl_shrine' && (
        <g>
          {/* Trụ ánh sáng huyền dịu chiếu xuống đền sò */}
          <polygon points="434,0 506,0 546,116 394,116" fill="#f5d0fe" opacity="0.11" />
          {/* Vỏ Sò Thánh Địa khổng lồ bờ Đông */}
          <g transform="translate(470, 62)">
            <path d="M -42,4 C -44,-26 -18,-40 0,-42 C 18,-40 44,-26 42,4 Z" fill="#701a75" stroke="#f0abfc" strokeWidth="1.6" opacity="0.88" />
            <path d="M -26,4 C -24,-22 -8,-34 0,-36 C 8,-34 24,-22 26,4" fill="none" stroke="#f5d0fe" strokeWidth="1.2" opacity="0.6" />
            <line x1="0" y1="4" x2="0" y2="-38" stroke="#f5d0fe" strokeWidth="1.2" opacity="0.55" />
            {/* Viên Ngọc Trai Minh Châu phát sáng ở trung tâm */}
            <circle cx="0" cy="-10" r="15" fill={`url(#zpearl_${uid})`} />
            <circle cx="0" cy="-10" r="7.5" fill="#ffffff" opacity="0.95">
              <animate attributeName="r" values="7;8.4;7" dur="2.8s" repeatCount="indefinite" />
            </circle>
          </g>
          {/* Hạt dạ quang xà cừ trôi bồng bềnh */}
          {[
            [110, 40, '#f5d0fe', '3.2s'],
            [218, 86, '#67e8f9', '2.9s'],
            [334, 46, '#e879f9', '3.5s'],
            [562, 78, '#a5f3fc', '2.7s'],
          ].map(([px, py, col, dur], i) => (
            <circle key={i} cx={Number(px)} cy={Number(py)} r="2.6" fill={String(col)} opacity="0.85">
              <animate attributeName="cy" values={`${Number(py) + 6};${Number(py) - 8};${Number(py) + 6}`} dur={String(dur)} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      )}

      {/* V10: Hố Sâu Núi Lửa Biển (Coral Island) — Vành đai đá Obsidian, mạch dung nham & tàn lửa bay */}
      {motif === 'volcano_trench' && (
        <g>
          {/* Rặng núi lửa đá Obsidian hai bên */}
          <polygon points="0,66 48,26 118,46 186,66" fill="#1c1917" stroke="#7f1d1d" strokeWidth="1.2" />
          <polygon points="440,66 516,18 574,34 640,14 640,66" fill="#1c1917" stroke="#991b1b" strokeWidth="1.2" />
          {/* Mạch dung nham đỏ rực chảy dọc vách đá */}
          <path d="M 516,20 Q 524,42 506,64" fill="none" stroke="#f97316" strokeWidth="2.8" opacity="0.9" />
          <path d="M 516,20 Q 524,42 506,64" fill="none" stroke="#fde047" strokeWidth="1.1" />
          <path d="M 50,28 Q 62,48 76,65" fill="none" stroke="#ef4444" strokeWidth="2.2" opacity="0.85" />
          {/* Quầng sáng khe nhiệt thủy dưới đáy hố sâu */}
          <ellipse cx="320" cy="92" rx="140" ry="15" fill="#ef4444" opacity="0.32">
            <animate attributeName="opacity" values="0.2;0.42;0.2" dur="2.2s" repeatCount="indefinite" />
          </ellipse>
          {/* Tàn lửa núi lửa bay bốc lên */}
          {[
            [112, 54, '#fde047', '2.6s'],
            [248, 62, '#fb923c', '3.1s'],
            [386, 50, '#ef4444', '2.4s'],
            [508, 42, '#fde047', '2.2s'],
            [566, 56, '#fb923c', '2.9s'],
          ].map(([ex, ey, col, dur], i) => (
            <circle key={i} cx={Number(ex)} cy={Number(ey)} r="2.2" fill={String(col)} opacity="0.9">
              <animate attributeName="cy" values={`${Number(ey) + 20};${Number(ey) - 34};${Number(ey) + 20}`} dur={String(dur)} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;1;0" dur={String(dur)} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      )}

      {/* V11: Bến Hoa Đăng Phố Cổ (Lantern Town) — Mái ngói phố Hội, dây đèn lồng & hoa đăng trôi sông */}
      {motif === 'lantern_river' && (
        <g>
          {/* Bóng mái ngói cổ phố Hội bờ sông */}
          <g fill="#291512" opacity="0.85">
            <path d="M 16,66 L 16,44 L 44,32 L 76,44 L 76,66 Z" />
            <path d="M 74,66 L 74,48 L 106,38 L 138,48 L 138,66 Z" />
            <path d="M 508,66 L 508,42 L 548,28 L 588,42 L 588,66 Z" />
            <rect x="34" y="48" width="12" height="10" rx="1.5" fill="#fbbf24" opacity="0.72" />
            <rect x="98" y="51" width="12" height="9" rx="1.5" fill="#fb923c" opacity="0.68" />
            <rect x="536" y="47" width="14" height="11" rx="1.5" fill="#fde047" opacity="0.76" />
          </g>
          {/* Dây treo đèn lồng lụa vàng-đỏ bắc ngang trời đêm */}
          <path d="M 124,38 Q 320,62 518,36" fill="none" stroke="#78350f" strokeWidth="1.2" opacity="0.8" />
          {[
            [184, 46, '#f59e0b'],
            [252, 50, '#ef4444'],
            [320, 52, '#fbbf24'],
            [388, 50, '#f97316'],
            [456, 45, '#ef4444'],
          ].map(([lx, ly, col], i) => (
            <g key={i} transform={`translate(${lx},${ly})`}>
              <circle cx="0" cy="4" r="10" fill={String(col)} opacity="0.22" />
              <ellipse cx="0" cy="4" rx="5.2" ry="6.2" fill={String(col)} stroke="#fef08a" strokeWidth="0.8" />
            </g>
          ))}
          {/* Hoa đăng giấy trôi lấp lánh trên sông chữ S + vệt phản chiếu */}
          {[
            [148, 86],
            [296, 94],
            [426, 84],
            [548, 96],
          ].map(([fx, fy], i) => (
            <g key={i}>
              <ellipse cx={fx} cy={fy + 7} rx="14" ry="2.8" fill="#fbbf24" opacity="0.32" />
              <polygon points={`${fx - 6},${fy + 2} ${fx + 6},${fy + 2} ${fx + 4},${fy - 3} ${fx - 4},${fy - 3}`} fill="#fb923c" />
              <circle cx={fx} cy={fy - 4} r="2.2" fill="#fef08a">
                <animate attributeName="opacity" values="0.65;1;0.65" dur={`${2 + i * 0.4}s`} repeatCount="indefinite" />
              </circle>
            </g>
          ))}
        </g>
      )}

      {/* V12: Rừng Trúc Sương Mù (Lantern Town) — Thân trúc ngọc, cầu gỗ đỏ uốn vòm & màn sương bảng lảng */}
      {motif === 'bamboo_mist' && (
        <g>
          {/* Cầu gỗ đỏ vòm cong giữa màn sương */}
          <path d="M 232,68 Q 320,38 408,68" fill="none" stroke="#b91c1c" strokeWidth="5.5" opacity="0.8" />
          <path d="M 244,68 Q 320,44 396,68" fill="none" stroke="#f87171" strokeWidth="1.5" opacity="0.65" />
          {/* Rừng trúc ngọc bích hai bên */}
          <g stroke="#065f46" strokeLinecap="round" opacity="0.88">
            <line x1="28" y1="0" x2="22" y2="70" strokeWidth="5" />
            <line x1="48" y1="0" x2="46" y2="68" strokeWidth="4" stroke="#047857" />
            <line x1="72" y1="0" x2="78" y2="66" strokeWidth="3.5" stroke="#10b981" />
            <line x1="566" y1="0" x2="560" y2="66" strokeWidth="3.8" stroke="#10b981" />
            <line x1="592" y1="0" x2="594" y2="68" strokeWidth="4.4" stroke="#047857" />
            <line x1="616" y1="0" x2="622" y2="70" strokeWidth="5" />
          </g>
          {/* Lá trúc rủ nhẹ */}
          <g fill="#34d399" opacity="0.65">
            <ellipse cx="38" cy="20" rx="10" ry="2.6" transform="rotate(-24 38 20)" />
            <ellipse cx="62" cy="30" rx="9" ry="2.4" transform="rotate(20 62 30)" />
            <ellipse cx="578" cy="24" rx="10" ry="2.5" transform="rotate(22 578 24)" />
            <ellipse cx="604" cy="36" rx="9" ry="2.3" transform="rotate(-20 604 36)" />
          </g>
          {/* Dải sương mù ngọc trôi ngang mặt nước */}
          <ellipse cx="190" cy="68" rx="160" ry="12" fill="#a7f3d0" opacity="0.22" />
          <ellipse cx="460" cy="66" rx="170" ry="13" fill="#ecfdf5" opacity="0.2" />
        </g>
      )}

      {/* V13: Đảo Hoa Sen Cổ Trấn (Lantern Town) — Bóng Cổ Tự Chùa Son phản chiếu mặt sông & đèn lụa chu sa */}
      {motif === 'pagoda_lotus' && (
        <g>
          {/* Cổ Tự 3 tầng mái cong rực ánh chu sa */}
          <g transform="translate(476, 65)" opacity="0.92">
            <rect x="-26" y="-11" width="52" height="13" fill="#4c0519" />
            <path d="M -38,-11 Q 0,-18 38,-11 L 28,-20 L -28,-20 Z" fill="#9f1239" stroke="#fbbf24" strokeWidth="0.9" />
            <rect x="-18" y="-29" width="36" height="9" fill="#4c0519" />
            <path d="M -28,-29 Q 0,-35 28,-29 L 20,-37 L -20,-37 Z" fill="#be123c" stroke="#fde047" strokeWidth="0.9" />
            <path d="M -16,-37 L 0,-47 L 16,-37 Z" fill="#e11d48" stroke="#fde047" strokeWidth="0.9" />
            <rect x="-8" y="-8" width="16" height="7" rx="1.5" fill="#fde047" opacity="0.88" />
          </g>
          {/* Bóng Cổ Tự lung linh phản chiếu dưới nước */}
          <g opacity="0.34">
            <rect x="448" y="72" width="56" height="5" rx="2" fill="#f43f5e" />
            <rect x="456" y="81" width="40" height="4.5" rx="2" fill="#fbbf24" />
            <rect x="464" y="90" width="24" height="4" rx="2" fill="#fb7185" />
            <rect x="470" y="99" width="12" height="3.5" rx="2" fill="#fde047" />
          </g>
          {/* Lá sen & đèn lồng chu sa bay bổng */}
          <ellipse cx="146" cy="90" rx="26" ry="6.5" fill="#15803d" opacity="0.72" />
          <circle cx="146" cy="84" r="4.5" fill="#fda4af" />
          <ellipse cx="288" cy="96" rx="22" ry="5.5" fill="#166534" opacity="0.72" />
          <circle cx="288" cy="91" r="4" fill="#fb7185" />
          <g fill="#f43f5e" opacity="0.86">
            <ellipse cx="192" cy="28" rx="4.5" ry="5.5" stroke="#fde047" strokeWidth="0.9">
              <animate attributeName="cy" values="30;22;30" dur="3.4s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="356" cy="22" rx="4" ry="5" stroke="#fde047" strokeWidth="0.8">
              <animate attributeName="cy" values="20;28;20" dur="3.8s" repeatCount="indefinite" />
            </ellipse>
          </g>
        </g>
      )}

      {/* V14: Sông Ngân Hà Hoa Đăng (Lantern Town) — Trăng rằm bạc, dải ngân hà & dòng hoa đăng tinh tú */}
      {motif === 'moon_galaxy_river' && (
        <g>
          {/* Dải Ngân Hà uốn ngang trời đêm */}
          <path d="M 40,46 Q 240,8 430,28 T 620,10" fill="none" stroke="#818cf8" strokeWidth="14" opacity="0.16" strokeLinecap="round" />
          {/* Vầng Trăng Rằm Bạc lớn + vầng hào quang */}
          <circle cx="496" cy="30" r="28" fill="#c7d2fe" opacity="0.18" />
          <circle cx="496" cy="30" r="15" fill="#f8fafc" opacity="0.94" />
          {/* Bóng trăng bạc trên sông */}
          <ellipse cx="496" cy="78" rx="34" ry="4.5" fill="#e0e7ff" opacity="0.34" />
          <ellipse cx="496" cy="92" rx="22" ry="3" fill="#c7d2fe" opacity="0.26" />
          {/* Dải hoa đăng trôi tạo thành sông sao */}
          {[
            [92, 98, 3.2],
            [176, 90, 2.8],
            [258, 84, 2.5],
            [342, 78, 2.2],
            [412, 74, 1.8],
          ].map(([gx, gy, gr], i) => (
            <g key={i}>
              <circle cx={gx} cy={gy} r={gr * 3.4} fill="#fde047" opacity="0.2" />
              <circle cx={gx} cy={gy} r={gr} fill="#fef9c3">
                <animate attributeName="opacity" values="0.5;1;0.5" dur={`${2.1 + i * 0.35}s`} repeatCount="indefinite" />
              </circle>
            </g>
          ))}
        </g>
      )}

      {/* V15: Bến Cảng Cực Quang (Aurora Fjord) — Dải Bắc Cực Quang uốn lượn, núi tuyết & nhà cảng ấm áp */}
      {motif === 'aurora_harbor' && (
        <g>
          {/* Hai dải Cực Quang lục bảo–lam–tím uốn lượn */}
          <path d="M 10,36 Q 160,6 320,28 T 630,18" fill="none" stroke={`url(#zaur_${uid})`} strokeWidth="18" strokeLinecap="round" opacity="0.72">
            <animate attributeName="opacity" values="0.52;0.86;0.52" dur="4.6s" repeatCount="indefinite" />
          </path>
          <path d="M 70,50 Q 250,24 410,40 T 610,30" fill="none" stroke={`url(#zaur_${uid})`} strokeWidth="10" strokeLinecap="round" opacity="0.48" />
          {/* Núi vịnh Fjord phủ tuyết & ánh đèn cảng Bắc Âu */}
          <polygon points="0,66 76,28 158,66" fill="#0f2942" opacity="0.88" />
          <polygon points="56,38 76,28 98,39 76,43" fill="#e0f2fe" opacity="0.65" />
          <polygon points="480,66 562,24 640,60 640,66" fill="#0f2942" opacity="0.88" />
          <polygon points="540,35 562,24 584,36 562,40" fill="#e0f2fe" opacity="0.62" />
          {/* Đèn nhà gỗ cảng ấm áp phản chiếu mặt vịnh */}
          <rect x="108" y="54" width="18" height="12" fill="#451a03" />
          <rect x="113" y="57" width="8" height="5" fill="#fde047" />
          <ellipse cx="117" cy="76" rx="14" ry="3" fill="#fde047" opacity="0.32" />
          {/* Cực quang phản chiếu xuống mặt vịnh */}
          <ellipse cx="340" cy="84" rx="130" ry="7" fill="#34d399" opacity="0.22" />
          <ellipse cx="430" cy="96" rx="95" ry="5" fill="#a78bfa" opacity="0.2" />
        </g>
      )}

      {/* V16: Vịnh Chiến Thuyền Viking (Aurora Fjord) — Tảng băng trôi góc cạnh & chiến thuyền đầu rồng đóng băng */}
      {motif === 'viking_iceberg' && (
        <g>
          {/* Các tảng băng trôi sắc cạnh */}
          <polygon points="36,68 78,24 128,42 152,68" fill="#7dd3fc" opacity="0.58" />
          <polygon points="78,24 102,42 128,42 94,68 78,24" fill="#e0f2fe" opacity="0.55" />
          <polygon points="512,68 558,28 608,46 632,68" fill="#38bdf8" opacity="0.48" />
          {/* Bóng Chiến Thuyền Đầu Rồng Viking đóng băng */}
          <g transform="translate(384, 58)" opacity="0.9">
            <path d="M -52,8 Q 0,18 52,6 L 44,-6 Q 0,2 -44,-6 Z" fill="#1e293b" stroke="#7dd3fc" strokeWidth="1.2" />
            {/* Mũi tàu đầu rồng Viking */}
            <path d="M -44,-5 Q -56,-18 -48,-26 Q -42,-28 -38,-22" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 44,-5 Q 54,-16 48,-22" fill="none" stroke="#94a3b8" strokeWidth="2.6" strokeLinecap="round" />
            {/* Cột buồm & hàng khiên tròn dọc mạn thuyền */}
            <line x1="0" y1="-2" x2="0" y2="-40" stroke="#475569" strokeWidth="2.8" />
            <line x1="-22" y1="-26" x2="22" y2="-26" stroke="#64748b" strokeWidth="2" />
            {[-26, -13, 0, 13, 26].map((sx) => (
              <circle key={sx} cx={sx} cy="4" r="3.6" fill="#0284c7" stroke="#e2e8f0" strokeWidth="0.9" />
            ))}
          </g>
          {/* Tuyết gió Bắc Cực */}
          <g fill="#f1f5f9" opacity="0.8">
            <circle cx="196" cy="24" r="1.7" />
            <circle cx="270" cy="40" r="1.5" />
            <circle cx="486" cy="22" r="2" />
            <circle cx="236" cy="14" r="1.3" />
          </g>
        </g>
      )}

      {/* V17: Đảo Suối Nóng Onsen Tuyết (Aurora Fjord) — Đá tuyết, đèn gỗ Onsen & làn khói nóng bốc cao */}
      {motif === 'snow_onsen' && (
        <g>
          {/* Hào quang ấm áp của đầm nước địa nhiệt */}
          <ellipse cx="320" cy="84" rx="190" ry="26" fill="#2dd4bf" opacity="0.22" />
          <ellipse cx="480" cy="56" rx="80" ry="22" fill="#fb923c" opacity="0.24" />
          {/* Đá núi lửa phủ tuyết hai bên bờ đầm */}
          <path d="M 0,68 Q 54,42 132,66 Z" fill="#292524" />
          <path d="M 16,54 Q 56,42 104,55 Q 60,52 16,54 Z" fill="#f8fafc" opacity="0.85" />
          <path d="M 484,68 Q 558,38 640,62 L 640,68 Z" fill="#292524" />
          <path d="M 512,52 Q 562,38 622,52 Q 566,50 512,52 Z" fill="#f8fafc" opacity="0.85" />
          {/* Đèn lồng gỗ Onsen ấm áp */}
          <g transform="translate(524, 34)">
            <rect x="-2" y="10" width="4" height="18" fill="#78350f" />
            <path d="M -11,4 L 0,-4 L 11,4 Z" fill="#451a03" />
            <rect x="-6" y="4" width="12" height="9" rx="1.5" fill="#fde047" opacity="0.92" />
          </g>
          {/* Làn khói hơi nước Onsen cuộn bốc lên dịu nhẹ */}
          <g fill="none" stroke="#ffedd5" strokeLinecap="round" opacity="0.46">
            <path d="M 186,86 Q 174,64 192,46 T 184,16" strokeWidth="5.5">
              <animate attributeName="opacity" values="0.25;0.58;0.25" dur="3.6s" repeatCount="indefinite" />
            </path>
            <path d="M 318,92 Q 332,68 312,48 T 326,14" strokeWidth="6.5">
              <animate attributeName="opacity" values="0.48;0.2;0.48" dur="4.2s" repeatCount="indefinite" />
            </path>
            <path d="M 434,84 Q 422,64 438,44 T 430,18" strokeWidth="5">
              <animate attributeName="opacity" values="0.22;0.52;0.22" dur="3.9s" repeatCount="indefinite" />
            </path>
          </g>
        </g>
      )}

      {/* V18: Vực Thẳm Sông Băng Vĩnh Cửu (Aurora Fjord) — Tinh thể băng khổng lồ, cực quang tím & tinh tú */}
      {motif === 'glacier_crystals' && (
        <g>
          {/* Vầng tinh vân tím-lam phía cực Bắc */}
          <ellipse cx="320" cy="34" rx="220" ry="26" fill="#7c3aed" opacity="0.22" />
          <path d="M 40,26 Q 220,4 380,26 T 610,16" fill="none" stroke={`url(#zaur_${uid})`} strokeWidth="12" opacity="0.58" strokeLinecap="round" />
          {/* Cụm tinh thể pha lê sông băng vươn cao hai bên */}
          <g opacity="0.88">
            <polygon points="36,68 58,20 82,68" fill="#67e8f9" opacity="0.58" stroke="#e0f2fe" strokeWidth="1" />
            <polygon points="74,68 92,30 112,68" fill="#a78bfa" opacity="0.64" stroke="#ddd6fe" strokeWidth="1" />
            <polygon points="518,68 542,26 568,68" fill="#a78bfa" opacity="0.6" stroke="#ddd6fe" strokeWidth="1" />
            <polygon points="558,68 586,18 614,68" fill="#38bdf8" opacity="0.58" stroke="#e0f2fe" strokeWidth="1.1" />
          </g>
          {/* Tinh thể sáng lấp lánh dưới vực sâu pha lê */}
          <polygon points="212,86 214,91 219,93 214,95 212,100 210,95 205,93 210,91" fill="#67e8f9" opacity="0.85">
            <animate attributeName="opacity" values="0.3;1;0.3" dur="2.2s" repeatCount="indefinite" />
          </polygon>
          <polygon points="434,82 436.5,88 442.5,90.5 436.5,93 434,99 431.5,93 425.5,90.5 431.5,88" fill="#ddd6fe" opacity="0.9">
            <animate attributeName="opacity" values="1;0.3;1" dur="2.6s" repeatCount="indefinite" />
          </polygon>
        </g>
      )}

      {/* V19: Biển Gương Hoàng Hôn (Sunset Mirage) — Biển gương vàng hồng, vầng thái dương lớn & mây phản chiếu */}
      {motif === 'sunset_mirror' && (
        <g>
          {/* Hào quang & đĩa mặt trời hoàng hôn khổng lồ sát đường chân trời */}
          <circle cx="392" cy="56" r="78" fill={`url(#zsun_${uid})`} opacity="0.88" />
          <circle cx="392" cy="57" r="28" fill="#fef08a" opacity="0.95" />
          <circle cx="392" cy="57" r="22" fill="#fffbeb" opacity="0.72" />
          {/* Đường cắt mây mảnh ngang đĩa mặt trời */}
          <rect x="358" y="48" width="68" height="2.2" rx="1" fill="#fb7185" opacity="0.45" />
          <rect x="366" y="55" width="54" height="1.8" rx="1" fill="#f97316" opacity="0.4" />

          {/* Đám mây hoàng hôn hồng-đào bồng bềnh trên bầu trời */}
          <g fill="#fecdd3" opacity="0.42">
            <ellipse cx="146" cy="28" rx="64" ry="8" />
            <ellipse cx="182" cy="25" rx="34" ry="6" fill="#fed7aa" opacity="0.75" />
            <ellipse cx="292" cy="22" rx="46" ry="5.5" fill="#fde68a" opacity="0.55" />
            <ellipse cx="534" cy="30" rx="68" ry="8.5" />
            <ellipse cx="508" cy="26" rx="38" ry="6" fill="#fed7aa" opacity="0.72" />
          </g>

          {/* Đám mây phản chiếu ngược dịu dàng dưới mặt biển gương */}
          <g fill="#fda4af" opacity="0.28">
            <ellipse cx="146" cy="94" rx="68" ry="6.5" />
            <ellipse cx="182" cy="96" rx="36" ry="4.5" fill="#fdba74" opacity="0.7" />
            <ellipse cx="534" cy="92" rx="70" ry="7" />
          </g>

          {/* Trụ ánh nắng vàng hồng phản chiếu lung linh trên mặt gương */}
          <g>
            <ellipse cx="392" cy="70" rx="52" ry="4.2" fill="#fef08a" opacity="0.62">
              <animate attributeName="rx" values="46;58;46" dur="3.6s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="392" cy="78" rx="40" ry="3.2" fill="#fde68a" opacity="0.5">
              <animate attributeName="opacity" values="0.34;0.62;0.34" dur="2.9s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="392" cy="86" rx="30" ry="2.6" fill="#fed7aa" opacity="0.44" />
            <ellipse cx="392" cy="94" rx="22" ry="2" fill="#fef08a" opacity="0.38" />
            <ellipse cx="392" cy="101" rx="14" ry="1.6" fill="#fffbeb" opacity="0.32" />
          </g>

          {/* Đôi cồn cát vàng hồng xa xa & cầu gỗ đèn gương bên trái */}
          <path d="M 0,66 Q 92,50 198,66 Z" fill="#5b1b3a" opacity="0.8" />
          <path d="M 488,66 Q 568,48 640,60 L 640,66 Z" fill="#4c1532" opacity="0.82" />
          <g fill="#7c2d3e" opacity="0.9">
            <rect x="30" y="50" width="6" height="28" rx="1.5" />
            <rect x="66" y="53" width="5.5" height="25" rx="1.5" />
            <rect x="20" y="59" width="62" height="4.5" rx="1.5" fill="#9d3b4e" />
          </g>
          <circle cx="33" cy="46" r="4" fill="#fef08a" />
          <circle cx="33" cy="46" r="10" fill="#fb923c" opacity="0.3" />
          <ellipse cx="33" cy="82" rx="10" ry="2.2" fill="#fde047" opacity="0.38" />

          {/* Cánh hoa & bụi ánh kim vàng hồng bay ngang biển gương */}
          {[
            [118, 42, '#fef08a', '3.4s'],
            [248, 34, '#fecdd3', '4.1s'],
            [338, 48, '#fde68a', '2.8s'],
            [474, 38, '#fecdd3', '3.7s'],
            [572, 46, '#fef08a', '3.1s'],
          ].map(([px, py, col, dur], i) => (
            <circle key={i} cx={Number(px)} cy={Number(py)} r="1.9" fill={String(col)} opacity="0.88">
              <animate attributeName="cy" values={`${Number(py) - 4};${Number(py) + 7};${Number(py) - 4}`} dur={String(dur)} repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.3;0.95;0.3" dur={String(dur)} repeatCount="indefinite" />
            </circle>
          ))}
        </g>
      )}

      {/* V20: Cổng Mặt Trời Chìm (Sunset Mirage) — Cổng vòm hoàng kim ngập nước, tia nắng & đảo pha lê bay */}
      {motif === 'sun_gate' && (
        <g>
          {/* Tia nắng chéo rực rỡ chiếu xiên từ sau Cổng Mặt Trời */}
          <g fill="#fef08a" opacity="0.14">
            <polygon points="390,0 448,0 268,116 184,116">
              <animate attributeName="opacity" values="0.09;0.2;0.09" dur="4.4s" repeatCount="indefinite" />
            </polygon>
            <polygon points="444,0 492,0 436,116 368,116" opacity="0.9" />
            <polygon points="478,0 524,0 618,116 544,116">
              <animate attributeName="opacity" values="0.16;0.07;0.16" dur="3.8s" repeatCount="indefinite" />
            </polygon>
          </g>

          {/* Đảo pha lê lơ lửng bên trái */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0;0,-3.5;0,0" dur="4.8s" repeatCount="indefinite" />
            <path d="M 104,34 Q 140,26 176,34 L 154,48 L 126,46 Z" fill="#581c3a" stroke="#fbbf24" strokeWidth="0.9" opacity="0.92" />
            <polygon points="128,46 136,56 144,47" fill="#fda4af" opacity="0.85" />
            <polygon points="146,47 151,54 156,46" fill="#fde047" opacity="0.8" />
            <polygon points="134,30 140,18 146,30" fill="#fef08a" opacity="0.9" />
          </g>

          {/* Đảo pha lê nhỏ lơ lửng bên phải */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,-2;0,2.5;0,-2" dur="5.2s" repeatCount="indefinite" />
            <path d="M 546,38 Q 574,31 602,38 L 584,48 L 564,47 Z" fill="#4c1532" stroke="#fb923c" strokeWidth="0.85" opacity="0.9" />
            <polygon points="570,47 575,55 581,47" fill="#fde047" opacity="0.85" />
            <polygon points="572,34 577,23 582,34" fill="#fb7185" opacity="0.85" />
          </g>

          {/* Cổng Mặt Trời Chìm khổng lồ bằng vàng ròng ở trung tâm-phải */}
          <g transform="translate(442, 66)">
            <circle cx="0" cy="-24" r="56" fill={`url(#zsun_${uid})`} opacity="0.85" />
            {/* Vòng vòm Cổng Mặt Trời kép */}
            <path d="M -48,2 A 48,44 0 1,1 48,2" fill="none" stroke="#b45309" strokeWidth="10" />
            <path d="M -48,2 A 48,44 0 1,1 48,2" fill="none" stroke="#fbbf24" strokeWidth="5.5" />
            <path d="M -40,2 A 40,36 0 1,1 40,2" fill="none" stroke="#fef08a" strokeWidth="1.6" strokeDasharray="6 4" />
            {/* Hai trụ cột ngập nước */}
            <rect x="-54" y="-8" width="12" height="14" rx="2" fill="#78350f" stroke="#fde047" strokeWidth="1" />
            <rect x="42" y="-8" width="12" height="14" rx="2" fill="#78350f" stroke="#fde047" strokeWidth="1" />
            {/* Vầng Nhật Thực Hoàng Kim xoay giữa cổng */}
            <circle cx="0" cy="-22" r="15" fill="none" stroke="#fef08a" strokeWidth="2.2" strokeDasharray="4 4" opacity="0.9">
              <animateTransform attributeName="transform" type="rotate" from="0 0 -22" to="360 0 -22" dur="14s" repeatCount="indefinite" />
            </circle>
            <circle cx="0" cy="-22" r="9.5" fill="#fffbeb" opacity="0.95" />
            <circle cx="0" cy="-22" r="6" fill="#f59e0b" opacity="0.6" />
          </g>

          {/* Phản chiếu vòm Cổng Mặt Trời lung linh dưới nước */}
          <g transform="translate(442, 68)" opacity="0.38">
            <path d="M -44,0 A 44,24 0 0,0 44,0" fill="none" stroke="#fde047" strokeWidth="4.5" strokeDasharray="10 4" />
            <ellipse cx="0" cy="14" rx="64" ry="8" fill="none" stroke="#fbbf24" strokeWidth="1.3" opacity="0.7" />
            <ellipse cx="0" cy="24" rx="42" ry="5" fill="#fde047" opacity="0.35" />
          </g>

          {/* Hạt nắng vàng bốc lên từ vòng khảm cổ */}
          {[
            [236, 86, '2.8s'],
            [356, 82, '3.2s'],
            [442, 76, '2.4s'],
            [520, 88, '3.6s'],
          ].map(([sx, sy, dur], i) => (
            <polygon
              key={i}
              points={`${sx},${Number(sy) - 4} ${Number(sx) + 1.2},${Number(sy) - 1.2} ${Number(sx) + 4},${sy} ${Number(sx) + 1.2},${Number(sy) + 1.2} ${sx},${Number(sy) + 4} ${Number(sx) - 1.2},${Number(sy) + 1.2} ${Number(sx) - 4},${sy} ${Number(sx) - 1.2},${Number(sy) - 1.2}`}
              fill="#fef08a"
              opacity="0.9"
            >
              <animate attributeName="opacity" values="0.25;1;0.25" dur={String(dur)} repeatCount="indefinite" />
            </polygon>
          ))}
        </g>
      )}

      {/* V21: Bến Thiên Hà Trôi (Starfall Abyss) — Cầu bến ngân hà, dải tinh vân phát quang & bụi sao */}
      {motif === 'galaxy_pier' && (
        <g>
          {/* Dải mây tinh vân cyan–tím–hồng cuộn ngang bầu trời đêm */}
          <ellipse cx="260" cy="30" rx="185" ry="22" fill="#7c3aed" opacity="0.26" />
          <ellipse cx="458" cy="26" rx="150" ry="18" fill="#06b6d4" opacity="0.22" />
          <path d="M 10,48 Q 180,6 350,30 T 632,14" fill="none" stroke={`url(#zneb_${uid})`} strokeWidth="22" strokeLinecap="round" opacity="0.78">
            <animate attributeName="opacity" values="0.58;0.9;0.58" dur="5.2s" repeatCount="indefinite" />
          </path>
          <path d="M 70,56 Q 270,22 440,42 T 618,28" fill="none" stroke={`url(#zneb_${uid})`} strokeWidth="10" strokeLinecap="round" opacity="0.48" />

          {/* Phản chiếu tinh vân lấp lánh dưới đầm thiên hà */}
          <path d="M 30,86 Q 210,104 370,84 T 610,96" fill="none" stroke={`url(#zneb_${uid})`} strokeWidth="14" strokeLinecap="round" opacity="0.34" />

          {/* Đài Thiên Văn cổ kính xa xa bên phải */}
          <g transform="translate(534, 66)" opacity="0.88">
            <path d="M -52,0 Q 0,-18 52,0 Z" fill="#130f33" />
            <path d="M -18,-10 A 18,16 0 0,1 18,-10 Z" fill="#1e1b4b" stroke="#67e8f9" strokeWidth="1" />
            <rect x="-14" y="-10" width="28" height="10" fill="#16143a" />
            <line x1="6" y1="-22" x2="18" y2="-32" stroke="#a5f3fc" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="0" cy="-5" r="3" fill="#67e8f9" opacity="0.9" />
          </g>

          {/* Bến Thiên Hà Trôi bên trái (với đèn lồng tinh tú phát quang) */}
          <g opacity="0.92">
            <path d="M 0,68 L 198,64 L 210,72 L 0,78 Z" fill="#1e1b4b" stroke="#818cf8" strokeWidth="1.1" />
            <line x1="42" y1="67" x2="42" y2="42" stroke="#c4b5fd" strokeWidth="1.8" />
            <circle cx="42" cy="40" r="3.6" fill="#67e8f9" />
            <circle cx="42" cy="40" r="10" fill="#67e8f9" opacity="0.28" />
            <line x1="138" y1="65" x2="138" y2="44" stroke="#c4b5fd" strokeWidth="1.6" />
            <circle cx="138" cy="42" r="3.4" fill="#f0abfc" />
            <circle cx="138" cy="42" r="9.5" fill="#e879f9" opacity="0.28" />
            <ellipse cx="138" cy="84" rx="12" ry="2.4" fill="#f0abfc" opacity="0.34" />
          </g>

          {/* Đom đóm sao & hạt tinh tú phát sáng trôi lơ lửng */}
          {[
            [188, 34, '#67e8f9', '2.4s'],
            [282, 46, '#f0abfc', '3.1s'],
            [362, 22, '#fef08a', '2.7s'],
            [432, 48, '#67e8f9', '3.5s'],
            [298, 86, '#a5f3fc', '2.9s'],
            [454, 92, '#f5d0fe', '2.6s'],
          ].map(([mx, my, col, dur], i) => (
            <g key={i}>
              <circle cx={Number(mx)} cy={Number(my)} r="4.5" fill={String(col)} opacity="0.22">
                <animate attributeName="opacity" values="0.08;0.48;0.08" dur={String(dur)} repeatCount="indefinite" />
              </circle>
              <circle cx={Number(mx)} cy={Number(my)} r="1.8" fill={String(col)}>
                <animate attributeName="cy" values={`${Number(my) + 3};${Number(my) - 4};${Number(my) + 3}`} dur={String(dur)} repeatCount="indefinite" />
              </circle>
            </g>
          ))}
        </g>
      )}

      {/* V22: Hố Đen Pha Lê Sao Băng (Starfall Abyss) — Miệng hố thiên thạch pha lê, xoáy hố đen & mưa sao băng */}
      {motif === 'starfall_crater' && (
        <g>
          {/* Vầng tinh vân tím-chàm sâu phía trên miệng hố */}
          <ellipse cx="348" cy="36" rx="210" ry="26" fill="#6b21a8" opacity="0.28" />
          <ellipse cx="348" cy="40" rx="120" ry="15" fill="#0891b2" opacity="0.24" />

          {/* 3 vệt SAO BĂNG hoạt hình lao chéo qua bầu trời đêm! */}
          <g>
            <line x1="120" y1="6" x2="178" y2="28" stroke={`url(#zmeteor_${uid})`} strokeWidth="2.2" strokeLinecap="round">
              <animateTransform attributeName="transform" type="translate" values="-60,-20; 210,72; 210,72" keyTimes="0;0.35;1" dur="3.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;1;0;0" keyTimes="0;0.14;0.36;1" dur="3.4s" repeatCount="indefinite" />
            </line>
            <line x1="340" y1="4" x2="404" y2="28" stroke={`url(#zmeteor_${uid})`} strokeWidth="2.4" strokeLinecap="round">
              <animateTransform attributeName="transform" type="translate" values="-40,-18; 195,68; 195,68" keyTimes="0;0.32;1" dur="4.2s" begin="1.1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;1;0;0" keyTimes="0;0.12;0.33;1" dur="4.2s" begin="1.1s" repeatCount="indefinite" />
            </line>
            <line x1="220" y1="8" x2="266" y2="24" stroke="#f5d0fe" strokeWidth="1.6" strokeLinecap="round">
              <animateTransform attributeName="transform" type="translate" values="-50,-16; 180,62; 180,62" keyTimes="0;0.3;1" dur="2.9s" begin="2.0s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;0.95;0;0" keyTimes="0;0.12;0.32;1" dur="2.9s" begin="2.0s" repeatCount="indefinite" />
            </line>
          </g>

          {/* Vành miệng hố thiên thạch đá Obsidian & gai pha lê phát quang hai bên */}
          <g>
            <polygon points="0,68 46,34 114,48 164,68" fill="#0f0722" stroke="#4c1d95" strokeWidth="1.2" />
            <polygon points="28,66 48,20 70,66" fill="#c084fc" opacity="0.7" stroke="#f5d0fe" strokeWidth="1" />
            <polygon points="68,66 86,32 104,66" fill="#38bdf8" opacity="0.65" stroke="#cffafe" strokeWidth="1" />
            <polygon points="484,68 534,42 590,28 640,18 640,68" fill="#0f0722" stroke="#581c87" strokeWidth="1.2" />
            <polygon points="518,66 540,24 562,66" fill="#38bdf8" opacity="0.68" stroke="#e0f2fe" strokeWidth="1" />
            <polygon points="564,66 590,16 616,66" fill="#e879f9" opacity="0.72" stroke="#fdf4ff" strokeWidth="1.1" />
          </g>

          {/* Vòng xoáy Hố Đen Pha Lê giữa đáy vực nước */}
          <g transform="translate(348, 88)">
            <ellipse cx="0" cy="0" rx="118" ry="15" fill="none" stroke="#c084fc" strokeWidth="1.6" strokeDasharray="14 8" opacity="0.58">
              <animate attributeName="stroke-dashoffset" values="0;-44" dur="3.6s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="0" cy="0" rx="82" ry="10.5" fill="none" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="10 6" opacity="0.68">
              <animate attributeName="stroke-dashoffset" values="0;32" dur="2.6s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="0" cy="0" rx="46" ry="6.5" fill="#030112" stroke="#f0abfc" strokeWidth="1.6" opacity="0.92" />
            <ellipse cx="0" cy="0" rx="28" ry="3.6" fill="#090220" stroke="#67e8f9" strokeWidth="0.9" opacity="0.85" />
          </g>

          {/* Tinh tú 4 cánh lấp lánh mạnh quanh miệng hố */}
          {[
            [188, 28, '#67e8f9', '2.1s'],
            [316, 18, '#f5d0fe', '1.8s'],
            [452, 30, '#fef08a', '2.5s'],
            [228, 86, '#f0abfc', '2.2s'],
            [474, 84, '#67e8f9', '1.9s'],
          ].map(([sx, sy, col, dur], i) => (
            <polygon
              key={i}
              points={`${sx},${Number(sy) - 5} ${Number(sx) + 1.4},${Number(sy) - 1.4} ${Number(sx) + 5},${sy} ${Number(sx) + 1.4},${Number(sy) + 1.4} ${sx},${Number(sy) + 5} ${Number(sx) - 1.4},${Number(sy) + 1.4} ${Number(sx) - 5},${sy} ${Number(sx) - 1.4},${Number(sy) - 1.4}`}
              fill={String(col)}
              opacity="0.95"
            >
              <animate attributeName="opacity" values="0.2;1;0.2" dur={String(dur)} repeatCount="indefinite" />
            </polygon>
          ))}
        </g>
      )}

      {/* 3. ĐƯỜNG CHÂN TRỜI & SÓNG NƯỚC LĂN TĂN THEO BẢNG MÀU VÙNG */}
      <line x1="0" y1="66" x2="640" y2="66" stroke={theme.rippleColor} strokeWidth="1.2" opacity="0.45" />
      <g stroke={theme.rippleColor} strokeLinecap="round" opacity="0.38">
        <line x1="48" y1="78" x2="132" y2="78" strokeWidth="1.4" />
        <line x1="214" y1="84" x2="316" y2="84" strokeWidth="1.3" />
        <line x1="396" y1="76" x2="486" y2="76" strokeWidth="1.4" />
        <line x1="518" y1="90" x2="604" y2="90" strokeWidth="1.2" />
        <line x1="120" y1="100" x2="226" y2="100" strokeWidth="1.1" />
        <line x1="340" y1="102" x2="444" y2="102" strokeWidth="1.2" />
      </g>

      {/* 4. HIỆU ỨNG MƯA (RAIN) */}
      {rain && (
        <g stroke="#bae6fd" strokeWidth="1.1" opacity="0.45" strokeLinecap="round">
          {[42, 98, 158, 224, 290, 356, 422, 488, 554, 608].map((rx, idx) => (
            <line key={idx} x1={rx} y1={6 + (idx % 3) * 14} x2={rx - 10} y2={26 + (idx % 3) * 14}>
              <animate attributeName="y1" values="0;72;0" dur={`${0.75 + (idx % 4) * 0.12}s`} repeatCount="indefinite" />
              <animate attributeName="y2" values="20;92;20" dur={`${0.75 + (idx % 4) * 0.12}s`} repeatCount="indefinite" />
            </line>
          ))}
        </g>
      )}

      {/* 5. HIỆU ỨNG CƠN SỐT ĐÀN CÁ VÀNG (FRENZY) */}
      {frenzy && (
        <g>
          <rect x="0" y="0" width="640" height="116" fill={`url(#zglow_${uid})`} opacity="0.32" />
          {[
            [118, 32],
            [244, 22],
            [392, 28],
            [522, 34],
            [316, 88],
          ].map(([sx, sy], i) => (
            <polygon
              key={i}
              points={`${sx},${sy - 5} ${sx + 1.5},${sy - 1.5} ${sx + 5},${sy} ${sx + 1.5},${sy + 1.5} ${sx},${sy + 5} ${sx - 1.5},${sy + 1.5} ${sx - 5},${sy} ${sx - 1.5},${sy - 1.5}`}
              fill="#fef08a"
              opacity="0.92"
            >
              <animate attributeName="opacity" values="0.25;1;0.25" dur={`${1.4 + i * 0.25}s`} repeatCount="indefinite" />
            </polygon>
          ))}
        </g>
      )}

      {/* 6. XUNG BỌT NƯỚC KHI CÁ CẮN CÂU (BITE) */}
      {isBite && (
        <g>
          <ellipse cx="320" cy="84" rx="68" ry="12" fill="none" stroke="#fde047" strokeWidth="2" opacity="0.78">
            <animate attributeName="rx" values="30;92;30" dur="0.7s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.9;0.1;0.9" dur="0.7s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}

      {/* Lớp phủ dịu để chữ HUD đè lên luôn sắc nét */}
      <rect x="0" y="0" width="640" height="116" fill={`url(#zfade_${uid})`} />
    </svg>
  );
};

// =========================================================================
// NỀN NƯỚC THANH ĐẤU CÁ THEO VÙNG (ZONE WATER TRACK ART)
// =========================================================================

export const ZoneWaterTrackArt: React.FC<{ zoneId: number; frenzy?: boolean }> = ({ zoneId, frenzy = false }) => {
  const uid = useId().replace(/:/g, '');
  const theme = getZoneFishingTheme(zoneId);
  const { motif } = theme;

  return (
    <svg
      viewBox="0 0 480 48"
      preserveAspectRatio="none"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        display: 'block',
      }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`ztbg_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={theme.waterTop} />
          <stop offset="52%" stopColor={theme.waterMid} />
          <stop offset="100%" stopColor={theme.waterDeep} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="480" height="48" fill={`url(#ztbg_${uid})`} />

      {/* Gợn dòng chảy nhẹ */}
      <path d="M 0,14 Q 60,9 120,14 T 240,14 T 360,14 T 480,14" fill="none" stroke={theme.rippleColor} strokeWidth="1.2" opacity="0.28" />
      <path d="M 0,34 Q 80,29 160,34 T 320,34 T 480,34" fill="none" stroke={theme.foamColor} strokeWidth="1" opacity="0.2" />

      {/* Họa tiết đặc trưng từng nhóm vùng ngay trong mặt nước thanh kéo */}
      {(motif === 'tiki_reef' || motif === 'coral_lighthouse') && (
        <g stroke={theme.secondary} strokeWidth="2.4" fill="none" opacity="0.3" strokeLinecap="round">
          <path d="M 38,48 Q 38,34 30,28 M 38,40 Q 46,32 50,26" />
          <path d="M 432,48 Q 432,34 424,28 M 432,40 Q 440,34 446,28" />
        </g>
      )}
      {motif === 'volcano_trench' && (
        <g fill="#fb923c" opacity="0.5">
          <circle cx="64" cy="36" r="2.2" />
          <circle cx="192" cy="18" r="1.8" />
          <circle cx="348" cy="34" r="2.4" />
          <circle cx="426" cy="20" r="1.8" />
        </g>
      )}
      {(motif === 'lantern_river' || motif === 'pagoda_lotus' || motif === 'moon_galaxy_river') && (
        <g fill="#fde047" opacity="0.32">
          <ellipse cx="76" cy="24" rx="16" ry="3" />
          <ellipse cx="244" cy="20" rx="20" ry="3" />
          <ellipse cx="408" cy="28" rx="16" ry="3" />
        </g>
      )}
      {(motif === 'aurora_harbor' || motif === 'glacier_crystals') && (
        <path d="M 10,22 Q 150,6 280,24 T 470,18" fill="none" stroke={theme.accent} strokeWidth="6" opacity="0.22" strokeLinecap="round" />
      )}
      {(motif === 'frost_waterfall' || motif === 'viking_iceberg' || motif === 'glacier_crystals') && (
        <g fill="#e0f2fe" opacity="0.22">
          <polygon points="24,48 38,30 52,48" />
          <polygon points="426,48 444,28 460,48" />
        </g>
      )}
      {motif === 'snow_onsen' && (
        <g fill="none" stroke="#ffedd5" strokeWidth="2.4" opacity="0.24" strokeLinecap="round">
          <path d="M 88,46 Q 82,28 92,10" />
          <path d="M 388,46 Q 396,26 384,8" />
        </g>
      )}
      {motif === 'pearl_shrine' && (
        <g fill="#f5d0fe" opacity="0.42">
          <circle cx="90" cy="24" r="3" />
          <circle cx="240" cy="14" r="2.2" />
          <circle cx="390" cy="30" r="3" />
        </g>
      )}
      {(motif === 'sunset_mirror' || motif === 'sun_gate') && (
        <g>
          <ellipse cx="120" cy="24" rx="44" ry="4" fill="#fde047" opacity="0.28" />
          <ellipse cx="280" cy="18" rx="56" ry="3.5" fill="#fecdd3" opacity="0.26" />
          <ellipse cx="408" cy="30" rx="38" ry="3.2" fill="#fbbf24" opacity="0.3" />
        </g>
      )}
      {(motif === 'galaxy_pier' || motif === 'starfall_crater') && (
        <g>
          <path d="M 10,24 Q 150,8 290,26 T 470,18" fill="none" stroke="#c084fc" strokeWidth="7" opacity="0.24" strokeLinecap="round" />
          <circle cx="72" cy="16" r="1.8" fill="#67e8f9" opacity="0.8" />
          <circle cx="198" cy="32" r="2.1" fill="#f5d0fe" opacity="0.8" />
          <circle cx="332" cy="14" r="1.6" fill="#fef08a" opacity="0.85" />
          <circle cx="428" cy="28" r="2" fill="#67e8f9" opacity="0.8" />
        </g>
      )}
      {frenzy && (
        <g fill="#fde047" opacity="0.48">
          <circle cx="110" cy="14" r="2" />
          <circle cx="270" cy="34" r="2.2" />
          <circle cx="370" cy="12" r="2" />
        </g>
      )}
    </svg>
  );
};

// =========================================================================
// HIỆU ỨNG BỌT NƯỚC & TỎA SÁNG KHI CẮN CÂU / KÉO TRÚNG / LÊN CÁ
// =========================================================================

export const SplashBurstSvg: React.FC<{ color?: string; accent?: string; size?: number }> = ({
  color = '#7dd3fc',
  accent = '#fde047',
  size = 44,
}) => (
  <svg
    viewBox="0 0 64 64"
    width={size}
    height={size}
    style={{ overflow: 'visible', display: 'block', pointerEvents: 'none', userSelect: 'none' }}
    aria-hidden="true"
  >
    <g fill="none" strokeLinecap="round">
      <ellipse cx="32" cy="48" rx="22" ry="6" stroke={color} strokeWidth="2" opacity="0.78">
        <animate attributeName="rx" values="12;28;12" dur="1.2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.88;0.15;0.88" dur="1.2s" repeatCount="indefinite" />
      </ellipse>
      <path d="M 22,42 Q 14,28 10,18" stroke={color} strokeWidth="2.6" />
      <path d="M 42,42 Q 50,28 54,18" stroke={color} strokeWidth="2.6" />
      <path d="M 28,39 Q 24,22 20,10" stroke={accent} strokeWidth="2.2" />
      <path d="M 36,39 Q 40,22 44,10" stroke={accent} strokeWidth="2.2" />
      <path d="M 32,38 L 32,12" stroke="#ffffff" strokeWidth="2.2" opacity="0.9" />
    </g>
    <g fill="#ffffff">
      <circle cx="10" cy="14" r="2.4" fill={color} />
      <circle cx="54" cy="14" r="2.4" fill={color} />
      <circle cx="20" cy="7" r="2.2" fill={accent} />
      <circle cx="44" cy="7" r="2.2" fill={accent} />
      <circle cx="32" cy="8" r="2.4" />
    </g>
  </svg>
);

// =========================================================================
// ✨ HUY HIỆU & HÀO QUANG ĐỘT BIẾN CÁ (MUTATION BADGE & SPARKLE SHIMMER)
// =========================================================================

export interface MutationVisualStyle {
  bg: string;
  border: string;
  text: string;
  glowShadow: string;
  sparklePrimary: string;
  sparkleSecondary: string;
}

export const MUTATION_VISUAL_STYLES: Record<FishMutationId, MutationVisualStyle> = {
  nebula: {
    bg: 'linear-gradient(135deg, rgba(88, 28, 135, 0.92), rgba(14, 116, 144, 0.88), rgba(192, 38, 211, 0.85))',
    border: 'rgba(192, 132, 252, 0.92)',
    text: '#f5f3ff',
    glowShadow: '0 0 14px rgba(192, 132, 252, 0.62), 0 0 6px rgba(34, 211, 238, 0.45)',
    sparklePrimary: '#67e8f9',
    sparkleSecondary: '#f0abfc',
  },
  solar: {
    bg: 'linear-gradient(135deg, rgba(154, 52, 18, 0.92), rgba(219, 39, 119, 0.88), rgba(245, 158, 11, 0.9))',
    border: 'rgba(253, 224, 71, 0.92)',
    text: '#fffbeb',
    glowShadow: '0 0 14px rgba(251, 146, 60, 0.65), 0 0 6px rgba(253, 224, 71, 0.5)',
    sparklePrimary: '#fef08a',
    sparkleSecondary: '#fda4af',
  },
  golden: {
    bg: 'linear-gradient(135deg, rgba(161, 98, 7, 0.94), rgba(234, 179, 8, 0.92), rgba(253, 224, 71, 0.9))',
    border: 'rgba(254, 240, 138, 0.96)',
    text: '#1c1002',
    glowShadow: '0 0 14px rgba(250, 204, 21, 0.68), 0 0 5px rgba(254, 240, 138, 0.55)',
    sparklePrimary: '#fffbeb',
    sparkleSecondary: '#fde047',
  },
  frost: {
    bg: 'linear-gradient(135deg, rgba(7, 89, 133, 0.92), rgba(2, 132, 199, 0.88), rgba(125, 211, 252, 0.86))',
    border: 'rgba(186, 230, 253, 0.92)',
    text: '#f0f9ff',
    glowShadow: '0 0 14px rgba(56, 189, 248, 0.6), 0 0 6px rgba(186, 230, 253, 0.45)',
    sparklePrimary: '#ffffff',
    sparkleSecondary: '#7dd3fc',
  },
  crystal: {
    bg: 'linear-gradient(135deg, rgba(134, 25, 143, 0.9), rgba(217, 70, 239, 0.86), rgba(34, 211, 238, 0.86))',
    border: 'rgba(245, 208, 254, 0.92)',
    text: '#fdf4ff',
    glowShadow: '0 0 14px rgba(232, 121, 249, 0.62), 0 0 6px rgba(103, 232, 249, 0.45)',
    sparklePrimary: '#ffffff',
    sparkleSecondary: '#f5d0fe',
  },
};

export interface MutationBadgeProps {
  mutation?: FishMutationId | null;
  size?: 'xs' | 'sm' | 'md' | 'hero';
  showMult?: boolean;
  showPrefix?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Huy hiệu Đột Biến Cá lấp lánh (Ánh Kim, Pha Lê, Nhật Thực, Tinh Vân, Băng Pha Lê)
 * Dùng đồng nhất tại FishingGame, FishBagView và Album Vinh Danh.
 */
export const MutationBadge: React.FC<MutationBadgeProps> = ({
  mutation,
  size = 'sm',
  showMult = true,
  showPrefix = false,
  className = '',
  style,
}) => {
  if (!mutation) return null;
  const def = FISH_MUTATIONS[mutation];
  const st = MUTATION_VISUAL_STYLES[mutation];
  if (!def || !st) return null;

  const isHero = size === 'hero';
  const isXs = size === 'xs';
  const isMd = size === 'md';
  const fontSize = isHero ? 12 : isMd ? 11 : isXs ? 9.5 : 10.5;
  const pad = isHero ? '4px 12px' : isMd ? '3px 10px' : isXs ? '1.5px 6px' : '2px 8px';
  const label = isHero || showPrefix ? def.name.toUpperCase() : def.shortName;
  const multSuffix = showMult ? (isHero ? ` ×${def.priceMult} GIÁ` : ` ×${def.priceMult}`) : '';

  return (
    <span
      className={`mut-badge mut-${mutation} mut-sz-${size} ${className}`}
      title={def.desc}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: isHero ? 5 : 4,
        padding: pad,
        borderRadius: 999,
        fontSize,
        fontWeight: 900,
        letterSpacing: isHero ? '0.03em' : '0.01em',
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        background: st.bg,
        border: `1px solid ${st.border}`,
        color: st.text,
        boxShadow: st.glowShadow,
        textShadow: mutation === 'golden' ? '0 1px 0 rgba(255,255,255,0.45)' : '0 1px 3px rgba(0,0,0,0.65)',
        ...style,
      }}
    >
      <span aria-hidden="true">{def.emoji}</span>
      <span>
        {label}
        {multSuffix}
      </span>
      <svg
        width={isHero ? 12 : 10}
        height={isHero ? 12 : 10}
        viewBox="0 0 12 12"
        aria-hidden="true"
        style={{ flexShrink: 0, overflow: 'visible' }}
      >
        <polygon
          points="6,0.5 7.4,4.6 11.5,6 7.4,7.4 6,11.5 4.6,7.4 0.5,6 4.6,4.6"
          fill={st.sparklePrimary}
        >
          <animate attributeName="opacity" values="0.35;1;0.35" dur="1.5s" repeatCount="indefinite" />
        </polygon>
      </svg>
    </span>
  );
};

/** Lớp hạt ánh sáng lấp lánh phủ nhẹ quanh hình cá Đột Biến */
export const MutationSparkleOverlay: React.FC<{
  mutation?: FishMutationId | null;
  width?: number | string;
  height?: number | string;
}> = ({ mutation, width = '100%', height = '100%' }) => {
  if (!mutation) return null;
  const st = MUTATION_VISUAL_STYLES[mutation];
  if (!st) return null;

  return (
    <svg
      viewBox="0 0 160 100"
      width={width}
      height={height}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      <g>
        {[
          [26, 22, 4.4, st.sparklePrimary, '1.6s'],
          [134, 24, 5.2, st.sparkleSecondary, '2.0s'],
          [116, 76, 4.0, st.sparklePrimary, '1.8s'],
          [38, 78, 3.6, st.sparkleSecondary, '2.3s'],
          [82, 14, 3.4, st.sparklePrimary, '1.5s'],
        ].map(([sx, sy, r, col, dur], i) => {
          const x = Number(sx);
          const y = Number(sy);
          const rad = Number(r);
          const inner = rad * 0.28;
          return (
            <polygon
              key={i}
              points={`${x},${y - rad} ${x + inner},${y - inner} ${x + rad},${y} ${x + inner},${y + inner} ${x},${y + rad} ${x - inner},${y + inner} ${x - rad},${y} ${x - inner},${y - inner}`}
              fill={String(col)}
            >
              <animate attributeName="opacity" values="0.18;1;0.18" dur={String(dur)} repeatCount="indefinite" />
            </polygon>
          );
        })}
      </g>
    </svg>
  );
};

// =========================================================================
// 🔮 HUY HIỆU PHÙ PHÉP CẦN CÂU, VẬT TỔ THỜI TIẾT & BỆ ĐÁ PHÙ PHÉP (PHASE 4)
// =========================================================================

export interface RodEnchantBadgeProps {
  enchantId?: RodEnchantId | null;
  /** Danh sách dòng phù phép đa dòng mới (ưu tiên hiển thị nếu có) */
  lines?: RodEnchantLine[] | null;
  size?: 'xs' | 'sm' | 'md';
  showRarity?: boolean;
  showSummary?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** Huy hiệu Phù Phép cần câu (hỗ trợ cả hệ thống đa dòng mới lẫn mã đại diện hồ sơ online) */
export const RodEnchantBadge: React.FC<RodEnchantBadgeProps> = ({
  enchantId,
  lines,
  size = 'sm',
  showRarity = false,
  showSummary = false,
  className = '',
  style,
}) => {
  const isXs = size === 'xs';
  const isMd = size === 'md';

  if (lines && lines.length > 0) {
    const topRarity = getHighestEnchantLineRarity(lines) ?? 'R';
    const hasVip = lines.some((l) => ENCHANT_STAT_BY_ID[l.stat]?.isVip);
    const color = ENCHANT_TIER_COLOR[topRarity] ?? '#38bdf8';
    const glow = ENCHANT_TIER_GLOW[topRarity] ?? 'rgba(56, 189, 248, 0.45)';
    const isMythic = topRarity === 'MYTHIC';
    const isHigh = topRarity === 'SSR' || topRarity === 'UR' || isMythic;
    const tooltip = [
      `🔮 Phù phép ${lines.length} dòng${hasVip ? ' · Có chỉ số VIP' : ''}`,
      ...lines.map((l) => `• [${l.rarity}] ${formatEnchantLineLabel(l)}${l.locked ? ' 🔒' : ''}`),
    ].join('\n');

    return (
      <span
        className={`enc-badge enc-multi enc-tier-${topRarity} ${className}`}
        title={tooltip}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: isXs ? 3 : 5,
          padding: isMd ? '4px 11px' : isXs ? '1px 6px' : '2px 8px',
          borderRadius: 999,
          fontSize: isMd ? 12 : isXs ? 9.5 : 10.5,
          fontWeight: 900,
          lineHeight: 1.25,
          whiteSpace: 'nowrap',
          color: isMythic ? '#1c1002' : '#f8fafc',
          background: isMythic
            ? 'linear-gradient(135deg, #fef08a, #f59e0b, #fde047)'
            : `linear-gradient(135deg, ${color}36, rgba(15, 23, 42, 0.88))`,
          border: `1px solid ${color}${isHigh ? 'ee' : '99'}`,
          boxShadow: isHigh ? `0 0 12px ${glow}` : `0 0 6px ${glow}`,
          textShadow: isMythic ? 'none' : '0 1px 2px rgba(0,0,0,0.65)',
          ...style,
        }}
      >
        <span aria-hidden="true">{hasVip ? '👑' : '🔮'}</span>
        <span>{lines.length} dòng</span>
        {showRarity && (
          <span
            style={{
              fontSize: isMd ? 10 : 9,
              padding: '0 5px',
              borderRadius: 999,
              background: isMythic ? 'rgba(28, 16, 2, 0.16)' : `${color}28`,
              color: isMythic ? '#451a03' : color,
            }}
          >
            {topRarity}
          </span>
        )}
        {showSummary && (
          <span style={{ fontWeight: 700, opacity: 0.9, fontSize: isMd ? 11 : 10 }}>
            · {summarizeRodEnchantLines(lines)}
          </span>
        )}
        {isHigh && (
          <svg width={isMd ? 11 : 9} height={isMd ? 11 : 9} viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
            <polygon
              points="6,0.5 7.4,4.6 11.5,6 7.4,7.4 6,11.5 4.6,7.4 0.5,6 4.6,4.6"
              fill={isMythic ? '#ffffff' : color}
            >
              <animate attributeName="opacity" values="0.35;1;0.35" dur="1.5s" repeatCount="indefinite" />
            </polygon>
          </svg>
        )}
      </span>
    );
  }

  if (!enchantId) return null;
  const def = ROD_ENCHANT_BY_ID[enchantId];
  if (!def) return null;

  const isMythic = def.rarity === 'MYTHIC';
  const isHigh = def.rarity === 'SSR' || def.rarity === 'UR' || isMythic;

  return (
    <span
      className={`enc-badge enc-${def.id} ${className}`}
      title={`${def.emoji} Phù phép ${def.name} [${def.rarity}] — ${def.summary}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: isXs ? 3 : 5,
        padding: isMd ? '4px 11px' : isXs ? '1px 6px' : '2px 8px',
        borderRadius: 999,
        fontSize: isMd ? 12 : isXs ? 9.5 : 10.5,
        fontWeight: 900,
        lineHeight: 1.25,
        whiteSpace: 'nowrap',
        color: isMythic ? '#1c1002' : '#f8fafc',
        background: isMythic
          ? 'linear-gradient(135deg, #fef08a, #f59e0b, #fde047)'
          : `linear-gradient(135deg, ${def.color}36, rgba(15, 23, 42, 0.88))`,
        border: `1px solid ${def.color}${isHigh ? 'ee' : '99'}`,
        boxShadow: isHigh ? `0 0 12px ${def.glow}` : `0 0 6px ${def.glow}`,
        textShadow: isMythic ? 'none' : '0 1px 2px rgba(0,0,0,0.65)',
        ...style,
      }}
    >
      <span aria-hidden="true">{def.emoji}</span>
      <span>{def.name}</span>
      {showRarity && (
        <span
          style={{
            fontSize: isMd ? 10 : 9,
            padding: '0 5px',
            borderRadius: 999,
            background: isMythic ? 'rgba(28, 16, 2, 0.16)' : `${def.color}28`,
            color: isMythic ? '#451a03' : def.color,
          }}
        >
          {def.rarity}
        </span>
      )}
      {showSummary && (
        <span style={{ fontWeight: 700, opacity: 0.9, fontSize: isMd ? 11 : 10 }}>
          · {def.summary}
        </span>
      )}
      {isHigh && (
        <svg width={isMd ? 11 : 9} height={isMd ? 11 : 9} viewBox="0 0 12 12" aria-hidden="true" style={{ flexShrink: 0 }}>
          <polygon
            points="6,0.5 7.4,4.6 11.5,6 7.4,7.4 6,11.5 4.6,7.4 0.5,6 4.6,4.6"
            fill={isMythic ? '#ffffff' : def.color}
          >
            <animate attributeName="opacity" values="0.35;1;0.35" dur="1.5s" repeatCount="indefinite" />
          </polygon>
        </svg>
      )}
    </span>
  );
};

export interface WeatherTotemBadgeProps {
  totemId?: WeatherTotemId | null;
  remainingMs?: number;
  size?: 'xs' | 'sm';
  className?: string;
}

/** Huy hiệu Vật Tổ Thời Tiết đang kích hoạt (kèm đếm ngược MM:SS) */
export const WeatherTotemBadge: React.FC<WeatherTotemBadgeProps> = ({
  totemId,
  remainingMs,
  size = 'sm',
  className = '',
}) => {
  if (!totemId) return null;
  const def = WEATHER_TOTEM_BY_ID[totemId];
  if (!def) return null;
  const isXs = size === 'xs';

  return (
    <span
      className={`totem-badge totem-${def.id} ${className}`}
      title={`${def.emoji} ${def.name}: ${def.summary}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: isXs ? '2px 8px' : '3px 10px',
        borderRadius: 999,
        fontSize: isXs ? 10 : 11,
        fontWeight: 900,
        whiteSpace: 'nowrap',
        color: '#f8fafc',
        background: `linear-gradient(135deg, ${def.color}42, rgba(15, 23, 42, 0.88))`,
        border: `1px solid ${def.color}bb`,
        boxShadow: `0 0 12px ${def.glow}`,
      }}
    >
      <span>{def.emoji}</span>
      <span>{def.shortName}</span>
      {typeof remainingMs === 'number' && remainingMs > 0 && (
        <span style={{ color: '#fef08a', fontVariantNumeric: 'tabular-nums' }}>
          · {formatEventCountdown(remainingMs)}
        </span>
      )}
    </span>
  );
};

/** Vòng pháp trận cổ đại cho Bệ Đá Phù Phép Cần Câu */
export const EnchantAltarArt: React.FC<{
  color?: string;
  secondary?: string;
  size?: number;
  spinning?: boolean;
}> = ({ color = '#c084fc', secondary = '#38bdf8', size = 210, spinning = false }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 220 140"
      width={size}
      height={Math.round(size * 0.64)}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      <defs>
        <radialGradient id={`altarGlow_${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity={spinning ? '0.62' : '0.32'} />
          <stop offset="58%" stopColor={secondary} stopOpacity={spinning ? '0.26' : '0.12'} />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="70" rx="102" ry="58" fill={`url(#altarGlow_${uid})`} />
      <g opacity={spinning ? '0.95' : '0.58'}>
        <circle cx="110" cy="70" r="56" fill="none" stroke={color} strokeWidth="1.4" strokeDasharray="6 5">
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 110 70"
            to="360 110 70"
            dur={spinning ? '1.1s' : '16s'}
            repeatCount="indefinite"
          />
        </circle>
        <circle cx="110" cy="70" r="44" fill="none" stroke={secondary} strokeWidth="1.1" strokeDasharray="3 6">
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="360 110 70"
            to="0 110 70"
            dur={spinning ? '0.9s' : '12s'}
            repeatCount="indefinite"
          />
        </circle>
      </g>
      <g fill={color} opacity="0.85">
        <polygon points="34,36 35.6,40.4 40,42 35.6,43.6 34,48 32.4,43.6 28,42 32.4,40.4">
          <animate attributeName="opacity" values="0.25;1;0.25" dur="1.8s" repeatCount="indefinite" />
        </polygon>
        <polygon points="186,92 187.4,95.6 191,97 187.4,98.4 186,102 184.6,98.4 181,97 184.6,95.6" fill={secondary}>
          <animate attributeName="opacity" values="1;0.2;1" dur="2.1s" repeatCount="indefinite" />
        </polygon>
      </g>
    </svg>
  );
};
