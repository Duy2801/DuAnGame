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
    id: 'fisher', name: 'Ông Năm Câu Cá', emoji: '🎣', tex: 'npc_fisher', panel: 'fishing', panelLabel: '🪱 Ghé Tiệm Mồi Ông Năm',
    lines: [
      'Chào cháu! Mỗi bản đồ đều có khí hậu riêng — Trời Quang, Gió Mạnh, Sương Mù, Mưa Rào và Giông Bão đổi mỗi 4 phút đó!',
      'Trời nổi Gió Mạnh gọi cá Buồm & cá Kiếm; Sương Mù gọi cá ma quái & cá Đêm; còn Giông Bão mở khóa cả cá Bão, Mưa & Gió luôn!',
      'Mở Cẩm Nang Cá [B] rồi bấm nút Hướng Dẫn Thời Tiết hoặc mở Bản Đồ [M] để xem thế giới nào đang mưa bão mà sang săn ngay nha!',
      'Đừng giật cần khi phao mới nhấp thăm dò — chờ báo ❗ đỏ mới giật! Câu không mồi hay quăng quá yếu rất dễ lặng sóng hoặc vướng rác đáy, còn gặp Gió/Bão coi chừng Cá Lớn lao ra CƯỚP MỒI giữa chừng đó!',
      'Nhớ nâng cấp Máy Câu & Phao Câu — kéo cá trong trời Giông Bão cá quẫy dữ nhưng kích thước to và dễ ra Đột Biến lắm!',
    ],
  }),
  stylist: npc({
    id: 'stylist', name: 'Cô Linh Thời Trang', emoji: '👗', tex: 'npc_hatter', panel: 'wardrobe', panelLabel: '👗 Ghé Tiệm Thời Trang',
    lines: [
      'Đi câu cá cũng phải thật phong cách và nổi bật chứ!',
      'Chị đã chuẩn bị sẵn nhiều bộ đồ cần thủ miễn phí trong Tủ Đồ cho em phối thử rồi đó.',
      'Mũ Bucket, Áo Ghile, Áo Mưa Vàng hay Váy Hoa Cúc — thay đồ lúc nào cũng được nha!',
      'Em còn có thể đổi kiểu tóc, màu mắt và lưu 4 bộ phối yêu thích nữa.',
    ],
  }),
  boatman: npc({
    id: 'boatman', name: 'Chú Sáu Lái Đò', emoji: '⛵', tex: 'npc_boatman', panel: 'shipyard', panelLabel: '⛵ Mở Xưởng Đóng & Chọn Thuyền',
    lines: [
      'Đứng sát bất kỳ mép nước hay cầu gỗ nào rồi bấm [V] (hoặc nút ⛵ Hạ Thủy) là chiếc thuyền của cháu tự hạ thủy ngay!',
      'Đứng trên thuyền chèo ra giữa vực sâu câu được cả Thủy Quái Leviathan & quét Radar [R] tìm rương chìm đó.',
      'Muốn đóng Thuyền Rồng, Du Thuyền hay đổi chiếc thuyền đang chạy? Bấm mở Xưởng Thuyền ngay với chú nha!',
    ],
  }),
  fishmonger: npc({
    id: 'fishmonger', name: 'Cô Tư Chợ Cá', emoji: '🐟', tex: 'npc_fishmonger', panel: 'fishmarket', panelLabel: '🐟 Mở Chợ Cá & Định Giá',
    lines: [
      'Cá tươi mới kéo lên mang qua cô cân liền cho được giá cao nhất nha cưng!',
      'Đem cá hiếm tới cô Định Giá — biết đâu phát hiện kích cỡ Vua hay đột biến quý giá gấp mấy lần đó!',
      'Mỗi ngày cô đều có loài Cá Hot thu mua giá cao bất ngờ, nhớ ghé xem bảng giá nha.',
      'Con nào muốn giữ làm kỷ niệm nhớ bấm khóa trước khi cân bán hàng loạt đó.',
    ],
  }),
  gachamaster: npc({
    id: 'gachamaster', name: 'Bác Bảy Kho Báu', emoji: '🎁', tex: 'npc_gachamaster', panel: 'gachashop', panelLabel: '🎁 Mở Quầy Hộp Báu & Đổi Sò',
    lines: [
      'Haha, cần thủ ghé đúng chỗ rồi! Quầy bác đủ Hộp Cần, Hộp Máy Câu, Hộp Phao & Hộp Mồi luôn!',
      'Mở hộp tích lũy Vỏ Sò Đổi Quà — gom đủ Sò là rước thẳng cần SR, SSR, UR hoặc Mỹ Phẩm hiếm!',
      'Hộp càng xịn càng mở khóa bậc hiếm cao — tất cả quay thuần ngẫu nhiên, cần càng VIP càng hiếm đó cháu!',
      'Chúc cháu tay thơm mở phát ra ngay Cần Thần Thoại làm chấn động cả vùng biển!',
    ],
  }),
  enchanter: npc({
    id: 'enchanter', name: 'Pháp Sư Nguyệt Minh', emoji: '🔮', tex: 'npc_enchanter', panel: 'enchantshop', panelLabel: '🔮 Mở Đài Phù Phép Cần Câu',
    lines: [
      'Gió nước giao hòa... Hãy đặt cần câu lên Đài Cổ Ngữ để khắc các dòng chỉ số ngẫu nhiên gia tăng sức mạnh!',
      'Cần càng hiếm càng mở được nhiều dòng chỉ số (tới 5 dòng ở bậc MYTHIC), đồng thời chỉ cần VIP SSR / UR / MYTHIC mới quay ra các chỉ số VIP độc quyền!',
      'Quay ra dòng ngon rồi? Bấm 🔒 Khóa dòng để giữ lại khi đổi chỉ số mới — lưu ý khóa càng nhiều thì phí tài nguyên & yêu cầu cấp cần càng cao!',
      'Mỗi lần quay mới đều cho bạn so sánh Giữ Chỉ Số Cũ hoặc Nhận Chỉ Số Mới, tha hồ nâng cấp cần theo phong cách riêng!',
    ],
  }),
  rodsmith: npc({
    id: 'rodsmith', name: 'Thợ Rèn Tám Búa', emoji: '⚒️', tex: 'npc_rodsmith', panel: 'rodshop', panelLabel: '⚒️ Vào Xưởng Luyện Cần & Sửa Đồ',
    lines: [
      'Leng keng! Cần, máy câu hay phao câu mòn độ bền thì mang ngay qua xưởng chú sửa kẻo gãy mất đồ xịn!',
      'Ở đây chú bán đủ Tinh Thể, Đá Cường Hóa và nhận Cường Hóa Cần tới +10 tăng lực kéo vượt trội.',
      'Cá lớn hay đứt dây làm hao độ bền Cần, Máy và Phao nhanh lắm — nhớ ghé tab Sửa Máy & Phao bảo dưỡng thường xuyên nha!',
      'Chế tác cần bậc cao đòi hỏi nguyên liệu từ nhiều vùng câu, cố gắng sưu tầm đủ rồi mang tới chú rèn cho!',
    ],
  }),
  questkeeper: npc({
    id: 'questkeeper', name: 'Cô Mai Hội Ngư Thủ', emoji: '📜', tex: 'npc_questkeeper', panel: 'quests', panelLabel: '📜 Mở Sổ Nhiệm Vụ Ngư Thủ',
    lines: [
      'Chào cần thủ! Bảng Nhiệm Vụ hôm nay vừa cập nhật nhiều đơn hàng thưởng Vàng, Kim Cương & Mồi hiếm lắm đó!',
      'Hoàn thành chuỗi nhiệm vụ hằng ngày giúp cháu lên cấp vù vù và nhận điểm Hội Ngư Thủ.',
      'Mỗi vùng nước đều có thử thách riêng — nhớ nhận thưởng ngay khi xong để không bỏ lỡ nhé!',
    ],
  }),
  rankmaster: npc({
    id: 'rankmaster', name: 'Trọng Tài Hải Vương', emoji: '🏆', tex: 'npc_rankmaster', panel: 'fishrank', panelLabel: '🏆 Mở Bảng Vinh Danh & Đại Hội',
    lines: [
      'Nghiêm! Bảng Vinh Danh ghi lại những cần thủ đứng đầu về kích cỡ cá kỷ lục và điểm Đại Hội Tuần!',
      'Mỗi tuần đều có giải đấu theo chủ đề — kéo được cá Vua hay Thần Thoại là nhảy vọt lên top ngay!',
      'Nhớ ghé xem thứ hạng của mình thường xuyên để săn danh hiệu và phần thưởng mùa giải nha.',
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
