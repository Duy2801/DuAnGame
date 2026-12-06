import type { FishingMapId, TimedMapId, WeatherId } from '../types';
import type { SeasonId } from './seasons';

export type { FishingMapId, TimedMapId, WeatherId };
export type FishRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface FishSpeciesDef {
  id: string;
  name: string;
  emoji: string;
  rarity: FishRarity;
  zoneId: number; // 1..22 hoặc 0 nếu có ở mọi vùng
  cm: [number, number]; // [min, max] kích thước (cm)
  basePrice: number; // Giá vàng cơ bản
  gemPrice?: number; // Giá kim cương (nếu là cá cực hiếm / mythic)
  difficulty: number; // 0..1 độ khó câu
  nightOnly?: boolean;
  dayOnly?: boolean;
  rainOnly?: boolean;
  /** Chỉ xuất hiện khi gặp các thời tiết này (Giông Bão tự động thỏa mãn cả Mưa & Gió) */
  requiredWeathers?: WeatherId[];
  /** Tăng mạnh tỉ lệ xuất hiện (×2.0) khi gặp thời tiết ưa thích */
  preferredWeathers?: WeatherId[];
  season?: SeasonId; // Mùa xuất hiện độc quyền
  /** Độc quyền bản đồ khung giờ ('sunset_mirage' | 'starfall_abyss') */
  timeLimited?: TimedMapId;
  isSuperRare?: boolean; // Cá cực hiếm 0.00001%
  titleReward?: string; // Danh hiệu mở khóa khi câu được
  desc: string;
}

export interface FishingZoneDef {
  id: number;
  mapId: FishingMapId;
  name: string;
  sub: string;
  emoji: string;
  color: string;
  desc: string;
  recommendedRodLevel: number;
  bounds: { x0: number; y0: number; x1: number; y1: number };
  superRareFishId: string;
  /** Nếu có: vùng thuộc bản đồ khung giờ đặc biệt */
  timeLimited?: TimedMapId;
}

export const FISHING_ZONES: FishingZoneDef[] = [
  {
    id: 1,
    mapId: 'lake',
    name: 'Bờ Hồ Bình Minh',
    sub: 'Bến Làng Thanh Bình · Nước Nông Êm Ả',
    emoji: '🌅',
    color: '#10b981',
    desc: 'Mặt hồ trong vắt ngay trước bến gỗ Tiệm Câu Ông Năm và Tiệm Thời Trang, nắng sớm lấp lánh hiền hòa.',
    recommendedRodLevel: 1,
    bounds: { x0: 18, y0: 9, x1: 49, y1: 24 },
    superRareFishId: 'fish_carp_god',
  },
  {
    id: 2,
    mapId: 'lake',
    name: 'Đầm Sen Cổ Thụ',
    sub: 'Thánh Địa Sen Hồng · Chòi Trà Cổ Tích',
    emoji: '🌸',
    color: '#ec4899',
    desc: 'Mặt nước ngát hương sen hồng và lá súng bạt ngàn phía Tây, cánh hoa anh đào bay lả tả xuống mặt hồ.',
    recommendedRodLevel: 2,
    bounds: { x0: 3, y0: 12, x1: 23, y1: 31 },
    superRareFishId: 'fish_lotus_spirit',
  },
  {
    id: 3,
    mapId: 'lake',
    name: 'Vực Thẳm Lòng Hồ',
    sub: 'Đảo Ngọc Trung Tâm · Vực Nước Xanh Thẫm',
    emoji: '🌊',
    color: '#3b82f6',
    desc: 'Lòng hồ sâu thăm thẳm bao quanh Đảo Ngọc cổ kính, nơi ẩn náu của những loài cá khổng lồ huyền thoại.',
    recommendedRodLevel: 3,
    bounds: { x0: 24, y0: 25, x1: 46, y1: 46 },
    superRareFishId: 'fish_leviathan',
  },
  {
    id: 4,
    mapId: 'lake',
    name: 'Đầm Sương Đom Đóm',
    sub: 'Nhánh Sông Tây Nam · Huyền Ảo Dạ Minh',
    emoji: '🌙',
    color: '#a855f7',
    desc: 'Đầm nước tím biếc phủ sương mờ dưới hàng liễu rủ, đom đóm dạ quang lập lòe như bầu trời sao.',
    recommendedRodLevel: 4,
    bounds: { x0: 3, y0: 32, x1: 24, y1: 49 },
    superRareFishId: 'fish_lunar_ancient',
  },
  {
    id: 5,
    mapId: 'lake',
    name: 'Vịnh Biển San Hô',
    sub: 'Bãi Cát Vàng Đông Nam · Hải Đăng & San Hô',
    emoji: '🏝️',
    color: '#06b6d4',
    desc: 'Nước xanh ngọc bích nhiệt đới bên bờ cát vàng, rạn san hô ngũ sắc và ngọn hải đăng soi sáng.',
    recommendedRodLevel: 4,
    bounds: { x0: 46, y0: 26, x1: 69, y1: 49 },
    superRareFishId: 'fish_kirin_sea',
  },
  {
    id: 6,
    mapId: 'lake',
    name: 'Thác Băng Cực Phong',
    sub: 'Động Thác Đông Bắc · Sương Tuyết Vĩnh Cửu',
    emoji: '❄️',
    color: '#38bdf8',
    desc: 'Dòng thác băng trong suốt đổ xuống từ vách đá tuyết trắng, những tinh thể băng tỏa ánh sáng lam ngọc.',
    recommendedRodLevel: 5,
    bounds: { x0: 50, y0: 3, x1: 69, y1: 26 },
    superRareFishId: 'fish_frostwyrm',
  },
  // =========================================================================
  // MAP #2: 🏝️ Quần Đảo San Hô Hoàng Hôn ('coral_island') — Vùng 7..10
  // =========================================================================
  {
    id: 7,
    mapId: 'coral_island',
    name: 'Bãi Biển Hải Đường',
    sub: 'Bán Đảo Tiki Bờ Tây · Cầu Gỗ Tiki Hướng Đông',
    emoji: '🏖️',
    color: '#14b8a6',
    desc: 'Đầm phá pha lê xanh ngọc vỗ nhẹ bãi cát trắng trước Bán Đảo Tiki bờ Tây và Đại Cầu Gỗ Tiki vươn thẳng về Đông, nơi đàn cá rạn san hô rực rỡ tung tăng bơi lội.',
    recommendedRodLevel: 3,
    bounds: { x0: 1, y0: 13, x1: 31, y1: 37 },
    superRareFishId: 'fish_golden_manta',
  },
  {
    id: 8,
    mapId: 'coral_island',
    name: 'Xác Tàu Hải Tặc Cổ',
    sub: 'Đảo Cướp Biển Bờ Bắc · Vịnh Xác Tàu Đắm',
    emoji: '⚓',
    color: '#f59e0b',
    desc: 'Hòn đảo cướp biển phía Bắc ôm lấy xác chiến thuyền hải tặc cổ chìm giữa rạn san hô kho báu, đầy ắp những kẻ săn mồi hung hãn và thủy quái giữ vàng.',
    recommendedRodLevel: 4,
    bounds: { x0: 18, y0: 1, x1: 50, y1: 21 },
    superRareFishId: 'fish_kraken_pirate',
  },
  {
    id: 9,
    mapId: 'coral_island',
    name: 'Đền Ngọc Trai Huyền Ảo',
    sub: 'Đảo San Hô Viễn Đông · Thánh Địa Sò Ngọc',
    emoji: '🐚',
    color: '#e879f9',
    desc: 'Hòn đảo san hô Viễn Đông nối qua cầu cọc giữa đầm phá, nơi làn nước dạ quang lấp lánh ánh xà cừ bao quanh thánh địa sò ngọc cổ xưa.',
    recommendedRodLevel: 5,
    bounds: { x0: 45, y0: 13, x1: 71, y1: 36 },
    superRareFishId: 'fish_pearl_empress',
  },
  {
    id: 10,
    mapId: 'coral_island',
    name: 'Hố Sâu Núi Lửa Biển',
    sub: 'Vành Đai Đá Obsidian Phía Nam · Đại Dương Thẳm',
    emoji: '🌋',
    color: '#fb7185',
    desc: 'Vành đai đá Obsidian trăng khuyết phía Nam nhìn xuống hố sâu đại dương sôi sục quanh khe nhiệt thủy đỏ rực, lãnh địa của cự long dung nham.',
    recommendedRodLevel: 6,
    bounds: { x0: 20, y0: 32, x1: 60, y1: 51 },
    superRareFishId: 'fish_magma_leviathan',
  },
  // =========================================================================
  // MAP #3: 🏮 Cổ Trấn Hoa Đăng Ven Sông ('lantern_town') — Vùng 11..14
  // =========================================================================
  {
    id: 11,
    mapId: 'lantern_town',
    name: 'Bến Hoa Đăng Phố Cổ',
    sub: 'Phố Cổ Bờ Nam · Dòng Sông Chữ S Ánh Vàng',
    emoji: '🏮',
    color: '#f59e0b',
    desc: 'Bến nước phố cổ bờ Nam rực rỡ ánh đèn lồng lụa vàng soi bóng xuống đại kênh đào chữ S êm ả, nơi đàn cá vàng hoa đăng, cá Koi gấm và Kim Long Hoàng Triều ẩn hiện.',
    recommendedRodLevel: 4,
    bounds: { x0: 1, y0: 25, x1: 33, y1: 50 },
    superRareFishId: 'fish_imperial_arowana',
  },
  {
    id: 12,
    mapId: 'lantern_town',
    name: 'Rừng Trúc Sương Mù',
    sub: 'Vịnh Trúc Ngọc Tây Bắc · Cầu Đỏ Tây',
    emoji: '🎋',
    color: '#10b981',
    desc: 'Vịnh trúc ngọc bích nằm gọn giữa đồi trúc Tây Bắc phủ sương bảng lảng ngay phía Bắc cây Cầu Gỗ Đỏ Tây, nơi Thanh Long Trúc Lâm cư ngụ.',
    recommendedRodLevel: 5,
    bounds: { x0: 1, y0: 1, x1: 29, y1: 24 },
    superRareFishId: 'fish_bamboo_dragon',
  },
  {
    id: 13,
    mapId: 'lantern_town',
    name: 'Đảo Hoa Sen Cổ Trấn',
    sub: 'Đảo Nguyệt Liên Giữa Sông · Cổ Tự Bờ Bắc',
    emoji: '⛩️',
    color: '#f43f5e',
    desc: 'Hòn đảo hoa sen thanh nhã nằm giữa lòng sông chữ S soi bóng Cổ Tự Chùa Son bờ Bắc rực ánh đèn lụa đỏ chu sa, thánh địa của Phượng Hoàng Ngư Hoa Đăng.',
    recommendedRodLevel: 6,
    bounds: { x0: 29, y0: 4, x1: 49, y1: 35 },
    superRareFishId: 'fish_lantern_phoenix',
  },
  {
    id: 14,
    mapId: 'lantern_town',
    name: 'Sông Ngân Hà Hoa Đăng',
    sub: 'Vịnh Hoa Đăng Phía Đông · Bến Liễu Trăng Bạc',
    emoji: '🌕',
    color: '#818cf8',
    desc: 'Cửa sông phía Đông mở rộng thành vịnh hoa đăng rực rỡ ngập tràn ánh đèn trôi nổi và ánh trăng bạc, nơi Linh Quy Ngọc Tuyền và Nguyệt Quang Kỳ Lân tọa trấn.',
    recommendedRodLevel: 7,
    bounds: { x0: 49, y0: 10, x1: 71, y1: 48 },
    superRareFishId: 'fish_moon_kirin',
  },
  // =========================================================================
  // MAP #4: 🌌 Vịnh Cực Quang Bắc Cực ('aurora_fjord') — Vùng 15..18
  // =========================================================================
  {
    id: 15,
    mapId: 'aurora_fjord',
    name: 'Bến Cảng Cực Quang',
    sub: 'Làng Cảng Bờ Nam · Đôi Cầu Băng Nhìn Lên Hẻm Vịnh',
    emoji: '🌌',
    color: '#34d399',
    desc: 'Làng cảng gỗ thông ấm áp ở đáy Nam hẻm vịnh chữ V với đôi cầu gỗ băng hướng thẳng lên bầu trời Bắc Cực Quang, nơi Kỳ Lân Biển Cực Quang ẩn hiện.',
    recommendedRodLevel: 5,
    bounds: { x0: 16, y0: 30, x1: 56, y1: 50 },
    superRareFishId: 'fish_aurora_narwhal',
  },
  {
    id: 16,
    mapId: 'aurora_fjord',
    name: 'Vịnh Chiến Thuyền Viking',
    sub: 'Vịnh Băng Trung Tây · Chiến Thuyền Đóng Băng',
    emoji: '🛡️',
    color: '#38bdf8',
    desc: 'Vịnh băng giá nép dưới vách núi tuyết Trung Tây ôm lấy xác chiến thuyền Viking đóng băng nghìn năm, lãnh địa của cá sói răng băng và Bạch Tuộc Băng Giá Cổ Đại.',
    recommendedRodLevel: 6,
    bounds: { x0: 1, y0: 19, x1: 31, y1: 35 },
    superRareFishId: 'fish_frost_kraken',
  },
  {
    id: 17,
    mapId: 'aurora_fjord',
    name: 'Đảo Suối Nóng Onsen Tuyết',
    sub: 'Đảo Nhiệt Trung Đông · Đầm Suối Nóng Ngọc Bích',
    emoji: '♨️',
    color: '#fb923c',
    desc: 'Hòn đảo suối nóng nghi ngút khói ấm nối từ vách đá tuyết Trung Đông giữa làn nước ngọc bích ấm áp, nơi hoa tuyết liên nở rộ và Linh Ngư Suối Nóng ẩn cư.',
    recommendedRodLevel: 6,
    bounds: { x0: 41, y0: 19, x1: 71, y1: 35 },
    superRareFishId: 'fish_onsen_phoenix_koi',
  },
  {
    id: 18,
    mapId: 'aurora_fjord',
    name: 'Vực Thẳm Sông Băng Vĩnh Cửu',
    sub: 'Vòm Băng Cực Bắc · Hố Sâu Pha Lê Tinh Tú',
    emoji: '🧊',
    color: '#a78bfa',
    desc: 'Vòm băng pha lê ở cực Bắc hẻm vịnh nhìn thẳng xuống vực sâu tinh tú thăm thẳm, nơi cá đèn lồng tinh vân và Cá Voi Tinh Tú Bắc Cực Quang ngự trị.',
    recommendedRodLevel: 7,
    bounds: { x0: 2, y0: 1, x1: 69, y1: 18 },
    superRareFishId: 'fish_celestial_whale',
  },
  // =========================================================================
  // MAP #5 (KHUNG GIỜ): 🌅 Đảo Ảo Ảnh Hoàng Hôn ('sunset_mirage') — Vùng 19..20
  // =========================================================================
  {
    id: 19,
    mapId: 'sunset_mirage',
    name: 'Biển Gương Hoàng Hôn',
    sub: 'Bến Gương Vàng · Đầm Phản Chiếu San Hô Đào',
    emoji: '🌅',
    color: '#fb923c',
    desc: 'Mặt biển phẳng lặng như tấm gương phản chiếu trọn bầu trời hoàng hôn vàng hồng rực rỡ quanh bãi cát trăng khuyết, nơi đàn cá hổ phách và Cá Đuối Phượng Hoàng Ảo Ảnh lướt sóng.',
    recommendedRodLevel: 5,
    bounds: { x0: 2, y0: 26, x1: 46, y1: 50 },
    superRareFishId: 'fish_mirage_phoenix_ray',
    timeLimited: 'sunset_mirage',
  },
  {
    id: 20,
    mapId: 'sunset_mirage',
    name: 'Cổng Mặt Trời Chìm',
    sub: 'Đảo San Hô Đông Bắc · Đền Nhật Thực Hoàng Kim',
    emoji: '☀️',
    color: '#f59e0b',
    desc: 'Đảo vòng cổ đại nơi cánh cổng mặt trời dát vàng chìm nửa dưới mặt nước lấp lánh tia nắng xuyên đáy, thánh địa của Thái Dương Nhật Thực Thần Long.',
    recommendedRodLevel: 7,
    bounds: { x0: 30, y0: 2, x1: 69, y1: 29 },
    superRareFishId: 'fish_solar_eclipse_dragon',
    timeLimited: 'sunset_mirage',
  },
  // =========================================================================
  // MAP #6 (KHUNG GIỜ): 🌠 Đầm Tinh Vân Sao Băng ('starfall_abyss') — Vùng 21..22
  // =========================================================================
  {
    id: 21,
    mapId: 'starfall_abyss',
    name: 'Bến Thiên Hà Trôi',
    sub: 'Đài Thiên Văn Nam · Đảo Thiên Hà Trung Tâm',
    emoji: '🌠',
    color: '#818cf8',
    desc: 'Quần đảo thiên thạch ánh trăng nối tới Đảo Thiên Hà tròn trĩnh giữa đầm tinh vân lam tím, nơi bụi sao và Cửu Vĩ Tinh Hà Thần Koi nhẹ nhàng tỏa sáng.',
    recommendedRodLevel: 6,
    bounds: { x0: 2, y0: 20, x1: 69, y1: 50 },
    superRareFishId: 'fish_astral_kitsune_koi',
    timeLimited: 'starfall_abyss',
  },
  {
    id: 22,
    mapId: 'starfall_abyss',
    name: 'Hố Đen Pha Lê Sao Băng',
    sub: 'Vực Thiên Thạch Cực Bắc · Vòng Tinh Vân Cổ',
    emoji: '🌌',
    color: '#22d3ee',
    desc: 'Miệng hố sao băng pha lê sâu thẳm ở cực Bắc với những vòng ánh sáng tinh vân xoáy rực rỡ, lãnh địa tối thượng của Tinh Vân Hư Không Cự Long.',
    recommendedRodLevel: 7,
    bounds: { x0: 2, y0: 1, x1: 69, y1: 19 },
    superRareFishId: 'fish_void_star_leviathan',
    timeLimited: 'starfall_abyss',
  },
];

export const ZONE_BY_ID = Object.fromEntries(FISHING_ZONES.map((z) => [z.id, z]));
export const PERMANENT_FISHING_ZONES = FISHING_ZONES.filter((z) => !z.timeLimited);
export const TIMED_FISHING_ZONES = FISHING_ZONES.filter((z) => !!z.timeLimited);

export function zonesForMap(mapId: FishingMapId): FishingZoneDef[] {
  return FISHING_ZONES.filter((z) => z.mapId === mapId);
}

// Danh sách toàn bộ 206 loài cá (182 loài thường/mùa + 24 loài độc quyền 2 bản đồ khung giờ V19–V22, gồm 22 thần ngư 0.00001%)
export const ALL_FISH_SPECIES: FishSpeciesDef[] = [
  // =========================================================================
  // VÙNG 1: Bờ Hồ Bình Minh (11 loài)
  // =========================================================================
  { id: 'fish_crucian', name: 'Cá diếc', emoji: '🐟', rarity: 'common', zoneId: 1, cm: [8, 25], basePrice: 20, difficulty: 0.15, desc: 'Loài cá nước ngọt phổ biến, thịt ngọt thơm, vảy bạc trắng lấp lánh.' },
  { id: 'fish_perch', name: 'Cá rô đồng', emoji: '🐠', rarity: 'common', zoneId: 1, cm: [10, 30], basePrice: 35, difficulty: 0.25, desc: 'Cá rô đồng vảy đen ánh lục, viền vây cam rực rỡ, quẫy đuôi rất khỏe.' },
  { id: 'fish_gudgeon', name: 'Cá bống cát', emoji: '🐟', rarity: 'common', zoneId: 1, cm: [12, 32], basePrice: 45, difficulty: 0.28, desc: 'Sống sát đáy bùn cát ven bến đò, thích ăn giun và phù du nước trong.' },
  { id: 'fish_grass_carp', name: 'Cá trắm cỏ', emoji: '🐟', rarity: 'common', zoneId: 1, cm: [20, 70], basePrice: 60, difficulty: 0.32, desc: 'Thích ăn rong rêu và cỏ nước non ven bờ, thân thuôn dài cơ bắp.' },
  { id: 'fish_silver_carp', name: 'Cá mè trắng', emoji: '🐟', rarity: 'common', zoneId: 1, cm: [22, 65], basePrice: 55, difficulty: 0.3, desc: 'Bơi theo bầy lọc tảo xanh, vảy lóng lánh như dát một lớp bạc.' },
  { id: 'fish_minnow', name: 'Cá lòng tong đuôi đỏ', emoji: '🐟', rarity: 'common', zoneId: 1, cm: [6, 18], basePrice: 30, difficulty: 0.18, desc: 'Chú cá nhỏ nhanh như chớp, đuôi đỏ chót lấp lánh dưới nắng bình minh.' },
  { id: 'fish_rohu', name: 'Cá trôi Ấn Độ', emoji: '🎏', rarity: 'rare', zoneId: 1, cm: [25, 80], basePrice: 110, difficulty: 0.42, desc: 'Vảy ánh hồng phớt bạc, vây đỏ tươi, lực giật mạnh mẽ khiến cần thủ bất ngờ.' },
  { id: 'fish_carp', name: 'Cá chép hoa', emoji: '🎏', rarity: 'rare', zoneId: 1, cm: [25, 85], basePrice: 120, difficulty: 0.45, desc: 'Cá chép thân vàng óng ánh kim, cặp râu cong quý phái, biểu tượng phong thủy may mắn.' },
  { id: 'fish_guppy', name: 'Cá bảy màu đồng ruộng', emoji: '🐠', rarity: 'rare', zoneId: 1, cm: [8, 22], basePrice: 130, difficulty: 0.38, desc: 'Chiếc đuôi xòe hoa ngũ sắc dập dềnh theo sóng nước, đẹp như một dải lụa màu.' },
  { id: 'fish_betta', name: 'Cá thia xiêm ngũ sắc', emoji: '🐠', rarity: 'epic', zoneId: 1, cm: [12, 35], basePrice: 480, difficulty: 0.65, desc: 'Vây dài bồng bềnh kiêu sa, màu xanh tím lấp lánh ánh kim sa tuyệt mỹ.' },
  { id: 'fish_carp_god', name: 'Kim Giáp Long Điệp Ngư', emoji: '🐲', rarity: 'mythic', zoneId: 1, cm: [150, 260], basePrice: 20000, gemPrice: 300, difficulty: 0.95, isSuperRare: true, titleReward: 'title_carp_god', desc: 'Cá Chép Thần biến dạng có vảy hoàng kim cứng như giáp long lân. Linh vật thần thoại ngàn năm có một!' },

  // =========================================================================
  // VÙNG 2: Đầm Sen Cổ Thụ (11 loài)
  // =========================================================================
  { id: 'fish_tilapia', name: 'Cá rô phi sen', emoji: '🐟', rarity: 'common', zoneId: 2, cm: [15, 42], basePrice: 50, difficulty: 0.35, desc: 'Thường kiếm ăn dưới gốc tán lá sen khổng lồ, vây lưng có sọc đỏ thẫm.' },
  { id: 'fish_climbing_perch', name: 'Cá rô cờ đầm sen', emoji: '🐠', rarity: 'common', zoneId: 2, cm: [12, 36], basePrice: 65, difficulty: 0.36, desc: 'Có khả năng trèo lên bẹ sen để bắt sâu bọ, vảy dày sậm màu bùn non.' },
  { id: 'fish_gourami', name: 'Cá sặc rằn sen biếc', emoji: '🐡', rarity: 'common', zoneId: 2, cm: [14, 38], basePrice: 70, difficulty: 0.38, desc: 'Thân dẹt hình bầu dục in vân rằn đen sọc vàng, sống trong nước đầm sen êm dịu.' },
  { id: 'fish_snakehead', name: 'Cá lóc bông sen', emoji: '🐡', rarity: 'rare', zoneId: 2, cm: [30, 95], basePrice: 160, difficulty: 0.52, desc: 'Sát thủ săn mồi ẩn nấp dưới bèo hoa dâu và ngó sen, cú táp mồi như sét đánh.' },
  { id: 'fish_elephant_ear', name: 'Cá tai tượng hoa sen', emoji: '🐠', rarity: 'rare', zoneId: 2, cm: [28, 80], basePrice: 220, difficulty: 0.55, desc: 'Cặp vây ngực dài như đôi tai mềm mại, đầu có gù tròn phúc hậu.' },
  { id: 'fish_lotus_catfish', name: 'Cá trê hồng liên', emoji: '🐡', rarity: 'rare', zoneId: 2, cm: [32, 90], basePrice: 190, difficulty: 0.53, desc: 'Thân cá óng ánh sắc hồng phấn do ngậm linh khí hoa sen hàng trăm năm.' },
  { id: 'fish_gourami_silk', name: 'Cá sặc gấm ngũ sắc', emoji: '🐠', rarity: 'rare', zoneId: 2, cm: [15, 40], basePrice: 180, difficulty: 0.48, desc: 'Lớp vảy tựa như được dệt từ gấm hoàng gia, chớp sáng ngọc bích khi bơi.' },
  { id: 'fish_koi', name: 'Cá Koi hoàng kim', emoji: '🏮', rarity: 'epic', zoneId: 2, cm: [35, 110], basePrice: 650, difficulty: 0.72, desc: 'Cá Koi quý phái được nuôi dưỡng bằng linh khí sen cổ thụ, toàn thân dát vàng nguyên khối.' },
  { id: 'fish_koi_kohaku', name: 'Cá Koi Kohaku nhị sắc', emoji: '🎏', rarity: 'epic', zoneId: 2, cm: [40, 115], basePrice: 720, difficulty: 0.74, desc: 'Màu nền trắng muốt như ngọc điểm xuyết các mảng đỏ son thắm nồng thuần khiết.' },
  { id: 'fish_dragon_butterfly', name: 'Cá chép bướm tiên', emoji: '🌸', rarity: 'legendary', zoneId: 2, cm: [50, 130], basePrice: 1500, difficulty: 0.85, desc: 'Vây dài tha thướt tựa dải lụa tiên nữ bay lượn giữa đài hoa sen ngát hương.' },
  { id: 'fish_lotus_spirit', name: 'Hồng Liên Thần Ngư', emoji: '🌸', rarity: 'mythic', zoneId: 2, cm: [160, 280], basePrice: 25000, gemPrice: 350, difficulty: 0.96, isSuperRare: true, titleReward: 'title_lotus_spirit', desc: 'Thần ngư sinh ra từ búp sen hồng triệu năm, toàn thân phát ra ánh sáng tường hòa. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // VÙNG 3: Vực Thẳm Lòng Hồ (11 loài)
  // =========================================================================
  { id: 'fish_catfish', name: 'Cá trê sâu', emoji: '🐡', rarity: 'common', zoneId: 3, cm: [30, 110], basePrice: 140, difficulty: 0.5, desc: 'Loài cá da trơn ẩn mình dưới đáy vực sâu tối tăm, râu dài nhạy bén trong bóng đêm.' },
  { id: 'fish_black_carp', name: 'Cá trắm đen vực sâu', emoji: '🐟', rarity: 'common', zoneId: 3, cm: [35, 120], basePrice: 160, difficulty: 0.54, desc: 'Thân đen kịt như than củi, vảy to dày rắn chắc, chuyên ăn ốc đá đáy vực.' },
  { id: 'fish_piranha', name: 'Cá răng đao bóng đêm', emoji: '🐟', rarity: 'rare', zoneId: 3, cm: [20, 60], basePrice: 250, difficulty: 0.62, desc: 'Hàm răng sắc bén như dao mổ, ánh mắt đỏ quạch hung dữ lẩn khuất trong dòng nước đen.' },
  { id: 'fish_sturgeon', name: 'Cá tầm gai cổ đại', emoji: '🦈', rarity: 'rare', zoneId: 3, cm: [50, 160], basePrice: 280, difficulty: 0.65, desc: 'Hàng gai xương nhọn hoắt chạy dọc sống lưng từ thời tiền sử chưa hề tiến hóa.' },
  { id: 'fish_mekong_catfish', name: 'Cá tra dầu khổng lồ', emoji: '🐋', rarity: 'epic', zoneId: 3, cm: [80, 240], basePrice: 820, difficulty: 0.76, desc: 'Thủy quái sông nước nặng hàng tạ, sức kéo kinh hoàng làm cong vút mọi ngọn cần.' },
  { id: 'fish_arapaima', name: 'Cá hải tượng khổng lồ', emoji: '🐊', rarity: 'epic', zoneId: 3, cm: [120, 320], basePrice: 950, difficulty: 0.8, desc: 'Hóa thạch sống của Amazon, chiếc đuôi đỏ viền vảy bọc thép có thể quật ngã thuyền nan.' },
  { id: 'fish_angler', name: 'Cá lồng đèn vực sâu', emoji: '💡', rarity: 'epic', zoneId: 3, cm: [40, 130], basePrice: 800, difficulty: 0.78, desc: 'Có cần câu phát sáng dẫn dụ con mồi trong bóng tối vô tận của rãnh vực thẳm.' },
  { id: 'fish_coelacanth', name: 'Cá vây tay cổ sinh', emoji: '🦕', rarity: 'legendary', zoneId: 3, cm: [70, 190], basePrice: 1800, difficulty: 0.88, desc: 'Loài cá từ kỷ Jura ngỡ đã tuyệt chủng 66 triệu năm trước, các vây thịt tựa như tứ chi.' },
  { id: 'fish_moray_electric', name: 'Cá chình điện hắc ám', emoji: '⚡', rarity: 'legendary', zoneId: 3, cm: [90, 250], basePrice: 2100, difficulty: 0.9, desc: 'Phóng ra luồng điện thế 800 Volt làm sôi cả vùng nước quanh miệng hang đá ngầm.' },
  { id: 'fish_abyss_gulper', name: 'Cá bồ nông đáy vực', emoji: '🐙', rarity: 'legendary', zoneId: 3, cm: [80, 220], basePrice: 2300, difficulty: 0.92, desc: 'Chiếc miệng khổng lồ có thể nuốt chửng con mồi to gấp đôi cơ thể nó.' },
  { id: 'fish_leviathan', name: 'Thủy Quái Leviathan', emoji: '🦑', rarity: 'mythic', zoneId: 3, cm: [320, 600], basePrice: 40000, gemPrice: 600, difficulty: 0.98, isSuperRare: true, titleReward: 'title_leviathan_conqueror', desc: 'Cổ long thủy quái ngủ say dưới vực rãnh đáy hồ, sức mạnh khuấy đảo sóng thần. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // VÙNG 4: Đầm Sương Đom Đóm (11 loài)
  // =========================================================================
  { id: 'fish_firefly_fish', name: 'Cá đom đóm dạ minh', emoji: '✨', rarity: 'common', zoneId: 4, cm: [10, 30], basePrice: 90, difficulty: 0.35, desc: 'Bụng phát sáng lấp lánh như ngọn đèn lồng tí hon trôi dạt trong màn sương.' },
  { id: 'fish_night_gourami', name: 'Cá sặc tím sương đêm', emoji: '🔮', rarity: 'common', zoneId: 4, cm: [15, 40], basePrice: 110, difficulty: 0.38, desc: 'Thân tím biếc ngụy trang hoàn hảo giữa đám cỏ ma quái và làn khói sương.' },
  { id: 'fish_neon_tetra', name: 'Cá dạ quang sông Nam', emoji: '🐟', rarity: 'common', zoneId: 4, cm: [8, 25], basePrice: 95, difficulty: 0.32, desc: 'Sọc neon xanh lam chạy dọc sống lưng phát quang rực rỡ khi bơi theo đàn.' },
  { id: 'fish_eel', name: 'Lươn điện dạ quang', emoji: '⚡', rarity: 'rare', zoneId: 4, cm: [40, 120], basePrice: 220, difficulty: 0.6, nightOnly: true, desc: 'Phát ra tia điện tím lập lòe trong sương đêm, lướt như tia chớp dưới lòng sông.' },
  { id: 'fish_ghost_catfish', name: 'Cá trê ma râu tím', emoji: '👻', rarity: 'rare', zoneId: 4, cm: [30, 95], basePrice: 240, difficulty: 0.58, nightOnly: true, desc: 'Cặp râu tím dài quét qua lớp bùn đáy sông, cơ thể bán trong suốt thoắt ẩn thoắt hiện.' },
  { id: 'fish_mist_sword', name: 'Cá kiếm sương mù', emoji: '🗡️', rarity: 'rare', zoneId: 4, cm: [45, 130], basePrice: 290, difficulty: 0.64, desc: 'Chiếc mõm nhọn hoắt xé toạc màn sương mù mịt mỗi khi phóng mình săn mồi.' },
  { id: 'fish_angel_dusk', name: 'Cá thần tiên dạ khúc', emoji: '🌙', rarity: 'epic', zoneId: 4, cm: [25, 75], basePrice: 680, difficulty: 0.72, desc: 'Đôi vây ngực tựa như đôi cánh thiên thần sà xuống uống ánh trăng non.' },
  { id: 'fish_moonfish', name: 'Cá mặt trăng rừng sâu', emoji: '🌙', rarity: 'epic', zoneId: 4, cm: [50, 150], basePrice: 750, difficulty: 0.75, desc: 'Thân dẹt hình bán nguyệt, lấp lánh ánh bạc phản chiếu mặt trăng đêm rằm.' },
  { id: 'fish_tiger_glow', name: 'Cá hổ dạ minh', emoji: '🐯', rarity: 'epic', zoneId: 4, cm: [35, 105], basePrice: 720, difficulty: 0.73, nightOnly: true, desc: 'Sọc vằn hổ phát quang ánh hổ phách, bản tính hung bạo làm bá chủ nhánh sông đêm.' },
  { id: 'fish_purple_arowana', name: 'Cá rồng tím dạ quang', emoji: '🐲', rarity: 'legendary', zoneId: 4, cm: [60, 160], basePrice: 1900, difficulty: 0.86, desc: 'Vảy tím huyền bí lấp lánh như chứa đựng cả dải ngân hà đầy sao sa.' },
  { id: 'fish_lunar_ancient', name: 'Nguyệt Tinh Cổ Ngư', emoji: '🔮', rarity: 'mythic', zoneId: 4, cm: [220, 420], basePrice: 30000, gemPrice: 450, difficulty: 0.97, isSuperRare: true, titleReward: 'title_lunar_fish', desc: 'Ngưng tụ ánh sáng tinh hoa nhật nguyệt, mang lại điềm lành vô tận cho ngư dân. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // VÙNG 5: Vịnh Biển San Hô (11 loài)
  // =========================================================================
  { id: 'fish_clownfish', name: 'Cá hề san hô viền cam', emoji: '🐠', rarity: 'common', zoneId: 5, cm: [8, 24], basePrice: 120, difficulty: 0.35, desc: 'Sọc trắng cam tươi tắn, thích trú ẩn trong bụi hải quỳ độc ven rạn san hô.' },
  { id: 'fish_blue_tang', name: 'Cá bắp nẻ xanh biếc', emoji: '🐟', rarity: 'common', zoneId: 5, cm: [12, 35], basePrice: 140, difficulty: 0.38, desc: 'Sắc xanh coban sâu thẳm cùng chiếc đuôi vàng chanh nổi bật giữa làn nước trong.' },
  { id: 'fish_butterfly_reef', name: 'Cá bướm gai ngũ sắc', emoji: '🐠', rarity: 'common', zoneId: 5, cm: [14, 38], basePrice: 150, difficulty: 0.4, desc: 'Chiếc mỏ dài thon chuyên rỉa san hô mềm và giáp xác nhỏ dưới kẽ đá.' },
  { id: 'fish_barracuda', name: 'Cá nhồng biển răng nhọn', emoji: '🦈', rarity: 'rare', zoneId: 5, cm: [50, 150], basePrice: 310, difficulty: 0.68, desc: 'Tên bắn của đại dương, hàm răng sắc lẹm với tốc độ lao tới 45km/h.' },
  { id: 'fish_lionfish', name: 'Cá sư tử vây hoa độc', emoji: '🐡', rarity: 'rare', zoneId: 5, cm: [25, 65], basePrice: 330, difficulty: 0.65, desc: 'Vây xòe rộng như cánh quạt lông vũ kiêu hãnh, các gai lưng chứa nọc độc tê tái.' },
  { id: 'fish_yellowfin_tuna', name: 'Cá ngừ vây vàng', emoji: '🐟', rarity: 'rare', zoneId: 5, cm: [60, 180], basePrice: 380, difficulty: 0.72, desc: 'Chiếc vây lưng hình lưỡi liềm vàng rực, thớ thịt đỏ hồng béo ngậy danh tiếng.' },
  { id: 'fish_shark', name: 'Cá mập con san hô', emoji: '🦈', rarity: 'rare', zoneId: 5, cm: [60, 200], basePrice: 350, difficulty: 0.7, desc: 'Nhanh nhẹn và khôn ngoan bơi lượn quanh rạn san hô, vây lưng nhô trên mặt biển.' },
  { id: 'fish_stingray', name: 'Cá đuối hoa sao biển', emoji: '🛸', rarity: 'epic', zoneId: 5, cm: [50, 160], basePrice: 880, difficulty: 0.78, desc: 'Lượn như chim bay dưới đáy biển nhiệt đới, vệt đốm sao xanh biếc rực rỡ.' },
  { id: 'fish_sailfish', name: 'Cá buồm đại dương', emoji: '⛵', rarity: 'epic', zoneId: 5, cm: [90, 250], basePrice: 950, difficulty: 0.82, desc: 'Vây lưng xòe rộng như cánh buồm lướt sóng xé gió, tốc độ bơi nhanh nhất hành tinh.' },
  { id: 'fish_giant_manta', name: 'Cá đuối quỷ biển khơi', emoji: '🌊', rarity: 'legendary', zoneId: 5, cm: [150, 380], basePrice: 2400, difficulty: 0.9, desc: 'Sải cánh khổng lồ che rợp cả rạn san hô, nhảy vọt lên khỏi mặt nước ngoạn mục.' },
  { id: 'fish_kirin_sea', name: 'Hải Hoàng Kỳ Lân Ngư', emoji: '👑', rarity: 'mythic', zoneId: 5, cm: [280, 520], basePrice: 35000, gemPrice: 500, difficulty: 0.98, isSuperRare: true, titleReward: 'title_kirin_sea', desc: 'Kỳ lân linh thú cai quản hải vực san hô, vảy phát ánh sáng bảy sắc cầu vồng. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // VÙNG 6: Thác Băng Cực Phong (11 loài)
  // =========================================================================
  { id: 'fish_ice_smelt', name: 'Cá ốt-me băng tuyết', emoji: '🐟', rarity: 'common', zoneId: 6, cm: [10, 28], basePrice: 130, difficulty: 0.42, desc: 'Thân trong suốt có mùi thơm dưa leo đặc trưng, sống sót trong nước đóng băng.' },
  { id: 'fish_polar_cod', name: 'Cá tuyết sương mù', emoji: '🐟', rarity: 'common', zoneId: 6, cm: [20, 60], basePrice: 150, difficulty: 0.45, desc: 'Chất chống đông trong máu giúp nó bơi lội tung tăng dưới tảng băng trôi.' },
  { id: 'fish_whitefish', name: 'Cá măng băng giá', emoji: '🐟', rarity: 'common', zoneId: 6, cm: [25, 75], basePrice: 170, difficulty: 0.48, desc: 'Lớp mỡ dày giữ ấm cơ thể, vảy ánh lên màu xám tro của bầu trời tuyết rơi.' },
  { id: 'fish_salmon', name: 'Cá hồi tuyết', emoji: '🍣', rarity: 'rare', zoneId: 6, cm: [45, 130], basePrice: 240, difficulty: 0.62, desc: 'Vượt dòng thác băng dựng đứng để đẻ trứng, thớ thịt đỏ cam săn chắc tuyệt hảo.' },
  { id: 'fish_frost_trout', name: 'Cá hồi chấm sông băng', emoji: '🐟', rarity: 'rare', zoneId: 6, cm: [35, 110], basePrice: 260, difficulty: 0.65, desc: 'Những đốm xanh ngọc viền trắng như hạt tuyết đọng trên nền da ánh bạc.' },
  { id: 'fish_arctic_char', name: 'Cá than cực bắc', emoji: '🐠', rarity: 'rare', zoneId: 6, cm: [40, 120], basePrice: 290, difficulty: 0.68, desc: 'Chiếc bụng đỏ rực đối lập với lưng xanh thẫm, bơi sâu dưới chân vách băng.' },
  { id: 'fish_hammer_frost', name: 'Cá đầu búa tuyết sơn', emoji: '🦈', rarity: 'epic', zoneId: 6, cm: [70, 210], basePrice: 920, difficulty: 0.82, desc: 'Chiếc đầu búa bọc lớp băng dày có thể húc vỡ những tảng băng cản đường.' },
  { id: 'fish_crystal_cod', name: 'Cá tuyết pha lê', emoji: '🧊', rarity: 'epic', zoneId: 6, cm: [55, 160], basePrice: 850, difficulty: 0.8, desc: 'Toàn thân trong suốt như khối băng pha lê tinh khiết, nhìn thấu cả xương sống.' },
  { id: 'fish_glacier_sturgeon', name: 'Cá tầm sông băng vĩnh cửu', emoji: '🦈', rarity: 'epic', zoneId: 6, cm: [80, 230], basePrice: 980, difficulty: 0.85, desc: 'Trứng cá tầm đen của loài này được xem là báu vật ẩm thực đắt đỏ nhất.' },
  { id: 'fish_ice_whale_mini', name: 'Cá voi trắng băng phong', emoji: '🐳', rarity: 'legendary', zoneId: 6, cm: [160, 360], basePrice: 2600, difficulty: 0.92, desc: 'Hóa thân nhỏ bé của cá voi trắng Bắc Cực, tiếng kêu như tiếng chuông ngân qua làn băng tuyết.' },
  { id: 'fish_frostwyrm', name: 'Băng Long Thần Ngư', emoji: '🐲', rarity: 'mythic', zoneId: 6, cm: [350, 700], basePrice: 50000, gemPrice: 800, difficulty: 0.99, isSuperRare: true, titleReward: 'title_ice_dragon_fish', desc: 'Hóa thân của Rồng Băng Thượng Cổ cuộn mình dưới chân thác ngầm. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🌸 CÁ MÙA XUÂN (Spring Exclusive - 14 loài độc quyền)
  // =========================================================================
  { id: 'fish_season_spring', name: 'Cá Anh Đào Xuân Mộng', emoji: '🌸', rarity: 'epic', zoneId: 0, season: 'spring', cm: [30, 95], basePrice: 900, difficulty: 0.68, desc: 'Chỉ xuất hiện vào Mùa Xuân khi cánh hoa anh đào rụng xuống mặt nước tạo thành sóng hồng.' },
  { id: 'fish_sp_sakura_carp', name: 'Cá chép hoa đào', emoji: '🎏', rarity: 'common', zoneId: 0, season: 'spring', cm: [20, 65], basePrice: 110, difficulty: 0.35, desc: 'Vảy cá có đốm hồng phấn như từng cánh đào phai rơi đọng trên lưng cá.' },
  { id: 'fish_sp_peach_goby', name: 'Cá bống cánh đào', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'spring', cm: [8, 25], basePrice: 95, difficulty: 0.3, desc: 'Sống trong khe suối mùa xuân, thân nhỏ nhắn màu hồng cam ngọt ngào.' },
  { id: 'fish_sp_spring_rohu', name: 'Cá mè hoa mùa xuân', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'spring', cm: [22, 68], basePrice: 120, difficulty: 0.38, desc: 'Mùa xuân là mùa cá mè kết bầy đẻ trứng, vảy béo múp míp óng ánh.' },
  { id: 'fish_sp_green_perch', name: 'Cá rô xuân bích', emoji: '🐠', rarity: 'common', zoneId: 0, season: 'spring', cm: [12, 35], basePrice: 130, difficulty: 0.4, desc: 'Toàn thân xanh ngọc bích như màu chồi non mới nhú sau cơn mưa rào.' },
  { id: 'fish_sp_drizzle_trout', name: 'Cá hồi mưa xuân', emoji: '🌧️', rarity: 'rare', zoneId: 0, season: 'spring', cm: [35, 105], basePrice: 310, difficulty: 0.6, rainOnly: true, desc: 'Chỉ ngoi lên mặt nước khi trời lất phất mưa phùn mùa xuân để đớp sâu bọ.' },
  { id: 'fish_sp_lotus_bud', name: 'Cá thạch liên búp non', emoji: '🪷', rarity: 'rare', zoneId: 0, season: 'spring', cm: [25, 75], basePrice: 290, difficulty: 0.58, desc: 'Ẩn mình quanh những búp sen non mới nhú khỏi mặt bùn đầm lầy mùa xuân.' },
  { id: 'fish_sp_jade_snapper', name: 'Cá tráp ngọc bích xuân', emoji: '🐠', rarity: 'rare', zoneId: 0, season: 'spring', cm: [30, 90], basePrice: 330, difficulty: 0.62, desc: 'Thân cá trong suốt ánh ngọc xanh lục phỉ thúy, biểu tượng của sự trường thọ.' },
  { id: 'fish_sp_floral_butterfly', name: 'Cá bướm hoa xuân', emoji: '🦋', rarity: 'rare', zoneId: 0, season: 'spring', cm: [18, 55], basePrice: 350, difficulty: 0.64, desc: 'Cặp vây xòe rộng như cánh bướm chập chờn trên thảm cỏ ven mép nước.' },
  { id: 'fish_sp_emerald_ray', name: 'Cá đuối nước ngọt mùa xuân', emoji: '🍃', rarity: 'epic', zoneId: 0, season: 'spring', cm: [45, 135], basePrice: 920, difficulty: 0.74, desc: 'Thân dẹt hình lá cây xanh mướt, trôi êm ả dưới tán liễu rủ mùa xuân.' },
  { id: 'fish_sp_golden_fortune', name: 'Cá kim ngân xuân lộc', emoji: '💰', rarity: 'epic', zoneId: 0, season: 'spring', cm: [40, 120], basePrice: 980, difficulty: 0.76, desc: 'Mang lại tài lộc và may mắn đầu năm cho bất cứ cần thủ nào kiên nhẫn câu được.' },
  { id: 'fish_sp_spring_dragon_carp', name: 'Cá chép rồng nghinh xuân', emoji: '🐲', rarity: 'legendary', zoneId: 0, season: 'spring', cm: [70, 180], basePrice: 2200, difficulty: 0.88, desc: 'Cá chép vượt vũ môn đón chào tân xuân, cặp râu rồng vàng óng tỏa linh khí.' },
  { id: 'fish_sp_sacred_turtle_fish', name: 'Xuân Thủy Linh Quy Ngư', emoji: '🐢', rarity: 'legendary', zoneId: 0, season: 'spring', cm: [85, 220], basePrice: 2500, difficulty: 0.9, desc: 'Lưng mang mai rùa hoa văn xuân phân nghìn tuổi, tượng trưng cho phúc thọ vô biên.' },
  { id: 'fish_sp_phoenix_feather', name: 'Phụng Vũ Nghinh Xuân Thần Ngư', emoji: '🦚', rarity: 'mythic', zoneId: 0, season: 'spring', cm: [180, 360], basePrice: 32000, gemPrice: 480, difficulty: 0.97, isSuperRare: true, desc: 'Thần ngư có vây đuôi xòe rộng như lông chim phượng hoàng, chỉ thức giấc khi xuân về.' },

  // =========================================================================
  // ☀️ CÁ MÙA HẠ (Summer Exclusive - 14 loài độc quyền)
  // =========================================================================
  { id: 'fish_season_summer', name: 'Cá Thái Dương Hỏa Diệm', emoji: '🔥', rarity: 'epic', zoneId: 0, season: 'summer', cm: [45, 140], basePrice: 1100, difficulty: 0.72, desc: 'Hấp thụ dương khí mùa Hạ oi ả, thân đỏ rực như ánh hoàng hôn trên biển nhiệt đới.' },
  { id: 'fish_su_flying_fish', name: 'Cá chuồn nhiệt đới hạ', emoji: '✈️', rarity: 'common', zoneId: 0, season: 'summer', cm: [15, 45], basePrice: 125, difficulty: 0.38, desc: 'Lướt trên ngọn sóng mùa hè đón những cơn gió nam nồng nhiệt.' },
  { id: 'fish_su_sun_goby', name: 'Cá bống cát mùa nắng', emoji: '☀️', rarity: 'common', zoneId: 0, season: 'summer', cm: [10, 30], basePrice: 100, difficulty: 0.32, desc: 'Vùi mình trong bãi cát bỏng rát, thân màu vàng đất ngụy trang tinh vi.' },
  { id: 'fish_su_silver_mullet', name: 'Cá đối vảy bạc mùa hạ', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'summer', cm: [18, 50], basePrice: 115, difficulty: 0.36, desc: 'Từng đàn cá đối tung mình nhảy múa trên mặt nước rực rỡ nắng trưa hè.' },
  { id: 'fish_su_fire_clown', name: 'Cá hề lửa rực rỡ', emoji: '🐠', rarity: 'common', zoneId: 0, season: 'summer', cm: [10, 32], basePrice: 135, difficulty: 0.4, desc: 'Màu cam cháy pha sọc đen tuyền, vô cùng năng động trong làn nước ấm mùa hạ.' },
  { id: 'fish_su_summer_snapper', name: 'Cá tráp đỏ mùa hạ', emoji: '🐟', rarity: 'rare', zoneId: 0, season: 'summer', cm: [30, 92], basePrice: 320, difficulty: 0.64, desc: 'Thịt săn chắc và ngọt bùi nhất trong những tháng hè ngập tràn phù du.' },
  { id: 'fish_su_storm_snakehead', name: 'Cá lóc săn mồi giông hạ', emoji: '⚡', rarity: 'rare', zoneId: 0, season: 'summer', cm: [38, 110], basePrice: 360, difficulty: 0.68, rainOnly: true, desc: 'Thức tỉnh theo tiếng sấm đầu mùa hạ, quẫy đuôi điên cuồng săn mồi trong mưa dông.' },
  { id: 'fish_su_flame_swordtail', name: 'Cá đuôi kiếm viền lửa', emoji: '🗡️', rarity: 'rare', zoneId: 0, season: 'summer', cm: [20, 60], basePrice: 340, difficulty: 0.62, desc: 'Chiếc đuôi kiếm dài có vệt đỏ cam như ngọn lửa đang bùng cháy dưới nước.' },
  { id: 'fish_su_fire_piranha', name: 'Cá răng đao dung nham', emoji: '🌋', rarity: 'rare', zoneId: 0, season: 'summer', cm: [22, 65], basePrice: 370, difficulty: 0.66, desc: 'Bụng đỏ rực như dung nham núi lửa, háu ăn tột độ khi nhiệt độ nước tăng cao.' },
  { id: 'fish_su_solar_emperor', name: 'Cá hoàng đế thái dương', emoji: '👑', rarity: 'epic', zoneId: 0, season: 'summer', cm: [50, 150], basePrice: 1150, difficulty: 0.78, desc: 'Được mệnh danh là vua của các loài cá nhiệt đới, vảy lấp lánh như dát vàng sa.' },
  { id: 'fish_su_ocean_blaze', name: 'Cá cờ lửa đại dương', emoji: '⛵', rarity: 'epic', zoneId: 0, season: 'summer', cm: [80, 240], basePrice: 1250, difficulty: 0.82, desc: 'Vây buồm đỏ chót vươn cao rẽ sóng biển hè, sức quẫy kéo cần thủ ngã dúi dụi.' },
  { id: 'fish_su_night_orca', name: 'Cá hổ kình hạ dạ', emoji: '🐬', rarity: 'legendary', zoneId: 0, season: 'summer', cm: [120, 300], basePrice: 2400, difficulty: 0.9, nightOnly: true, desc: 'Bóng đen khổng lồ lướt đi trong đêm hè ấm áp, săn đuổi đàn cá nhỏ dưới trăng.' },
  { id: 'fish_su_flame_arowana', name: 'Cá Kim Long Hỏa Diễm', emoji: '🐲', rarity: 'legendary', zoneId: 0, season: 'summer', cm: [80, 200], basePrice: 2600, difficulty: 0.92, desc: 'Vảy rồng đỏ rực màu hồng ngọc, tỏa ra hơi ấm kỳ diệu xua tan mọi tà khí.' },
  { id: 'fish_su_blazing_overlord', name: 'Viêm Dương Bá Vương Thần Ngư', emoji: '☀️', rarity: 'mythic', zoneId: 0, season: 'summer', cm: [240, 480], basePrice: 36000, gemPrice: 520, difficulty: 0.98, isSuperRare: true, desc: 'Thần thú cai quản dương khí mùa hạ, bơi đến đâu nước hồ ấm lên và tỏa hào quang rực rỡ.' },

  // =========================================================================
  // 🍁 CÁ MÙA THU (Autumn Exclusive - 14 loài độc quyền)
  // =========================================================================
  { id: 'fish_season_autumn', name: 'Cá Phong Diệp Hoàng Kim', emoji: '🍁', rarity: 'epic', zoneId: 0, season: 'autumn', cm: [35, 105], basePrice: 1000, difficulty: 0.7, desc: 'Vảy cá có hình vân lá phong vàng óng, mang lại giá trị cao khi bán cho thương gia mùa thu.' },
  { id: 'fish_au_autumn_carp', name: 'Cá chép vàng mùa thu', emoji: '🎏', rarity: 'common', zoneId: 0, season: 'autumn', cm: [22, 70], basePrice: 120, difficulty: 0.38, desc: 'Tích tụ mỡ béo ngậy trước mùa đông, thịt ngọt thơm nhất trong tiết trời se lạnh.' },
  { id: 'fish_au_river_trout', name: 'Cá măng sông mùa thu', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'autumn', cm: [20, 60], basePrice: 110, difficulty: 0.36, desc: 'Bơi ngược dòng tìm kiếm hạt dẻ và quả chín rơi xuống lòng sông mùa thu.' },
  { id: 'fish_au_fat_perch', name: 'Cá rô đồng béo mầm', emoji: '🐠', rarity: 'common', zoneId: 0, season: 'autumn', cm: [14, 40], basePrice: 130, difficulty: 0.4, desc: 'Bụng căng tròn trứng béo ngậy, món kho tộ trứ danh của thôn trang vào mùa gặt.' },
  { id: 'fish_au_amber_loach', name: 'Cá chạch bùn thu nguyệt', emoji: '🪱', rarity: 'common', zoneId: 0, season: 'autumn', cm: [12, 38], basePrice: 105, difficulty: 0.34, desc: 'Thân trơn nhẵn màu hổ phách nâu bóng, thường rúc vào bùn lá mục mùa thu.' },
  { id: 'fish_au_sweetfish', name: 'Cá hương mùa thu', emoji: '🌿', rarity: 'rare', zoneId: 0, season: 'autumn', cm: [18, 55], basePrice: 320, difficulty: 0.62, desc: 'Toát ra mùi hương ngọt ngào như dưa hấu chín, chỉ sống trong làn nước suối mùa thu trong vắt.' },
  { id: 'fish_au_red_salmon', name: 'Cá hồi đỏ di cư mùa thu', emoji: '🍣', rarity: 'rare', zoneId: 0, season: 'autumn', cm: [40, 120], basePrice: 380, difficulty: 0.68, desc: 'Biến đổi màu đỏ rực khi vượt ngàn dặm về nguồn đẻ trứng trong mùa lá rụng.' },
  { id: 'fish_au_osmanthus_fish', name: 'Cá quế hoa đầm thu', emoji: '🌼', rarity: 'rare', zoneId: 0, season: 'autumn', cm: [25, 80], basePrice: 340, difficulty: 0.64, desc: 'Thịt thơm thoang thoảng hương hoa quế mùa thu, vảy óng ánh hoa văn hoa cúc.' },
  { id: 'fish_au_giant_goby', name: 'Cá bống tượng vảy nâu', emoji: '🐡', rarity: 'rare', zoneId: 0, season: 'autumn', cm: [28, 85], basePrice: 360, difficulty: 0.66, desc: 'Con cá bống khổng lồ vảy nâu đốm đen, nằm phục kích dưới đáy ao lá vàng.' },
  { id: 'fish_au_moon_glass', name: 'Cá vàng lưu ly trăng thu', emoji: '🌕', rarity: 'epic', zoneId: 0, season: 'autumn', cm: [30, 90], basePrice: 1050, difficulty: 0.76, nightOnly: true, desc: 'Toàn thân trong suốt như thủy tinh hổ phách, chỉ xuất hiện dưới ánh trăng rằm tháng Tám.' },
  { id: 'fish_au_golden_mahseer', name: 'Cá chép hoàng đế Mê Kông', emoji: '👑', rarity: 'epic', zoneId: 0, season: 'autumn', cm: [60, 170], basePrice: 1180, difficulty: 0.8, desc: 'Vảy to bằng bàn tay dát vàng rực, chúa tể của những ghềnh đá mùa nước rút.' },
  { id: 'fish_au_blood_dragon', name: 'Cá Huyết Long Mùa Thu', emoji: '🐉', rarity: 'legendary', zoneId: 0, season: 'autumn', cm: [75, 190], basePrice: 2500, difficulty: 0.9, desc: 'Vảy đỏ rực rỡ như rừng phong chuyển màu, tỏa ra vương khí cao quý tột bậc.' },
  { id: 'fish_au_night_tide_lord', name: 'Nguyệt Dạ Thao Giang Ngư', emoji: '🌊', rarity: 'legendary', zoneId: 0, season: 'autumn', cm: [110, 280], basePrice: 2700, difficulty: 0.92, nightOnly: true, desc: 'Cưỡi ngọn triều dâng trong đêm trăng thu tĩnh mịch, quẫy sóng làm rung chuyển bờ bến.' },
  { id: 'fish_au_nine_autumn_giant', name: 'Cửu Thu Hoàng Kim Cự Ngư', emoji: '🍂', rarity: 'mythic', zoneId: 0, season: 'autumn', cm: [250, 500], basePrice: 38000, gemPrice: 550, difficulty: 0.98, isSuperRare: true, desc: 'Tích lũy linh khí của chín mùa thu ngàn năm, mỗi chiếc vảy là một chiếc lá vàng bất tử.' },

  // =========================================================================
  // ❄️ CÁ MÙA ĐÔNG (Winter Exclusive - 14 loài độc quyền)
  // =========================================================================
  { id: 'fish_season_winter', name: 'Cá Cực Quang Băng Tuyết', emoji: '🌌', rarity: 'epic', zoneId: 0, season: 'winter', cm: [50, 160], basePrice: 1300, difficulty: 0.76, desc: 'Phát ra dải ánh sáng cực quang xanh ngọc huyền ảo dưới lớp băng trong mùa Đông giá rét.' },
  { id: 'fish_wi_arctic_cod', name: 'Cá tuyết bắc cực mùa đông', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'winter', cm: [22, 65], basePrice: 140, difficulty: 0.42, desc: 'Món ăn giữ ấm không thể thiếu của các cư dân vùng hồ băng giá mùa tuyết rơi.' },
  { id: 'fish_wi_frost_sardine', name: 'Cá mòi nước lạnh', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'winter', cm: [10, 30], basePrice: 115, difficulty: 0.35, desc: 'Bơi sát nhau tạo thành quả cầu bạc xoay tròn dưới làn nước buốt giá.' },
  { id: 'fish_wi_snow_flounder', name: 'Cá bơn mùa tuyết', emoji: '🛸', rarity: 'common', zoneId: 0, season: 'winter', cm: [18, 55], basePrice: 135, difficulty: 0.4, desc: 'Thân dẹt màu trắng xóa như bông tuyết nằm nép mình sát đáy hồ kết băng.' },
  { id: 'fish_wi_ice_herring', name: 'Cá trích mùa băng giá', emoji: '🐟', rarity: 'common', zoneId: 0, season: 'winter', cm: [15, 45], basePrice: 120, difficulty: 0.38, desc: 'Vảy lóng lánh ánh lam lạnh ngắt, rất háu ăn khi câu qua lỗ băng khoét trên mặt hồ.' },
  { id: 'fish_wi_char_winter', name: 'Cá than biển băng mùa đông', emoji: '🐟', rarity: 'rare', zoneId: 0, season: 'winter', cm: [35, 110], basePrice: 350, difficulty: 0.66, desc: 'Sống dưới tầng nước sâu âm độ, da đen tuyền mướt bóng đầy chất dinh dưỡng.' },
  { id: 'fish_wi_frost_pike', name: 'Cá măng sông đóng băng', emoji: '🗡️', rarity: 'rare', zoneId: 0, season: 'winter', cm: [40, 125], basePrice: 390, difficulty: 0.7, desc: 'Chiếc mõm dài đầy răng nhọn săn mồi chớp nhoáng dưới những vết nứt của mặt băng.' },
  { id: 'fish_wi_blue_salmon', name: 'Cá hồi vây xanh mùa đông', emoji: '🍣', rarity: 'rare', zoneId: 0, season: 'winter', cm: [45, 135], basePrice: 420, difficulty: 0.72, desc: 'Bộ vây xanh băng giá tuyệt đẹp, thịt cá đậm đà làm ấm lòng mọi ngư phủ mùa đông.' },
  { id: 'fish_wi_burrow_snakehead', name: 'Cá lóc mùa đông ẩn bùn', emoji: '🐡', rarity: 'rare', zoneId: 0, season: 'winter', cm: [30, 95], basePrice: 360, difficulty: 0.65, desc: 'Vùi sâu dưới lớp bùn ấm đáy hồ để đông miên, rất khó câu nhưng khi dính thì rất to.' },
  { id: 'fish_wi_ice_crystal_glow', name: 'Cá băng tinh dạ quang', emoji: '🔮', rarity: 'epic', zoneId: 0, season: 'winter', cm: [40, 125], basePrice: 1200, difficulty: 0.78, nightOnly: true, desc: 'Cơ thể kết tinh từ pha lê băng tuyết, tỏa ra ánh sáng xanh lam dịu mát trong đêm đông.' },
  { id: 'fish_wi_frost_hammer', name: 'Cá đầu búa sông băng', emoji: '🦈', rarity: 'epic', zoneId: 0, season: 'winter', cm: [65, 190], basePrice: 1280, difficulty: 0.82, desc: 'Chiếc đầu ngang bọc băng tuyết kiên cố, lướt đi dũng mãnh phá tan những mảng băng mỏng.' },
  { id: 'fish_wi_ice_scale_dragon', name: 'Cá Rồng Vảy Băng Bắc Hải', emoji: '🐲', rarity: 'legendary', zoneId: 0, season: 'winter', cm: [85, 210], basePrice: 2800, difficulty: 0.92, desc: 'Từng chiếc vảy tựa như phiến kim cương băng giá vĩnh cửu không bao giờ tan chảy.' },
  { id: 'fish_wi_frost_whale', name: 'Hàn Băng Linh Kình', emoji: '🐳', rarity: 'legendary', zoneId: 0, season: 'winter', cm: [140, 340], basePrice: 3000, difficulty: 0.94, desc: 'Sinh vật thần thoại bơi dưới thềm băng vĩnh cửu, hơi thở phun lên hóa thành mưa tuyết trắng xóa.' },
  { id: 'fish_wi_polar_spirit_deity', name: 'Cực Hàn Thần Ngư Tuyết Lân', emoji: '❄️', rarity: 'mythic', zoneId: 0, season: 'winter', cm: [260, 550], basePrice: 42000, gemPrice: 620, difficulty: 0.99, isSuperRare: true, desc: 'Chúa tể băng tuyết ngàn năm, mỗi lần xuất hiện cả mặt hồ hóa băng và tuyết hoa rơi ngập trời.' },

  // =========================================================================
  // 🏖️ VÙNG 7: Bãi Biển Hải Đường — Quần Đảo San Hô Hoàng Hôn (5 loài)
  // =========================================================================
  { id: 'fish_clownfish_coral', name: 'Cá Hề San Hô Hải Đường', emoji: '🐠', rarity: 'common', zoneId: 7, cm: [9, 26], basePrice: 135, difficulty: 0.36, desc: 'Chú cá hề màu cam san hô rực rỡ với viền trắng ngọc, thích nô đùa trong rặng hải quỳ đầm phá pha lê.' },
  { id: 'fish_blue_tang_coral', name: 'Cá Bắp Nẻ Hoàng Gia', emoji: '🐟', rarity: 'common', zoneId: 7, cm: [14, 38], basePrice: 155, difficulty: 0.4, desc: 'Sắc lam ngọc hoàng gia óng ánh cùng vây đuôi vàng rực như tia nắng ban mai chiếu xuống bến Tiki.' },
  { id: 'fish_parrotfish_rainbow', name: 'Cá Vẹt Cầu Vồng', emoji: '🦜', rarity: 'rare', zoneId: 7, cm: [28, 78], basePrice: 360, difficulty: 0.62, desc: 'Bộ vảy chuyển sắc ngọc lam, hồng đào và vàng chanh tựa cầu vồng nhiệt đới, chiếc mỏ cứng chuyên gặm san hô.' },
  { id: 'fish_starry_puffer', name: 'Cá Nóc Sao Đêm', emoji: '🐡', rarity: 'epic', zoneId: 7, cm: [22, 62], basePrice: 920, difficulty: 0.74, desc: 'Thân tròn mũm mĩm phủ đầy đốm sao vàng lấp lánh như bầu trời đêm trên đầm phá, phồng to mỗi khi giật mình.' },
  { id: 'fish_golden_manta', name: 'Cá Đuối Hoàng Kim', emoji: '👑', rarity: 'mythic', zoneId: 7, cm: [240, 480], basePrice: 32000, gemPrice: 360, difficulty: 0.96, isSuperRare: true, titleReward: 'title_golden_manta', desc: 'Linh thú cá đuối khổng lồ sải cánh dát vàng ròng lướt qua đầm phá hoàng hôn, để lại vệt sáng kim sa lộng lẫy. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // ⚓ VÙNG 8: Xác Tàu Hải Tặc Cổ — Quần Đảo San Hô Hoàng Hôn (5 loài)
  // =========================================================================
  { id: 'fish_barracuda_silver', name: 'Cá Nhồng Bạc Hải Tặc', emoji: '🐟', rarity: 'common', zoneId: 8, cm: [45, 135], basePrice: 175, difficulty: 0.46, desc: 'Thân bạc sắc lạnh như lưỡi kiếm cướp biển, ẩn mình quanh mạn tàu đắm chờ phóng tới đớp mồi trong chớp mắt.' },
  { id: 'fish_lionfish_ruby', name: 'Cá Sư Tử Hồng Ngọc', emoji: '🐠', rarity: 'rare', zoneId: 8, cm: [24, 68], basePrice: 390, difficulty: 0.66, desc: 'Bộ vây tua rua đỏ thẫm màu hồng ngọc kiêu hãnh bảo vệ rương kho báu cổ dưới đáy vịnh.' },
  { id: 'fish_moray_emerald', name: 'Cá Chình Ngọc Lục Bảo', emoji: '🐍', rarity: 'rare', zoneId: 8, cm: [65, 185], basePrice: 430, difficulty: 0.7, desc: 'Ẩn nấp trong các khẩu đại bác rỉ sét trên tàu đắm, làn da xanh lục bảo óng ánh đầy bí hiểm.' },
  { id: 'fish_hammerhead_pup', name: 'Cá Mập Đầu Búa Vịnh Cổ', emoji: '🦈', rarity: 'epic', zoneId: 8, cm: [85, 220], basePrice: 1050, difficulty: 0.8, desc: 'Chú cá mập đầu búa hung hăng tuần tra quanh rạn san hô kho báu, cú lắc đầu mạnh mẽ đủ làm đứt dây yếu.' },
  { id: 'fish_kraken_pirate', name: 'Hải Tặc Bạch Tuộc Đế Vương', emoji: '🐙', rarity: 'mythic', zoneId: 8, cm: [300, 580], basePrice: 38000, gemPrice: 400, difficulty: 0.97, isSuperRare: true, titleReward: 'title_kraken_pirate', desc: 'Thủy quái đế vương canh giữ kho báu nghìn năm trong xác chiến thuyền cổ, xúc tu rực ánh vàng hải tặc. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🐚 VÙNG 9: Đền Ngọc Trai Huyền Ảo — Quần Đảo San Hô Hoàng Hôn (5 loài)
  // =========================================================================
  { id: 'fish_seahorse_royal', name: 'Cá Ngựa Hoàng Gia', emoji: '🪸', rarity: 'common', zoneId: 9, cm: [12, 34], basePrice: 195, difficulty: 0.48, desc: 'Chú cá ngựa mang vương miện san hô ánh vàng hồng, nhẹ nhàng uốn lượn bên cổng đền sò ngọc.' },
  { id: 'fish_pearl_angelfish', name: 'Cá Thần Tiên Ngọc Trai', emoji: '🐠', rarity: 'rare', zoneId: 9, cm: [24, 68], basePrice: 450, difficulty: 0.68, desc: 'Vây dài tha thướt óng ánh sắc xà cừ trắng hồng, mỗi nhịp bơi đều rắc bụi ánh sáng dạ quang.' },
  { id: 'fish_moon_jelly', name: 'Sứa Trăng Dạ Quang', emoji: '🪼', rarity: 'epic', zoneId: 9, cm: [35, 110], basePrice: 1180, difficulty: 0.8, desc: 'Cơ thể trong suốt phát quang ánh tím lam huyền dịu, dập dềnh như vầng trăng non giữa làn nước thánh địa.' },
  { id: 'fish_crystal_nautilus', name: 'Ốc Anh Vũ Pha Lê', emoji: '🐚', rarity: 'legendary', zoneId: 9, cm: [48, 130], basePrice: 2800, difficulty: 0.91, desc: 'Hóa thạch sống mang lớp vỏ xoắn ốc kết tinh từ pha lê biển sâu và ngọc trai ngũ sắc quý giá.' },
  { id: 'fish_pearl_empress', name: 'Nữ Hoàng Ngọc Trai Biển Đông', emoji: '👑', rarity: 'mythic', zoneId: 9, cm: [260, 520], basePrice: 44000, gemPrice: 450, difficulty: 0.98, isSuperRare: true, titleReward: 'title_pearl_empress', desc: 'Vị nữ hoàng linh ngư kết tinh từ ngàn viên minh châu Biển Đông, tỏa hào quang xà cừ lộng lẫy khắp đại dương. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🌋 VÙNG 10: Hố Sâu Núi Lửa Biển — Quần Đảo San Hô Hoàng Hôn (5 loài)
  // =========================================================================
  { id: 'fish_obsidian_grouper', name: 'Cá Mú Hắc Diện Thạch', emoji: '🐟', rarity: 'rare', zoneId: 10, cm: [55, 165], basePrice: 520, difficulty: 0.74, desc: 'Lớp vảy đen bóng cứng như đá núi lửa hắc diện thạch điểm vân đỏ cam ấm nóng quanh khe nhiệt thủy.' },
  { id: 'fish_blue_marlin', name: 'Cá Kiếm Xanh Đại Dương', emoji: '🗡️', rarity: 'epic', zoneId: 10, cm: [140, 340], basePrice: 1380, difficulty: 0.85, desc: 'Chiến binh tốc độ của vùng biển thẳm, chiếc mõm kiếm dài xé nước lao vút với sức kéo kinh thiên.' },
  { id: 'fish_mola_sunfish', name: 'Cá Mặt Trời Đại Dương', emoji: '☀️', rarity: 'epic', zoneId: 10, cm: [120, 300], basePrice: 1450, difficulty: 0.86, desc: 'Gã khổng lồ thân tròn dẹt lấp lánh ánh đồng đỏ và bạc trắng, thường nổi lên sưởi ấm từ hố sâu đại dương.' },
  { id: 'fish_abyssal_oarfish', name: 'Cá Mái Chèo Vực Thẳm', emoji: '🐉', rarity: 'legendary', zoneId: 10, cm: [280, 650], basePrice: 3400, difficulty: 0.93, desc: 'Rồng biển thân bạc dài ngoằng cùng chỏm vây đỏ rực như dải lụa lửa, sứ giả huyền bí của hố sâu núi lửa.' },
  { id: 'fish_magma_leviathan', name: 'Cự Long Núi Lửa Đại Dương', emoji: '🌋', rarity: 'mythic', zoneId: 10, cm: [420, 820], basePrice: 60000, gemPrice: 520, difficulty: 0.99, isSuperRare: true, titleReward: 'title_magma_leviathan', desc: 'Chúa tể dung nham ngủ yên trong miệng núi lửa đáy biển vạn năm, mỗi nhịp vẫy đuôi khiến đại dương rực cháy hào quang. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🏮 VÙNG 11: Bến Hoa Đăng Phố Cổ — Cổ Trấn Hoa Đăng Ven Sông (5 loài)
  // =========================================================================
  { id: 'fish_lantern_goldfish', name: 'Cá Vàng Hoa Đăng', emoji: '🏮', rarity: 'common', zoneId: 11, cm: [10, 28], basePrice: 155, difficulty: 0.38, desc: 'Bộ vây lụa cam vàng óng ả tựa ánh nến hoa đăng trôi trên mặt sông Hoài, mang lại niềm vui ấm áp cho khách thưởng đèn.' },
  { id: 'fish_hoian_goby', name: 'Cá Bống Sông Hoài', emoji: '🐟', rarity: 'common', zoneId: 11, cm: [12, 34], basePrice: 175, difficulty: 0.42, desc: 'Đặc sản trứ danh ven bến sông phố cổ, thân nâu vàng lấp lánh đốm cát, thường nấp dưới những bậc đá rêu cầu tàu.' },
  { id: 'fish_silk_koi', name: 'Cá Koi Gấm Phố Hội', emoji: '🎏', rarity: 'rare', zoneId: 11, cm: [32, 92], basePrice: 420, difficulty: 0.66, desc: 'Loài cá Koi vảy ngũ sắc tựa gấm vóc tơ lụa Phố Hội, uốn lượn uyển chuyển dưới bóng hàng trăm chiếc đèn lồng.' },
  { id: 'fish_redtail_catfish', name: 'Cá Trê Đuôi Đỏ Cổ Trấn', emoji: '🐡', rarity: 'epic', zoneId: 11, cm: [65, 185], basePrice: 1120, difficulty: 0.78, desc: 'Kẻ săn mồi đáy sông phố cổ nổi bật với chiếc đuôi đỏ rực như son và cặp râu dài nhạy bén, lực giật vô cùng dũng mãnh.' },
  { id: 'fish_imperial_arowana', name: '🐉 Kim Long Hoàng Triều', emoji: '🐉', rarity: 'mythic', zoneId: 11, cm: [260, 520], basePrice: 42000, gemPrice: 420, difficulty: 0.97, isSuperRare: true, titleReward: 'title_imperial_arowana', desc: 'Huyền thoại Kim Long vảy hoàng kim điểm vây chu sa từng ngự trị trong ngự uyển hoàng triều xưa, mỗi lần trồi mặt nước cả bến hoa đăng bừng sáng. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🎋 VÙNG 12: Rừng Trúc Sương Mù — Cổ Trấn Hoa Đăng Ven Sông (5 loài)
  // =========================================================================
  { id: 'fish_bamboo_loach', name: 'Cá Chạch Rừng Trúc', emoji: '🎋', rarity: 'common', zoneId: 12, cm: [14, 42], basePrice: 195, difficulty: 0.46, desc: 'Thân thuôn dài mang những khoang vằn xanh mướt giống đốt trúc non, lẩn trốn tinh vi giữa đám rễ trúc ven khe nước.' },
  { id: 'fish_jade_dace', name: 'Cá Trắng Ngọc Bích', emoji: '🐟', rarity: 'common', zoneId: 12, cm: [15, 44], basePrice: 215, difficulty: 0.48, desc: 'Bơi thành đàn qua làn sương sớm rừng trúc, thân cá trắng trong ánh xanh ngọc bích mát rượi như nước suối nguồn.' },
  { id: 'fish_mist_perch', name: 'Cá Vược Sương Mù', emoji: '🐠', rarity: 'rare', zoneId: 12, cm: [36, 105], basePrice: 470, difficulty: 0.7, desc: 'Kẻ săn mồi điềm tĩnh ẩn mình dưới vòm cầu đá rêu phong, lao ra đớp mồi chớp nhoáng mỗi khi sương mù giăng kín mặt sông.' },
  { id: 'fish_emerald_gar', name: 'Cá Sấu Hỏa Tiễn Lục Bảo', emoji: '🐊', rarity: 'epic', zoneId: 12, cm: [95, 240], basePrice: 1280, difficulty: 0.82, desc: 'Thủy quái cổ xưa khoác bộ giáp vảy xanh lục bảo cứng như ngọc thạch, chiếc hàm dài sắc nhọn khiến mọi loài cá nhỏ khiếp sợ.' },
  { id: 'fish_bamboo_dragon', name: '🐉 Thanh Long Trúc Lâm', emoji: '🐉', rarity: 'mythic', zoneId: 12, cm: [300, 600], basePrice: 48000, gemPrice: 460, difficulty: 0.98, isSuperRare: true, titleReward: 'title_bamboo_dragon', desc: 'Linh long màu ngọc bích hóa thân từ tinh khí rừng trúc ngàn năm, lướt đi trong mây sương mang theo hương trúc thanh khiết. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // ⛩️ VÙNG 13: Đảo Hoa Sen Cổ Trấn — Cổ Trấn Hoa Đăng Ven Sông (5 loài)
  // =========================================================================
  { id: 'fish_vermilion_rasbora', name: 'Cá Trâm Chu Sa', emoji: '🐠', rarity: 'common', zoneId: 13, cm: [8, 24], basePrice: 225, difficulty: 0.5, desc: 'Chú cá nhỏ óng ánh sắc đỏ chu sa quý phái cùng đường chỉ vàng kim chạy dọc thân, hay tụ đàn quanh Đảo Hoa Sen & Cổ Tự Chùa Son.' },
  { id: 'fish_temple_koi_tancho', name: 'Cá Koi Tancho Nhật Nguyệt', emoji: '🎏', rarity: 'rare', zoneId: 13, cm: [42, 118], basePrice: 540, difficulty: 0.73, desc: 'Tuyệt phẩm cá Koi thân trắng muốt tựa sứ ngọc điểm chấm đỏ son tròn vành vạnh trên đỉnh đầu, biểu tượng cát tường thiêng liêng.' },
  { id: 'fish_lotus_discus', name: 'Cá Đĩa Hoa Đăng', emoji: '🏮', rarity: 'epic', zoneId: 13, cm: [24, 65], basePrice: 1380, difficulty: 0.83, desc: 'Thân tròn dẹt rực rỡ hoa văn hoa đăng đỏ son viền chỉ vàng, dập dềnh trang nhã giữa làn nước phản chiếu đèn lụa thánh địa.' },
  { id: 'fish_golden_sturgeon_river', name: 'Cá Tầm Hoàng Gia Sông Cổ', emoji: '👑', rarity: 'legendary', zoneId: 13, cm: [140, 340], basePrice: 3300, difficulty: 0.92, desc: 'Dòng cá tầm cổ đại mang hàng giáp xương dát vàng lấp lánh, ẩn cư dưới rặng sen và bến đá trăm tuổi trước Cổ Tự Chùa Son.' },
  { id: 'fish_lantern_phoenix', name: '🔥 Phượng Hoàng Ngư Hoa Đăng', emoji: '🔥', rarity: 'mythic', zoneId: 13, cm: [320, 660], basePrice: 55000, gemPrice: 500, difficulty: 0.98, isSuperRare: true, titleReward: 'title_lantern_phoenix', desc: 'Thần ngư mang đôi vây lụa rực cháy như cánh phượng hoàng chu sa, sinh ra từ ngàn vạn ngọn hoa đăng nguyện ước trên sông cổ. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🌕 VÙNG 14: Sông Ngân Hà Hoa Đăng — Cổ Trấn Hoa Đăng Ven Sông (5 loài)
  // =========================================================================
  { id: 'fish_silver_moonfish', name: 'Cá Ánh Trăng Bạc', emoji: '🌙', rarity: 'rare', zoneId: 14, cm: [45, 130], basePrice: 590, difficulty: 0.76, desc: 'Thân dẹt hình vầng trăng khuyết tỏa ánh bạc thanh tao, mỗi khi ngoi lên đón ánh nguyệt quang cả Vịnh Ngân Hà như phủ sương ngọc.' },
  { id: 'fish_jade_eel', name: 'Cá Chình Ngọc Lưu Ly', emoji: '✨', rarity: 'epic', zoneId: 14, cm: [85, 220], basePrice: 1520, difficulty: 0.86, desc: 'Làn da bóng mượt trong veo như men ngọc lưu ly phát sáng dịu nhẹ giữa Sông Ngân Hà Hoa Đăng, uốn lượn mềm mại như dải lụa.' },
  { id: 'fish_celestial_koi', name: 'Cá Koi Ngân Hà Nguyệt Hồ', emoji: '🌌', rarity: 'epic', zoneId: 14, cm: [55, 150], basePrice: 1620, difficulty: 0.87, desc: 'Vảy cá xanh chàm sâu thẳm rắc đầy tinh tú vàng bạc như chứa trọn bầu trời đêm ngân hà soi xuống vịnh đèn lồng phía Đông.' },
  { id: 'fish_spirit_turtle_jade', name: 'Linh Quy Ngọc Tuyền', emoji: '🐢', rarity: 'legendary', zoneId: 14, cm: [110, 270], basePrice: 3800, difficulty: 0.94, desc: 'Thần quy sống hàng nghìn năm nơi Bến Liễu Nguyệt Quang, chiếc mai ngọc bích khắc họa vân mây vàng tỏa vầng hào quang tường hòa.' },
  { id: 'fish_moon_kirin', name: '🌕 Nguyệt Quang Kỳ Lân Thủy Thần', emoji: '🌕', rarity: 'mythic', zoneId: 14, cm: [440, 860], basePrice: 68000, gemPrice: 560, difficulty: 0.99, isSuperRare: true, titleReward: 'title_moon_kirin', desc: 'Thủy thần tối thượng của Sông Ngân Hà Hoa Đăng mang hình hài Kỳ Lân ánh trăng bạc, bước chân lướt sóng tạo vầng nhật nguyệt bất diệt. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🌌 VÙNG 15: Bến Cảng Cực Quang — Vịnh Cực Quang Bắc Cực (5 loài)
  // =========================================================================
  { id: 'fish_arctic_char_fjord', name: 'Cá Hồi Bắc Cực', emoji: '🐟', rarity: 'common', zoneId: 15, cm: [24, 72], basePrice: 185, difficulty: 0.44, desc: 'Loài cá hồi chịu lạnh đặc trưng vùng vịnh Bắc Âu, lưng xanh thẫm điểm đốm bạc và bụng ánh cam hồng ấm áp dưới bầu trời cực quang.' },
  { id: 'fish_polar_cod_fjord', name: 'Cá Tuyết Vịnh Băng', emoji: '🐟', rarity: 'common', zoneId: 15, cm: [22, 68], basePrice: 205, difficulty: 0.47, desc: 'Bơi thành đàn dọc bến gỗ thông làng tuyết Bắc Âu, lớp vảy bạc xanh lạnh giá lấp lánh như tinh thể sương muối.' },
  { id: 'fish_aurora_trout', name: 'Cá Hồi Vân Cực Quang', emoji: '🌌', rarity: 'rare', zoneId: 15, cm: [38, 112], basePrice: 490, difficulty: 0.69, desc: 'Dọc thân cá hiện lên dải vân xanh ngọc lục bảo pha tím dạ quang uốn lượn y hệt cực quang phản chiếu trên mặt vịnh.' },
  { id: 'fish_glacial_halibut', name: 'Cá Bơn Khổng Lồ Bắc Âu', emoji: '🛸', rarity: 'epic', zoneId: 15, cm: [95, 250], basePrice: 1320, difficulty: 0.81, desc: 'Gã khổng lồ thân dẹt sống sát thềm băng đáy vịnh Bắc Âu, sức ghì mặt nước nặng tựa tảng băng trôi khiến cần thủ toát mồ hôi.' },
  { id: 'fish_aurora_narwhal', name: '🦄 Kỳ Lân Biển Cực Quang', emoji: '🦄', rarity: 'mythic', zoneId: 15, cm: [320, 640], basePrice: 52000, gemPrice: 480, difficulty: 0.97, isSuperRare: true, titleReward: 'title_aurora_narwhal', desc: 'Linh thú kỳ lân biển Bắc Cực mang chiếc ngà xoắn ốc pha lê tỏa dải ánh sáng cực quang lục bảo và tím lam, mỗi lần trồi mặt nước cả bầu trời bừng sáng. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🛡️ VÙNG 16: Vịnh Chiến Thuyền Viking — Vịnh Cực Quang Bắc Cực (5 loài)
  // =========================================================================
  { id: 'fish_fjord_herring', name: 'Cá Trích Vịnh Viking', emoji: '🐟', rarity: 'common', zoneId: 16, cm: [16, 46], basePrice: 220, difficulty: 0.49, desc: 'Bầy cá trích vảy bạc xanh thép lấp lánh như khiên giáp chiến binh, tụ hội dày đặc quanh thân chiến thuyền Viking cổ đóng băng.' },
  { id: 'fish_nordic_wolffish', name: 'Cá Sói Răng Băng', emoji: '🐺', rarity: 'rare', zoneId: 16, cm: [48, 140], basePrice: 540, difficulty: 0.72, desc: 'Hàm răng nanh cứng như băng thép chuyên nghiền nát vỏ sò đá dưới mũi thuyền rồng, ánh mắt xanh băng lạnh lùng đầy uy lực.' },
  { id: 'fish_valkyrie_salmon', name: 'Cá Hồi Chiến Binh Bắc Âu', emoji: '🛡️', rarity: 'rare', zoneId: 16, cm: [52, 150], basePrice: 580, difficulty: 0.74, desc: 'Bộ vảy ánh lam bạc viền vàng cổ ngữ Bắc Âu, nổi tiếng dũng mãnh vượt qua những dòng hải lưu băng giá khắc nghiệt nhất.' },
  { id: 'fish_ice_shark', name: 'Cá Mập Sông Băng', emoji: '🦈', rarity: 'epic', zoneId: 16, cm: [130, 320], basePrice: 1480, difficulty: 0.84, desc: 'Thợ săn thượng cổ sống hàng trăm năm dưới băng hà Bắc Cực, làn da xám lam phủ lớp sương băng lạnh buốt cùng cú lao đầy uy lực.' },
  { id: 'fish_frost_kraken', name: '🐙 Bạch Tuộc Băng Giá Cổ Đại', emoji: '🐙', rarity: 'mythic', zoneId: 16, cm: [380, 740], basePrice: 58000, gemPrice: 520, difficulty: 0.98, isSuperRare: true, titleReward: 'title_frost_kraken', desc: 'Thủy quái Kraken cổ đại trong truyền thuyết Viking thức giấc từ hầm băng chiến thuyền, vầng ánh sáng lam cực hàn tỏa ra khiến cả mặt vịnh kết sương. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // ♨️ VÙNG 17: Đảo Suối Nóng Onsen Tuyết — Vịnh Cực Quang Bắc Cực (5 loài)
  // =========================================================================
  { id: 'fish_steam_minnow', name: 'Cá Ngọc Suối Ấm', emoji: '♨️', rarity: 'common', zoneId: 17, cm: [10, 28], basePrice: 240, difficulty: 0.51, desc: 'Chú cá nhỏ ánh ngọc cam đào lấp lánh bơi lội thư thái trong làn nước suối nóng bốc khói mờ ảo giữa tuyết trắng.' },
  { id: 'fish_thermal_koi', name: 'Cá Koi Nhiệt Tuyền', emoji: '🎏', rarity: 'rare', zoneId: 17, cm: [42, 120], basePrice: 610, difficulty: 0.75, desc: 'Loài cá Koi đặc hữu của đầm nhiệt ngọc bích, hoa văn cam hổ phách và trắng tuyết hòa quyện tỏa hơi ấm dịu kỳ.' },
  { id: 'fish_snow_lotus_carp', name: 'Cá Chép Tuyết Liên', emoji: '🪷', rarity: 'epic', zoneId: 17, cm: [48, 135], basePrice: 1560, difficulty: 0.85, desc: 'Cá chép tiên vảy trắng tinh khôi viền hồng cam như cánh hoa tuyết liên nở bên suối nóng, bộ vây lụa phất phơ giữa làn khói ấm.' },
  { id: 'fish_amber_sturgeon', name: 'Cá Tầm Hổ Phách Suối Nóng', emoji: '🟠', rarity: 'legendary', zoneId: 17, cm: [155, 360], basePrice: 3700, difficulty: 0.93, desc: 'Dòng cá tầm cổ đại quý hiếm mang hàng giáp xương óng ánh như hổ phách nung chảy, ẩn mình gần mạch nước nóng ngầm dưới đáy đầm.' },
  { id: 'fish_onsen_phoenix_koi', name: '♨️ Linh Ngư Suối Nóng Tuyết Sơn', emoji: '♨️', rarity: 'mythic', zoneId: 17, cm: [350, 700], basePrice: 64000, gemPrice: 560, difficulty: 0.98, isSuperRare: true, titleReward: 'title_onsen_phoenix_koi', desc: 'Phượng hoàng linh ngư kết tinh từ hơi ấm địa nhiệt và sương tuyết linh sơn, đôi vây cam vàng rực rỡ xua tan giá lạnh khắp đầm Onsen. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🧊 VÙNG 18: Vực Thẳm Sông Băng Vĩnh Cửu — Vịnh Cực Quang Bắc Cực (5 loài)
  // =========================================================================
  { id: 'fish_crystal_icefish', name: 'Cá Trong Suốt Pha Lê', emoji: '🧊', rarity: 'rare', zoneId: 18, cm: [34, 98], basePrice: 660, difficulty: 0.77, desc: 'Loài cá băng kỳ lạ có máu và cơ thể trong vắt như khối pha lê cắt gọt, phản chiếu sắc cầu vồng lạnh lẽo dưới đáy sông băng.' },
  { id: 'fish_glacial_beluga_pup', name: 'Cá Voi Trắng Sông Băng', emoji: '🐳', rarity: 'epic', zoneId: 18, cm: [145, 340], basePrice: 1720, difficulty: 0.87, desc: 'Chú cá voi trắng Beluga thân thiện mang ánh lam băng tinh khiết, tiếng ngân trong trẻo vang vọng qua những hang động băng vĩnh cửu.' },
  { id: 'fish_nebula_angler', name: 'Cá Đèn Lồng Tinh Vân', emoji: '🌌', rarity: 'epic', zoneId: 18, cm: [55, 165], basePrice: 1820, difficulty: 0.88, desc: 'Kẻ săn mồi hố sâu pha lê mang chiếc đèn lồng phát sáng ánh tím tinh vân và lục bảo cực quang mê hoặc mọi sinh vật vùng đáy vực.' },
  { id: 'fish_arctic_oarfish', name: 'Cá Mái Chèo Băng Hà', emoji: '❄️', rarity: 'legendary', zoneId: 18, cm: [310, 720], basePrice: 4300, difficulty: 0.95, desc: 'Rồng biển băng hà thân bạc dài ngoằng cùng dải vây lưng phát sáng sắc xanh cực quang huyền bí, sứ giả cổ xưa của đại dương tinh tú Bắc Cực.' },
  { id: 'fish_celestial_whale', name: '🐋 Cá Voi Tinh Tú Bắc Cực Quang', emoji: '🐋', rarity: 'mythic', zoneId: 18, cm: [520, 980], basePrice: 78000, gemPrice: 640, difficulty: 0.99, isSuperRare: true, titleReward: 'title_celestial_whale', desc: 'Cự kình thần thoại chở cả dải ngân hà tinh tú và sóng cực quang lục bảo trên lưng, mỗi nhịp quẫy đuôi mở ra bầu trời sao rực rỡ trên đại dương băng giá. Cực kỳ hiếm hoi và tôn quý!' },

  // =========================================================================
  // 🌅 VÙNG 19: Biển Gương Hoàng Hôn — Đảo Ảo Ảnh Hoàng Hôn (6 loài độc quyền)
  // =========================================================================
  { id: 'fish_amber_chromis', name: 'Cá Thia Hổ Phách', emoji: '🐠', rarity: 'common', zoneId: 19, timeLimited: 'sunset_mirage', cm: [10, 28], basePrice: 230, difficulty: 0.48, desc: 'Đàn cá thia nhỏ óng ánh sắc cam mật ong bơi lướt sát mặt biển gương, phản chiếu ráng chiều ấm áp.' },
  { id: 'fish_rose_butterfly', name: 'Cá Bướm Ánh Hồng Hôn', emoji: '🦋', rarity: 'common', zoneId: 19, timeLimited: 'sunset_mirage', cm: [14, 38], basePrice: 270, difficulty: 0.52, desc: 'Bộ vây phớt hồng đào pha viền vàng kim mỏng manh như cánh mây chiều in bóng trên đầm phá.' },
  { id: 'fish_mirror_carp', name: 'Cá Chép Gương Vàng', emoji: '🎏', rarity: 'rare', zoneId: 19, timeLimited: 'sunset_mirage', cm: [34, 98], basePrice: 620, difficulty: 0.72, desc: 'Lớp vảy phẳng láng tựa gương đồng dát vàng, mỗi lần ngoi lên tạo thành vòng sóng rực sáng.' },
  { id: 'fish_coral_dancer', name: 'Cá Vũ Công San Hô Đào', emoji: '🌸', rarity: 'epic', zoneId: 19, timeLimited: 'sunset_mirage', cm: [42, 120], basePrice: 1680, difficulty: 0.84, desc: 'Đôi vây lụa hồng san hô dài thướt tha uốn lượn như vũ điệu hoàng hôn trên bãi cát trăng khuyết.' },
  { id: 'fish_horizon_sailfish', name: 'Cá Buồm Chân Trời Đỏ', emoji: '⛵', rarity: 'legendary', zoneId: 19, timeLimited: 'sunset_mirage', cm: [160, 380], basePrice: 4200, difficulty: 0.93, desc: 'Cánh buồm lưng rực sắc đỏ cam chân trời xé toạc mặt nước gương với tốc độ chớp nhoáng.' },
  { id: 'fish_mirage_phoenix_ray', name: 'Cá Đuối Phượng Hoàng Ảo Ảnh', emoji: '🌅', rarity: 'mythic', zoneId: 19, timeLimited: 'sunset_mirage', cm: [380, 760], basePrice: 82000, gemPrice: 660, difficulty: 0.98, isSuperRare: true, titleReward: 'title_mirage_phoenix_ray', desc: 'Linh thú cá đuối mang sải cánh lửa hồng đào rực rỡ như chim phượng hoàng soi bóng trên Biển Gương Hoàng Hôn. Độc quyền khung giờ!' },

  // =========================================================================
  // ☀️ VÙNG 20: Cổng Mặt Trời Chìm — Đảo Ảo Ảnh Hoàng Hôn (6 loài độc quyền)
  // =========================================================================
  { id: 'fish_sunbeam_tetra', name: 'Cá Tia Nắng Chiều', emoji: '✨', rarity: 'common', zoneId: 20, timeLimited: 'sunset_mirage', cm: [12, 32], basePrice: 280, difficulty: 0.54, desc: 'Dọc sống lưng phát ra dải sáng vàng ròng như tia nắng xiên qua vòm Cổng Mặt Trời chìm dưới đáy.' },
  { id: 'fish_gilded_seahorse', name: 'Cá Ngựa Dát Vàng Cổng Trời', emoji: '🪸', rarity: 'rare', zoneId: 20, timeLimited: 'sunset_mirage', cm: [18, 52], basePrice: 680, difficulty: 0.74, desc: 'Thân uốn cong chạm khắc hoa văn cổ đại ánh vàng hồng, canh giữ những bậc đá mosaic ngập nước.' },
  { id: 'fish_eclipse_snapper', name: 'Cá Hồng Nhật Thực', emoji: '🐠', rarity: 'rare', zoneId: 20, timeLimited: 'sunset_mirage', cm: [42, 124], basePrice: 760, difficulty: 0.77, desc: 'Giữa thân mang vòng tròn đen tuyền viền hào quang cam rực y hệt khoảnh khắc nhật thực toàn phần.' },
  { id: 'fish_solstice_angelfish', name: 'Cá Thần Tiên Hạ Chí', emoji: '☀️', rarity: 'epic', zoneId: 20, timeLimited: 'sunset_mirage', cm: [36, 105], basePrice: 1950, difficulty: 0.86, desc: 'Vây hình vầng thái dương tỏa sáng rạng ngời, chỉ xuất hiện khi cổng ảo ảnh hoàng hôn hé mở.' },
  { id: 'fish_sundial_arowana', name: 'Kim Long Đồng Hồ Mặt Trời', emoji: '🐉', rarity: 'legendary', zoneId: 20, timeLimited: 'sunset_mirage', cm: [150, 340], basePrice: 4800, difficulty: 0.95, desc: 'Hàng vảy vàng 24K khắc vân kim đồng hồ cổ, chuyển sắc theo từng phút hoàng hôn buông xuống.' },
  { id: 'fish_solar_eclipse_dragon', name: 'Thái Dương Nhật Thực Thần Long', emoji: '👑', rarity: 'mythic', zoneId: 20, timeLimited: 'sunset_mirage', cm: [500, 960], basePrice: 96000, gemPrice: 760, difficulty: 0.99, isSuperRare: true, titleReward: 'title_solar_eclipse_dragon', desc: 'Cổ long thái dương ngự trị sau Cổng Mặt Trời Chìm, vầng hào quang nhật thực trên sừng chiếu rọi cả đại dương vàng. Độc quyền khung giờ!' },

  // =========================================================================
  // 🌠 VÙNG 21: Bến Thiên Hà Trôi — Đầm Tinh Vân Sao Băng (6 loài độc quyền)
  // =========================================================================
  { id: 'fish_stardust_minnow', name: 'Cá Bụi Sao Ngân Hà', emoji: '🌟', rarity: 'common', zoneId: 21, timeLimited: 'starfall_abyss', cm: [10, 28], basePrice: 260, difficulty: 0.51, desc: 'Mỗi cú quẫy đuôi rắc lại vệt bụi sao xanh lơ lửng dưới mặt đầm thiên văn tĩnh mịch.' },
  { id: 'fish_indigo_goby', name: 'Cá Bống Thiên Thanh', emoji: '🐟', rarity: 'common', zoneId: 21, timeLimited: 'starfall_abyss', cm: [14, 40], basePrice: 310, difficulty: 0.55, desc: 'Làn da chàm tím điểm tinh tú trắng bạc, ẩn mình quanh các khối đá mặt trăng phát sáng.' },
  { id: 'fish_comet_beta', name: 'Cá Thia Đuôi Sao Chổi', emoji: '☄️', rarity: 'rare', zoneId: 21, timeLimited: 'starfall_abyss', cm: [22, 64], basePrice: 720, difficulty: 0.75, desc: 'Bộ đuôi lụa lam ngọc pha hồng tím kéo vệt dài tựa ngôi sao chổi băng ngang bầu trời đêm.' },
  { id: 'fish_pulsar_jelly', name: 'Sứa Xung Quang Tinh Tú', emoji: '🪼', rarity: 'epic', zoneId: 21, timeLimited: 'starfall_abyss', cm: [45, 130], basePrice: 2050, difficulty: 0.87, desc: 'Tán sứa trong suốt chớp sáng nhịp nhàng sắc cyan và magenta như ngôi sao xung giữa vũ trụ.' },
  { id: 'fish_zodiac_sturgeon', name: 'Cá Tầm Hoàng Đạo Pha Lê', emoji: '🌠', rarity: 'legendary', zoneId: 21, timeLimited: 'starfall_abyss', cm: [170, 410], basePrice: 5100, difficulty: 0.94, desc: 'Giáp lưng kết tinh từ pha lê ánh sao nối thành chòm hoàng đạo cổ đại lấp lánh quanh Đảo Thiên Hà.' },
  { id: 'fish_astral_kitsune_koi', name: 'Cửu Vĩ Tinh Hà Thần Koi', emoji: '🦊', rarity: 'mythic', zoneId: 21, timeLimited: 'starfall_abyss', cm: [420, 840], basePrice: 92000, gemPrice: 720, difficulty: 0.99, isSuperRare: true, titleReward: 'title_astral_kitsune_koi', desc: 'Thần Koi chín đuôi lụa ngân hà sinh ra từ những điều ước dưới mưa sao băng, tỏa hào quang tím ngọc huyền ảo. Độc quyền khung giờ!' },

  // =========================================================================
  // 🌌 VÙNG 22: Hố Đen Pha Lê Sao Băng — Đầm Tinh Vân Sao Băng (6 loài độc quyền)
  // =========================================================================
  { id: 'fish_meteor_dace', name: 'Cá Thiên Thạch Lam', emoji: '💎', rarity: 'common', zoneId: 22, timeLimited: 'starfall_abyss', cm: [18, 48], basePrice: 320, difficulty: 0.58, desc: 'Vảy cứng óng ánh sắc thép lam của mảnh thiên thạch cổ chìm dưới lòng hố pha lê.' },
  { id: 'fish_eclipse_viperfish', name: 'Cá Răng Nanh Hố Đen', emoji: '🗡️', rarity: 'rare', zoneId: 22, timeLimited: 'starfall_abyss', cm: [55, 160], basePrice: 820, difficulty: 0.79, desc: 'Kẻ săn mồi vực sao băng với cặp nanh pha lê phát quang tím biếc và ánh mắt rực sáng trong bóng tối.' },
  { id: 'fish_quasar_lantern', name: 'Cá Lồng Đèn Chuẩn Tinh', emoji: '🔮', rarity: 'rare', zoneId: 22, timeLimited: 'starfall_abyss', cm: [48, 138], basePrice: 890, difficulty: 0.81, desc: 'Cần câu ánh sáng trên trán rực rỡ như một chuẩn tinh thu nhỏ, thu hút bụi sao khắp miệng hố.' },
  { id: 'fish_crystal_manta', name: 'Cá Đuối Pha Lê Sao Băng', emoji: '🌌', rarity: 'epic', zoneId: 22, timeLimited: 'starfall_abyss', cm: [140, 340], basePrice: 2350, difficulty: 0.89, desc: 'Đôi cánh bán trong suốt ánh ngọc lục bảo pha tím ngân hà, lướt êm như du hành qua không gian.' },
  { id: 'fish_supernova_oarfish', name: 'Cá Mái Chèo Siêu Tân Tinh', emoji: '⚡', rarity: 'legendary', zoneId: 22, timeLimited: 'starfall_abyss', cm: [340, 780], basePrice: 5800, difficulty: 0.96, desc: 'Rồng biển khổng lồ mang dải vây bùng nổ bảy sắc siêu tân tinh, chỉ trồi lên khi mưa sao băng đạt đỉnh.' },
  { id: 'fish_void_star_leviathan', name: 'Tinh Vân Hư Không Cự Long', emoji: '🌌', rarity: 'mythic', zoneId: 22, timeLimited: 'starfall_abyss', cm: [600, 1150], basePrice: 120000, gemPrice: 900, difficulty: 0.99, isSuperRare: true, titleReward: 'title_void_star_leviathan', desc: 'Chúa tể cổ xưa ngủ say trong tâm Hố Đen Pha Lê Sao Băng, cơ thể cuộn tròn cả một dải tinh vân sống động. Tuyệt phẩm tối thượng độc quyền khung giờ!' },
];

/**
 * 🌦️ Tập tính thời tiết, gió & ngày/đêm riêng cho các loài cá đặc thù trên cả 22 vùng & 4 mùa.
 * - `requiredWeathers`: chỉ xuất hiện khi đúng thời tiết (Giông Bão tự mở cả cá Mưa & Gió)
 * - `preferredWeathers`: tăng ×2.0 tỉ lệ xuất hiện khi đúng thời tiết ưa thích
 * - `nightOnly`: chỉ xuất hiện Ban Đêm (hoặc khi có Sương Mù dày / Vật Tổ Đêm Sao)
 * - `dayOnly`: hoạt động mạnh Ban Ngày trời sáng
 */
const SPECIES_WEATHER_TRAITS: Record<
  string,
  Pick<FishSpeciesDef, 'requiredWeathers' | 'preferredWeathers' | 'nightOnly' | 'dayOnly'>
> = {
  // ---- ⛈️ ĐỘC QUYỀN GIÔNG BÃO (chỉ xuất hiện khi Giông Bão / Bão Tuyết / Vật Tổ Bão Đột Biến) ----
  fish_moray_electric: { requiredWeathers: ['storm'] },
  fish_giant_manta: { requiredWeathers: ['storm'] },
  fish_hammerhead_pup: { requiredWeathers: ['storm'] },
  fish_abyssal_oarfish: { requiredWeathers: ['storm'] },
  fish_ice_shark: { requiredWeathers: ['storm'] },
  fish_supernova_oarfish: { requiredWeathers: ['storm'] },

  // ---- 🌧️ ĐỘC QUYỀN MƯA RÀO / TUYẾT RƠI (hoặc Giông Bão) ----
  fish_sp_drizzle_trout: { requiredWeathers: ['rain', 'storm'] },
  fish_su_storm_snakehead: { requiredWeathers: ['rain', 'storm'] },
  fish_mekong_catfish: { requiredWeathers: ['rain', 'storm'] },
  fish_redtail_catfish: { requiredWeathers: ['rain', 'storm'] },
  fish_glacial_halibut: { requiredWeathers: ['rain', 'storm'] },
  fish_wi_frost_whale: { requiredWeathers: ['rain', 'storm'] },

  // ---- 🍃 ĐỘC QUYỀN GIÓ MẠNH / GIÓ BĂNG (hoặc Giông Bão) ----
  fish_sailfish: { requiredWeathers: ['windy', 'storm'] },
  fish_hammer_frost: { requiredWeathers: ['windy', 'storm'] },
  fish_blue_marlin: { requiredWeathers: ['windy', 'storm'] },
  fish_valkyrie_salmon: { requiredWeathers: ['windy', 'storm'] },
  fish_horizon_sailfish: { requiredWeathers: ['windy', 'storm'] },
  fish_su_ocean_blaze: { requiredWeathers: ['windy', 'storm'] },
  fish_au_red_salmon: { requiredWeathers: ['windy', 'storm'] },

  // ---- 🌫️ ĐỘC QUYỀN SƯƠNG MÙ (hoặc Vật Tổ Đêm Sao) ----
  fish_mist_sword: { requiredWeathers: ['fog'] },
  fish_mist_perch: { requiredWeathers: ['fog'] },
  fish_crystal_cod: { requiredWeathers: ['fog', 'rain'] },
  fish_jade_eel: { preferredWeathers: ['fog', 'rain'] },
  fish_snow_lotus_carp: { requiredWeathers: ['fog', 'rain'] },
  fish_crystal_icefish: { requiredWeathers: ['fog', 'windy'] },
  fish_pulsar_jelly: { requiredWeathers: ['fog', 'storm'] },

  // ---- 🌙 CHỈ BAN ĐÊM (hoặc ló dạng khi Sương Mù / Vật Tổ Đêm Sao) ----
  fish_angler: { nightOnly: true },
  fish_moonfish: { nightOnly: true, preferredWeathers: ['clear', 'fog'] },
  fish_starry_puffer: { nightOnly: true, preferredWeathers: ['clear'] },
  fish_moon_jelly: { nightOnly: true, preferredWeathers: ['fog'] },
  fish_silver_moonfish: { nightOnly: true, preferredWeathers: ['clear', 'fog'] },
  fish_celestial_koi: { nightOnly: true, preferredWeathers: ['clear'] },
  fish_nebula_angler: { nightOnly: true, preferredWeathers: ['fog', 'storm'] },
  fish_eclipse_viperfish: { nightOnly: true, preferredWeathers: ['fog', 'storm'] },

  // ---- ☀️ HOẠT ĐỘNG MẠNH BAN NGÀY & ƯA TRỜI QUANG ----
  fish_mola_sunfish: { dayOnly: true, preferredWeathers: ['clear'] },
  fish_sunbeam_tetra: { dayOnly: true, preferredWeathers: ['clear'] },
  fish_solstice_angelfish: { dayOnly: true, preferredWeathers: ['clear'] },
  fish_su_sun_goby: { dayOnly: true, preferredWeathers: ['clear'] },
  fish_su_solar_emperor: { dayOnly: true, preferredWeathers: ['clear'] },

  // ---- ✨ CÁ ƯA THỜI TIẾT (tăng ×2.0 tỉ lệ khi đúng thời tiết, không khóa cứng) ----
  fish_minnow: { preferredWeathers: ['clear'] },
  fish_guppy: { preferredWeathers: ['clear'] },
  fish_grass_carp: { preferredWeathers: ['windy'] },
  fish_rohu: { preferredWeathers: ['rain', 'storm'] },
  fish_betta: { preferredWeathers: ['rain', 'storm'] },
  fish_snakehead: { preferredWeathers: ['rain', 'storm'] },
  fish_lotus_catfish: { preferredWeathers: ['rain', 'storm'] },
  fish_koi: { preferredWeathers: ['clear'] },
  fish_dragon_butterfly: { preferredWeathers: ['clear', 'windy'] },
  fish_catfish: { preferredWeathers: ['rain', 'storm'] },
  fish_sturgeon: { preferredWeathers: ['windy', 'storm'] },
  fish_arapaima: { preferredWeathers: ['rain', 'storm'] },
  fish_firefly_fish: { preferredWeathers: ['fog'] },
  fish_night_gourami: { preferredWeathers: ['fog'] },
  fish_purple_arowana: { preferredWeathers: ['fog'] },
  fish_clownfish: { preferredWeathers: ['clear'] },
  fish_blue_tang: { preferredWeathers: ['clear'] },
  fish_barracuda: { preferredWeathers: ['windy', 'storm'] },
  fish_yellowfin_tuna: { preferredWeathers: ['windy', 'clear'] },
  fish_shark: { preferredWeathers: ['windy', 'storm'] },
  fish_polar_cod: { preferredWeathers: ['fog', 'rain'] },
  fish_salmon: { preferredWeathers: ['windy', 'rain'] },
  fish_frost_trout: { preferredWeathers: ['windy', 'rain'] },
  fish_ice_whale_mini: { preferredWeathers: ['storm', 'fog'] },
  fish_parrotfish_rainbow: { preferredWeathers: ['clear'] },
  fish_barracuda_silver: { preferredWeathers: ['windy', 'storm'] },
  fish_moray_emerald: { preferredWeathers: ['rain', 'storm'] },
  fish_crystal_nautilus: { preferredWeathers: ['fog', 'storm'] },
  fish_hoian_goby: { preferredWeathers: ['rain', 'fog'] },
  fish_silk_koi: { preferredWeathers: ['rain', 'fog'] },
  fish_jade_dace: { preferredWeathers: ['fog', 'rain'] },
  fish_emerald_gar: { preferredWeathers: ['fog', 'rain'] },
  fish_temple_koi_tancho: { preferredWeathers: ['clear'] },
  fish_aurora_trout: { preferredWeathers: ['fog', 'windy'] },
  fish_fjord_herring: { preferredWeathers: ['windy', 'storm'] },
  fish_nordic_wolffish: { preferredWeathers: ['windy', 'storm'] },
  fish_thermal_koi: { preferredWeathers: ['fog', 'rain'] },
  fish_amber_sturgeon: { preferredWeathers: ['fog', 'rain'] },
  fish_arctic_oarfish: { preferredWeathers: ['storm', 'windy'] },
  fish_mirror_carp: { preferredWeathers: ['clear'] },
  fish_coral_dancer: { preferredWeathers: ['clear', 'windy'] },
  fish_comet_beta: { preferredWeathers: ['windy', 'fog'] },
  fish_zodiac_sturgeon: { preferredWeathers: ['windy', 'fog'] },
  fish_crystal_manta: { preferredWeathers: ['fog', 'storm'] },
  fish_su_flying_fish: { preferredWeathers: ['windy', 'clear'] },
  fish_sp_green_perch: { preferredWeathers: ['rain'] },
  fish_au_sweetfish: { preferredWeathers: ['fog', 'windy'] },
  fish_wi_snow_flounder: { preferredWeathers: ['rain', 'storm'] },
};

for (const sp of ALL_FISH_SPECIES) {
  const tr = SPECIES_WEATHER_TRAITS[sp.id];
  if (tr) {
    if (tr.requiredWeathers) sp.requiredWeathers = tr.requiredWeathers;
    if (tr.preferredWeathers) sp.preferredWeathers = tr.preferredWeathers;
    if (tr.nightOnly) sp.nightOnly = true;
    if (tr.dayOnly) sp.dayOnly = true;
  }
}

export const FISH_BY_ID = Object.fromEntries(ALL_FISH_SPECIES.map((f) => [f.id, f]));

/**
 * Tỉ lệ cá siêu hiếm (Super Rare / Mythic): 0.00001% = 0.0000001 trong hệ thập phân
 * Để gameplay vừa có tính độc nhất vô nhị vừa công bằng, mồi cao cấp hoặc vận may thần thánh
 * có thể tăng nhẹ cơ hội này.
 */
export const SUPER_RARE_CHANCE = 0.0000001; // 0.00001%

/**
 * Tự động phát hiện người chơi đang ở Vùng Câu Cá nào theo bản đồ:
 * - 'lake': Vùng 1..6 (Hồ Làng Bình Minh)
 * - 'coral_island': Vùng 7..10 (Quần Đảo San Hô Hoàng Hôn)
 * - 'lantern_town': Vùng 11..14 (Cổ Trấn Hoa Đăng Ven Sông)
 * - 'aurora_fjord': Vùng 15..18 (Vịnh Cực Quang Bắc Cực)
 * Kiểm tra bounds trước, nếu chồng ranh giới hoặc ngoài bounds thì chọn tâm vùng gần nhất trong cùng bản đồ.
 */
export function detectFishingZone(mapId: string, tx: number, ty: number): FishingZoneDef {
  const targetMap: FishingMapId =
    mapId === 'coral_island'
      ? 'coral_island'
      : mapId === 'lantern_town'
      ? 'lantern_town'
      : mapId === 'aurora_fjord'
      ? 'aurora_fjord'
      : mapId === 'sunset_mirage'
      ? 'sunset_mirage'
      : mapId === 'starfall_abyss'
      ? 'starfall_abyss'
      : 'lake';
  const candidates = zonesForMap(targetMap);

  const distSqToCenter = (z: FishingZoneDef) => {
    const cx = (z.bounds.x0 + z.bounds.x1) / 2;
    const cy = (z.bounds.y0 + z.bounds.y1) / 2;
    const dx = tx - cx;
    const dy = ty - cy;
    return dx * dx + dy * dy;
  };

  const inBounds = candidates.filter(
    (z) => tx >= z.bounds.x0 && tx <= z.bounds.x1 && ty >= z.bounds.y0 && ty <= z.bounds.y1,
  );
  const pool = inBounds.length > 0 ? inBounds : candidates;

  let best = pool[0] ?? FISHING_ZONES[0];
  let bestDist = distSqToCenter(best);
  for (let i = 1; i < pool.length; i++) {
    const d = distSqToCenter(pool[i]);
    if (d < bestDist) {
      bestDist = d;
      best = pool[i];
    }
  }
  return best;
}
