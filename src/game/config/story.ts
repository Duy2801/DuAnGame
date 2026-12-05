import type { Reward } from '../types';

export type StoryGoal =
  | { type: 'kill'; target: string; n: number }
  | { type: 'harvest' | 'buy_equip' | 'fish' | 'ranch' | 'kite'; n: number };

export interface NpcDef {
  id: string;
  name: string;
  emoji: string;
  tex: string;
  /** câu nói ngẫu nhiên khi không có nhiệm vụ */
  lines: string[];
  /** mở nhanh cửa hàng từ hội thoại */
  panel?: string;
  panelLabel?: string;
}

const npc = (d: NpcDef) => d;

export const NPC_DEFS: Record<string, NpcDef> = {
  chief: npc({
    id: 'chief', name: 'Hội trưởng Gia', emoji: '🧙', tex: 'npc_guild', panel: 'guild', panelLabel: '⚔️ Vào Hội',
    lines: ['Hội luôn cần những mạo hiểm giả gan dạ.', 'Vùng quái không có chỗ nào an toàn — mang đủ bình máu và đồ ăn.', 'Mỗi vùng có 1 Boss canh đấu trường, hạ nó sẽ được rương báu và trang bị độc quyền.', 'Ban đêm quái hung dữ hơn, nhưng rơi đồ nhiều hơn.'],
  }),
  clerk: npc({
    id: 'clerk', name: 'Thư ký Mai', emoji: '👩‍💼', tex: 'npc_villager', panel: 'bounty', panelLabel: '📋 Xem nhiệm vụ săn quái',
    lines: ['Mỗi ngày Hội treo thưởng cho 3 loài quái.', 'Hạ đủ số lượng rồi quay lại nhận thưởng nhé!'],
  }),
  armorer: npc({
    id: 'armorer', name: 'Quản kho Lý', emoji: '💂', tex: 'npc_armorer', panel: 'weapons', panelLabel: '⚔️ Xem vũ khí',
    lines: ['Vũ khí tốt là nửa chiến thắng.', 'Giáo dài đánh từ xa, hợp với người cẩn thận.'],
  }),
  smith: npc({
    id: 'smith', name: 'Thợ rèn Thiết', emoji: '🧔', tex: 'npc_smith', panel: 'smith', panelLabel: '🔨 Cường hóa',
    lines: ['Mang nguyên liệu tới, ta cường hóa đồ cho!', 'Vảy rồng là thứ quý nhất để rèn.'],
  }),
  merchant: npc({
    id: 'merchant', name: 'Cô Ba bán hàng', emoji: '👩‍🌾', tex: 'npc_merchant', panel: 'market', panelLabel: '🏪 Xem chợ',
    lines: ['Giá nông sản đổi mỗi ngày đó cưng.', 'Bí ngô bán được giá lắm.'],
  }),
  seeder: npc({
    id: 'seeder', name: 'Chú Bảy hạt giống', emoji: '👨‍🌾', tex: 'npc_rancher', panel: 'seeds', panelLabel: '🌱 Mua hạt giống',
    lines: ['Mua 10 gói trở lên được giảm giá 15%!', 'Đất tốt, hạt tốt thì mùa bội thu.'],
  }),
  rancher: npc({
    id: 'rancher', name: 'Bác Tư chăn nuôi', emoji: '🤠', tex: 'npc_rancher', panel: 'ranch', panelLabel: '🐄 Mua vật nuôi',
    lines: ['Vật nuôi phải cho ăn thì mới ra sản phẩm.', 'Sữa bò nấu Sữa ấm hồi máu rất tốt!'],
  }),
  fisher: npc({
    id: 'fisher', name: 'Ông Năm Câu Cá', emoji: '🎣', tex: 'npc_fisher', panel: 'fishing', panelLabel: '🎣 Ghé Tiệm Câu',
    lines: [
      'Chào cháu! Hồ Thanh Bình có tới 6 vùng câu từ Đầm Sen tới Thác Băng đó.',
      'Nhớ nâng cấp Máy Câu & Phao Câu — kéo cá lớn sướng tay lắm!',
      'Canh vạch vàng khi quăng cần để cá cắn nhanh và to hơn nha.',
      'Ban đêm xuống Đầm Sương Đom Đóm hay gặp cá phát sáng quý hiếm.',
    ],
  }),
  stylist: npc({
    id: 'stylist', name: 'Cô Linh Thời Trang', emoji: '👗', tex: 'npc_hatter', panel: 'wardrobe', panelLabel: '👗 Mở Tủ Đồ & Thời Trang',
    lines: [
      'Đi câu cá cũng phải thật phong cách và nổi bật chứ!',
      'Chị đã chuẩn bị sẵn nhiều bộ đồ cần thủ miễn phí trong Tủ Đồ cho em phối thử rồi đó.',
      'Mũ Bucket, Áo Ghile, Áo Mưa Vàng hay Váy Hoa Cúc — thay đồ lúc nào cũng được nha!',
      'Em còn có thể đổi kiểu tóc, màu mắt và lưu 4 bộ phối yêu thích nữa.',
    ],
  }),
  boatman: npc({
    id: 'boatman', name: 'Chú Sáu Lái Đò', emoji: '🚣', tex: 'npc_fisher', panel: 'fishbag', panelLabel: '🐟 Mở Kho Cá & Cẩm Nang',
    lines: [
      'Muốn ra Đảo Ngọc hay Vịnh San Hô? Lại gần thuyền neo bên bến rồi bấm E lên thuyền chèo ra!',
      'Đứng trên thuyền chèo ra giữa vực sâu câu được cả Thủy Quái Leviathan đó.',
      'Cá câu lên cất gọn trong Kho Cá, con nào quý nhớ bấm khóa kẻo bán nhầm nha.',
    ],
  }),
  hatter: npc({
    id: 'hatter', name: 'Cô Mai mũ nón', emoji: '👒', tex: 'npc_hatter', panel: 'hats', panelLabel: '🎩 Tiệm mũ nón',
    lines: ['Mũ xịn vừa đẹp vừa đỡ đòn nha!', 'Vương miện hiếm lắm, ai đội được là sang nhất phố.'],
  }),
  jeweler: npc({
    id: 'jeweler', name: 'Ông Kim trang sức', emoji: '🧐', tex: 'npc_jeweler', panel: 'jewelry', panelLabel: '💍 Tiệm trang sức',
    lines: ['Trang sức thật sự giúp con kiếm thêm vàng và XP đó.', 'Đeo đủ bộ kim cương thì cả phố phải ngước nhìn.'],
  }),
  baker: npc({
    id: 'baker', name: 'Cô Ba tiệm bánh', emoji: '👩‍🍳', tex: 'npc_baker', panel: 'bakery', panelLabel: '🍰 Mua bánh',
    lines: ['Bánh mới ra lò, ăn vào khỏe re!', 'Không rảnh nấu thì ghé cô, có món nào cũng có buff hết.'],
  }),
  winger: npc({
    id: 'winger', name: 'Bà Tiên cánh', emoji: '🧚', tex: 'npc_guild', panel: 'wings', panelLabel: '🪽 Xem cánh',
    lines: ['Có cánh thì chạy nhanh như gió.', 'Hộp Cánh Thần có thể ra Cánh hư không đó cháu.'],
  }),
  alchemist: npc({
    id: 'alchemist', name: 'Dược sư Lan', emoji: '👩‍🔬', tex: 'npc_kid', panel: 'potions', panelLabel: '🧪 Mua thuốc',
    lines: ['Đi vùng xa nhớ mang theo Tiên dược.', 'Bấm Q để uống thuốc nhanh!'],
  }),
};

export interface StoryStep {
  giver: string;
  title: string;
  goal: StoryGoal;
  intro: string[];
  done: string;
  reward: Reward;
}

export const STORY: StoryStep[] = [
  {
    giver: 'fisher', title: 'Mẻ Cá Đầu Tiên', goal: { type: 'fish', n: 3 },
    intro: ['Chào mừng cần thủ mới đến với Hồ Thanh Bình!', 'Hãy ra bến gỗ trước mặt, nhấn E khi đứng gần mép nước và câu thử 3 con cá nhé.'],
    done: 'Quá tuyệt! Cháu có duyên câu cá lắm — nhận chút mồi tôm và vàng làm vốn nha!', reward: { gold: 400, items: { bait_shrimp: 6 } },
  },
  {
    giver: 'stylist', title: 'Cần Thủ Phong Cách', goal: { type: 'fish', n: 8 },
    intro: ['Hồ câu đẹp thế này, nhớ ghé Tủ Đồ (phím C) chọn cho mình bộ trang phục thật ưng ý nhé!', 'Thử câu thêm 8 con cá ở Đầm Sen Cổ Thụ phía Tây nào!'],
    done: 'Vừa câu giỏi vừa mặc đẹp! Tặng em kim cương và mồi mực xịn nè!', reward: { gold: 900, gems: 12, items: { bait_squid: 6 } },
  },
  {
    giver: 'boatman', title: 'Chinh Phục Vực Sâu', goal: { type: 'fish', n: 20 },
    intro: ['Chèo thuyền ra Đảo Ngọc giữa hồ hoặc ghé Vịnh San Hô & Thác Băng phía Đông đi!', 'Câu đủ 20 con cá để trở thành Ngư Thủ Lão Luyện nào!'],
    done: 'Tuyệt vời! Mặt hồ này không còn bí mật nào làm khó được cháu nữa!', reward: { gold: 2500, gems: 25, items: { bait_gold: 5 } },
  },
  {
    giver: 'fisher', title: 'Huyền Thoại Đại Ngư Thủ', goal: { type: 'fish', n: 50 },
    intro: ['Sáu vùng nước từ Đầm Sen đến Thác Băng đều có Thần Ngư ngàn năm ẩn náu.', 'Hãy nâng cấp Cần, Máy Quay và Phao Câu rồi câu đủ 50 con cá để lập kỳ tích!'],
    done: '🏆 Cháu đã chính thức trở thành HUYỀN THOẠI HỒ THANH BÌNH!', reward: { gold: 8000, gems: 60, items: { bait_gold: 10 } },
  },
];
