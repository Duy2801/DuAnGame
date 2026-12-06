import Phaser from 'phaser';
import { ORIGIN_Y } from '../art/avatar';
import { SHEET_FRAME_W } from '../art/chibiRig';
import { NPC_KEY_TO_CHIBI, type ChibiSpriteId } from '../art/chibiSprites';
import { NPC_DEFS } from '../game/config/story';
import { npcQuestState } from '../game/logic/story';
import { useGame } from '../store';
import { bus, worldInfo } from './bus';
import type { MapData } from './map';
import { sfx } from './sfx';
import { T, TILE, isWaterTile } from './textures';
import type { WorldScene } from './WorldScene';

type Dir = 'down' | 'up' | 'left' | 'right';
const DIR_VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const TEXT_FONT = 'system-ui, "Segoe UI", sans-serif';

const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

const FOLK_TEX_TO_CHIBI: Record<string, ChibiSpriteId> = {
  folk_angler: 'm_angler',
  folk_boy: 'm_rainy',
  folk_gent: 'm_casual',
  folk_lady: 'f_lotus',
  folk_girl: 'f_angler',
  folk_farmer: 'm_aloha',
  folk_mage: 'f_cozy',
};

interface ChibiResolution {
  chibiId: ChibiSpriteId;
  sheetKey: string | null;
  staticKey: string | null;
}

function resolveChibiInfo(
  scene: Phaser.Scene,
  texKey: string,
  npcId?: string,
  explicit?: ChibiSpriteId,
): ChibiResolution {
  const byId = npcId ? NPC_KEY_TO_CHIBI[`npc_${npcId}`] : undefined;
  const chibiId: ChibiSpriteId = explicit ?? byId ?? NPC_KEY_TO_CHIBI[texKey] ?? FOLK_TEX_TO_CHIBI[texKey] ?? 'm_casual';
  const sheetKey = scene.textures.exists(`chibi_sheet_${chibiId}`) ? `chibi_sheet_${chibiId}` : null;
  const staticKey = scene.textures.exists(`chibi_${chibiId}`) ? `chibi_${chibiId}` : null;
  return { chibiId, sheetKey, staticKey };
}

type ChibiAnimSuffix = 'idle' | 'walk' | 'reel' | 'idle_up' | 'walk_up';

function resolveFacing(dx: number, dy: number, fallback: Dir): Dir {
  if (Math.hypot(dx, dy) < 0.01) return fallback;
  if (dy < 0 && Math.abs(dy) >= Math.abs(dx) * 0.72) return 'up';
  if (dy > 0 && Math.abs(dy) >= Math.abs(dx) * 0.72) return 'down';
  return dx < 0 ? 'left' : 'right';
}

function playChibiAnim(
  scene: Phaser.Scene,
  s: Phaser.GameObjects.Sprite,
  chibiId: ChibiSpriteId,
  suffix: ChibiAnimSuffix,
) {
  const key = `chibi_anim_${chibiId}_${suffix}`;
  if (scene.anims.exists(key)) {
    s.anims.play(key, true);
    return;
  }
  if (suffix === 'walk_up' || suffix === 'idle_up') {
    const fallback = `chibi_anim_${chibiId}_${suffix === 'walk_up' ? 'walk' : 'idle'}`;
    if (scene.anims.exists(fallback)) s.anims.play(fallback, true);
  }
}

function animateStaticChibiFallback(
  s: Phaser.GameObjects.Sprite,
  baseScale: number,
  time: number,
  seed: number,
  moving: boolean,
  extraTilt = 0,
) {
  if (moving) {
    const phase = (time + seed) * 0.014;
    const hop = Math.abs(Math.sin(phase));
    s.setScale(baseScale * (1 + (0.5 - hop) * 0.06), baseScale * (1 + (hop - 0.5) * 0.08));
    s.setAngle(Math.sin(phase) * 5.2);
    s.setOrigin(0.5, 0.945 + hop * 0.055);
  } else {
    const br = Math.sin((time + seed) * 0.0038);
    s.setScale(baseScale * (1 - br * 0.016), baseScale * (1 + br * 0.024));
    s.setAngle(extraTilt);
    s.setOrigin(0.5, 0.945);
  }
}

/** Tạo bong bóng thoại nhỏ nhắn, mềm mại trên đầu nhân vật */
function showBubble(scene: Phaser.Scene, x: number, y: number, text: string, color = '#f0f9ff') {
  const b = scene.add
    .text(x, y, text, {
      fontFamily: TEXT_FONT,
      fontSize: '4.2px',
      fontStyle: 'bold',
      color,
      backgroundColor: '#071a2cd4',
      padding: { x: 3, y: 1.5 },
      wordWrap: { width: 88, useAdvancedWrap: true },
      align: 'center',
      resolution: 4,
    })
    .setOrigin(0.5, 1)
    .setDepth(99600);
  scene.tweens.add({
    targets: b,
    y: y - 6,
    alpha: { from: 0.96, to: 0 },
    delay: 2000,
    duration: 750,
    onComplete: () => b.destroy(),
  });
  return b;
}

// ============================================================ 1. 3 NPC chính đồng hành xuyên suốt 4 thế giới câu cá

interface MainNpcActConfig {
  radius: number;
  rod?: string;
  lines: string[];
  mapLines: Record<string, string[]>;
}

const MAIN_NPC_ACT: Record<string, MainNpcActConfig> = {
  fisher: {
    radius: 1.5,
    rod: 'rod_wood',
    lines: [
      '🎣 Nắng sớm mặt hồ lấp lánh đẹp quá cháu ơi!',
      '🐟 Nâng cấp Máy Câu & Phao Câu kéo cá khủng sướng tay lắm!',
      '✨ Hồ Thanh Bình có tới 6 vùng nước từ Đầm Sen tới Thác Băng đó!',
      '🪱 Nhớ ghé Tiệm Câu Ông Năm sắm mồi xịn trước khi ra khơi nha!',
    ],
    mapLines: {
      lake: [
        '🎣 Nắng sớm mặt hồ lấp lánh đẹp quá cháu ơi!',
        '🐟 Nâng cấp Máy Câu & Phao Câu kéo cá khủng sướng tay lắm!',
        '✨ Hồ Thanh Bình có tới 6 vùng nước từ Đầm Sen tới Thác Băng đó!',
        '🪱 Nhớ ghé Tiệm Câu Ông Năm sắm mồi xịn trước khi ra khơi nha!',
      ],
      coral_island: [
        '🏝️ Chào mừng tới Quần Đảo San Hô! Tiệm Tiki của ta có đủ mồi biển xịn nha!',
        '🐠 Bãi Biển Hải Đường trong vắt, chèo thuyền ra Xác Tàu Hải Tặc săn cá dữ cực đã!',
        '🐚 Đêm xuống Đền Ngọc Trai phát sáng lung linh, nhớ gắn Phao Sao Biển mà câu!',
        '🌋 Hố Sâu Núi Lửa Biển ngoài kia ẩn giấu Cự Long Dung Nham đó cháu ơi!',
      ],
      lantern_town: [
        '🏮 Phố cổ lên đèn lồng lụa đẹp mê hồn, ghé Tiệm Câu Phố Hội sắm mồi thơm nha!',
        '🎋 Từ Bến Hoa Đăng bờ Nam qua Cầu Đỏ Tây tới Rừng Trúc Sương Mù, cá Koi gấm cắn câu đều tay lắm!',
        '⛩️ Gắn Phao Đèn Lồng thả cần bên Đảo Hoa Sen Cổ Trấn & Cổ Tự Chùa Son săn Phượng Hoàng Ngư nào!',
        '🌕 Đêm trăng rằm ở Sông Ngân Hà Hoa Đăng phía Đông dễ gặp Nguyệt Quang Kỳ Lân lắm đó!',
      ],
      aurora_fjord: [
        '🌌 Cực Quang Bắc Cực rực sáng cả vịnh băng! Ghé Nhà Gỗ Cực Quang sưởi ấm sắm mồi nào!',
        '❄️ Lạnh thế này mà cá hồi băng & cá tuyết pha lê ở Vịnh Cực Quang béo núc luôn cháu!',
        '⛵ Ra mạn Chiến Thuyền Viking hay Vực Sông Băng nhớ chuẩn bị cần xịn + Phao Pha Lê nha!',
        '♨️ Câu lạnh tay thì ghé Suối Nước Nóng Onsen nghỉ chân rồi kéo tiếp mẻ cá thần thoại!',
      ],
      sunset_mirage: [
        '🌅 Mặt biển Đảo Ảo Ảnh phẳng như gương soi mây chiều vàng hồng — tranh thủ khung giờ mở cổng mà câu lớn nhé!',
        '🪞 Bước qua Đại Cầu Chéo ra Cổng Mặt Trời Chìm (V20) dễ gặp cá đột biến Nhật Thực giá ×2.5 lắm cháu ơi!',
        '✨ Nghe đồn lúc Nhật Thực Hoàng Kim, Thần Ngư Hoàng Hôn hay lượn ngay dưới chân Cổng Mặt Trời đó!',
        '🎣 Ghé Tiệm Câu Gương Vàng sắm mồi xịn trước khi hết giờ mở cổng nha!',
      ],
      starfall_abyss: [
        '🌠 Đầm Tinh Vân Sao Băng chỉ mở trong khung giờ đặc biệt — mưa sao băng soi xuống mặt nước đẹp siêu thực luôn!',
        '☄️ Cần xịn + Phao Pha Lê ra Hố Đen Sao Băng (V22) cực dễ trúng đột biến Tinh Vân giá ×2.8 đó cháu!',
        '🌌 Từ Đảo Thiên Hà Trôi (V21) rẽ sang đôi Đảo Sao Rơi ngắm thiên thạch rơi cũng nhiều cá quý lắm!',
        '🎣 Chuẩn bị thật kỹ ở Đài Câu Sao Băng rồi chinh phục Thần Ngư Vũ Trụ nào!',
      ],
    },
  },
  stylist: {
    radius: 1.5,
    lines: [
      '👗 Đi câu cá cũng phải thật phong cách & rạng rỡ nha!',
      '🎀 Ghé Tiệm Thời Trang Cô Linh thử ngay bộ Cần Thủ & Nàng Thơ miễn phí nè~',
      '👒 Mũ Bucket, Áo Mưa Vàng hay Váy Hoa Cúc — bộ nào cũng siêu xinh!',
      '✨ Em có thể lưu tới 4 bộ phối yêu thích để thay nhanh bên bờ hồ đó!',
    ],
    mapLines: {
      lake: [
        '👗 Đi câu cá cũng phải thật phong cách & rạng rỡ nha!',
        '🎀 Ghé Tiệm Thời Trang Cô Linh thử ngay bộ Cần Thủ & Nàng Thơ miễn phí nè~',
        '👒 Mũ Bucket, Áo Mưa Vàng hay Váy Hoa Cúc — bộ nào cũng siêu xinh!',
        '✨ Em có thể lưu tới 4 bộ phối yêu thích để thay nhanh bên bờ hồ đó!',
      ],
      coral_island: [
        '🌺 Chào mừng tới Biệt Thự Resort Cô Linh! Phối đồ biển nhiệt đới siêu xinh nào~',
        '👒 Mũ rơm ruy-băng với váy hoa đi dạo Bãi Biển Hải Đường lên ảnh hết nấc!',
        '🐚 Ghé Biệt Thự Resort Cô Linh đổi bộ Thủy Thủ hoặc Aloha ngắm hoàng hôn Đền Ngọc Trai nè!',
        '✨ Nắng gió Quần Đảo San Hô hợp diện phụ kiện vỏ sò lấp lánh lắm luôn đó!',
      ],
      lantern_town: [
        '👘 Ghé Tiệm Lụa Phố Hội chọn bộ Yukata đi ngắm đèn hoa đăng lung linh nha~',
        '🏮 Ánh đèn lồng vàng đỏ trên Cầu Đỏ & Đảo Hoa Sen chụp ảnh với trang phục lễ hội đẹp mê ly!',
        '🌸 Ghé Tiệm Lụa Phố Hội thử ngay bộ đồ lụa bay bổng dạo bước giữa Rừng Trúc nào!',
        '✨ Đêm hội Cổ Trấn Hoa Đăng mà diện đồ mới thì ai đi ngang cũng phải ngoái nhìn~',
      ],
      aurora_fjord: [
        '❄️ Ghé Tiệm Thời Trang Băng Giá thử bộ áo len cổ lọ & mũ len quả bông ấm áp nào~',
        '🌌 Dưới bầu trời Cực Quang xanh tím, diện đồ đông tone bạc-lam lên hình đỉnh lắm luôn!',
        '🧣 Ghé Tiệm Thời Trang Băng Giá phối ngay set Ngọt Ngào Ngày Đông đi ngắm Suối Onsen nhé!',
        '✨ Trời Bắc Cực tuyết rơi lất phất — mặc thật ấm để câu cá băng hết mình nha em~',
      ],
      sunset_mirage: [
        '🌅 Ánh nắng vàng hồng ở Biển Gương mà diện Bộ Ảo Ảnh Hoàng Hôn thì chụp ảnh lưu niệm đẹp ngất ngây!',
        '✨ Ghé Biệt Thự Hoàng Hôn thử ngay Áo Choàng Hoàng Hôn, Vòng Hào Quang & Cánh Nhật Quang nè~',
        '🪞 Ghé Biệt Thự Hoàng Hôn phối tone cam đào – vàng đồng cho hợp biển gương nhé em!',
        '🌸 Chụp một tấm Polaroid trước Cổng Mặt Trời Chìm chắc chắn là kỷ niệm khó quên luôn đó!',
      ],
      starfall_abyss: [
        '🌠 Đêm Sao Băng tím biếc thế này cực hợp diện Bộ Tinh Vân Sao Băng lấp lánh ánh sao~',
        '💎 Ghé Tiệm Lụa Ngân Hà thử Vương Miện Sao Băng, Dải Lụa Ngân Hà & Sứa Tinh Vân nha em!',
        '✨ Ghé Tiệm Lụa Ngân Hà lên đồ lung linh rồi ra Đảo Thiên Hà Trôi câu cá thần thoại nè!',
        '☄️ Diện trang phục phát sáng bên Hố Đen Pha Lê đảm bảo nổi bật nhất cả đầm tinh vân!',
      ],
    },
  },
  boatman: {
    radius: 1.4,
    lines: [
      '⛵ Đứng sát mép nước bấm [V] hoặc nút Hạ Thủy là chạy thuyền ra khơi ngay!',
      '🛠️ Nói chuyện với chú để mở Xưởng Thuyền đóng & đổi thuyền xịn hơn nhé!',
      '🌊 Chèo thuyền ra các vùng nước lấp lánh ngoài khơi săn đàn cá hiếm (+38%) & cá thần thoại!',
      '🧭 Mặt nước cả 6 vùng thông nhau hết, tha hồ du ngoạn trên thuyền!',
    ],
    mapLines: {
      lake: [
        '⛵ Đứng sát mép nước bấm [V] hoặc nút Hạ Thủy là chạy thuyền ra khơi ngay!',
        '🛠️ Nói chuyện với chú để mở Xưởng Thuyền đóng & đổi thuyền xịn hơn nhé!',
        '🌊 Chèo thuyền ra Đảo Ngọc hay Vịnh San Hô săn cá thần thoại nào!',
        '🧭 Mặt nước cả 6 vùng thông nhau hết, tha hồ du ngoạn trên thuyền!',
      ],
      coral_island: [
        '⛵ Chèo thuyền qua rạn san hô tới Xác Tàu Hải Tặc & Hố Sâu Núi Lửa cực phê luôn!',
        '🏝️ Muốn sang đảo khác cứ lại Bến Phà bấm [E] hoặc mở Bản Đồ [M] dịch chuyển nhé!',
        '🌊 Gió biển Quần Đảo San Hô êm ru, lướt thuyền giữa nước ngọc nhìn thấy cả đàn cá!',
        '🐟 Săn được cá biển quý nhớ mở Kho Cá [B] khóa lại kẻo bán nhầm nha cháu!',
      ],
      lantern_town: [
        '🏮 Chèo thuyền len qua dòng hoa đăng trôi trên đại kênh đào chữ S thơ mộng hết ý luôn!',
        '⛩️ Mặt sông nối liền từ Phố Cổ, Rừng Trúc, Đảo Hoa Sen tới tận Sông Ngân Hà Hoa Đăng đó cháu!',
        '⛵ Bấm [E] ngay Bến Phà Cổ Trấn hoặc [M] để du ngoạn giữa các vùng đất nhé!',
        '🌕 Đêm trăng chèo đò ngắm đèn lồng phản chiếu mặt sông đúng chuẩn tuyệt tác!',
      ],
      aurora_fjord: [
        '⛵ Chèo thuyền rẽ sóng băng qua Chiến Thuyền Viking & Vực Sông Băng cực kỳ sảng khoái!',
        '🌌 Nhìn vệt bọt nước lấp lánh ánh Cực Quang sau đuôi thuyền kìa — đẹp khó tin!',
        '🧭 Muốn về lại Vịnh Thanh Bình hay đổi bản đồ cứ ra Bến Phà bấm [E] hoặc phím [M] nha!',
        '❄️ Chú đã neo sẵn thuyền quanh Bến Băng, Suối Onsen và Vực Băng cho cháu vi vu!',
      ],
      sunset_mirage: [
        '⛵ Chèo thuyền trên Biển Gương Hoàng Hôn như đang lướt giữa bầu trời mây chiều vậy đó cháu!',
        '🌅 Chú neo sẵn thuyền quanh Bến Gương Vàng, Trạm Ngắm Gương Trời và Cổng Mặt Trời Chìm rồi nha!',
        '🧭 Sắp hết giờ mở cổng hoặc muốn về Vịnh Thanh Bình cứ ra Bến Phà phía Bắc bấm [E] nhé!',
        '✨ Nhớ chú ý mấy điểm nước sủi bọt lấp lánh — thả câu trúng đó tỉ lệ đột biến tăng vọt luôn!',
      ],
      starfall_abyss: [
        '⛵ Chèo thuyền giữa Đầm Tinh Vân Sao Băng cảm giác như đang du hành giữa dải ngân hà vậy!',
        '☄️ Nước thông thoáng 360° quanh Đảo Thiên Hà, Đôi Đảo Sao Rơi và cả vòng ngoài Hố Đen Sao Băng!',
        '🧭 Bến Phà phía Đông Đài Thiên Văn luôn sẵn sàng đưa cháu về lại Vịnh Thanh Bình bất cứ lúc nào!',
        '🌠 Tranh thủ từng phút khung giờ Sao Băng để kéo những con cá đột biến Tinh Vân nhé cháu!',
      ],
    },
  },
  fishmonger: {
    radius: 1.0,
    lines: [
      '🐟 Cá tươi mới kéo mang qua Chợ Cá Cô Tư cân liền được giá cao lắm nè!',
      '⚖️ Đem cá hiếm vào định giá — lỡ ra Vua hay Đột Biến là lời gấp mấy lần đó!',
      '💰 Nhớ xem loài Cá Hot trong ngày trước khi xả kho nha cưng!',
      '🔒 Con cá nào muốn giữ làm kỷ niệm nhớ khóa lại kẻo bán nhầm nha!',
    ],
    mapLines: {
      lake: [
        '🐟 Chợ Cá Bờ Nam đây! Kéo cá từ Đảo Ngọc hay Đầm Sương xong ghé cô cân liền nha!',
        '⚖️ Cá Vua hồ Thanh Bình mang qua cô định giá tăng cả thước luôn đó!',
        '💰 Hôm nay cô thu mua giá hời lắm — đầy giỏ thì ghé Chợ Cá xả hàng liền nào!',
      ],
      coral_island: [
        '🐟 Chợ Cá Đảo Cướp Biển đây! Cá rạn san hô tươi rói bán được cả núi vàng!',
        '⚖️ Cá biển sâu vùng Núi Lửa đem qua cô định giá dễ nổ đột biến cực hiếm!',
        '🐚 Gom đủ vàng từ cá biển rồi sắm thêm mồi xịn săn Cự Long Dung Nham nha!',
      ],
      lantern_town: [
        '🐟 Chợ Cá Phố Cổ mở đèn suốt đêm! Cá Koi gấm & cá sông Hoa Đăng giá cực thơm!',
        '⚖️ Ghé quầy cô cân bán cá rồi đi dạo phố đèn lồng nhẹ cả giỏ nha cưng!',
      ],
      aurora_fjord: [
        '🐟 Chợ Cá Cực Quang ngay bên Suối Onsen! Cá hồi băng tươi lạnh giữ nguyên giá đỉnh!',
        '⚖️ Kéo cá ở Sông Băng xong ghé cô sưởi ấm rồi định giá cá khủng luôn nha!',
      ],
      sunset_mirage: [
        '🐟 Chợ Cá Biển Gương thu mua tận nơi mọi loài cá đột biến Nhật Thực giá ×2.5!',
        '⚖️ Tranh thủ khung giờ mở cổng, đầy giỏ cứ ghé quầy cô bên Đảo Vầng Dương bán liền!',
      ],
      starfall_abyss: [
        '🐟 Chợ Cá Sao Băng tại Đảo Sao Rơi Đông! Cá đột biến Tinh Vân giá cao ngất ngưởng!',
        '⚖️ Đừng để đầy giỏ giữa cơn mưa sao băng — ghé cô cân cá nhanh rồi câu tiếp nào!',
      ],
    },
  },
  gachamaster: {
    radius: 1.0,
    lines: [
      '🎁 Quầy Hộp Báu & Đổi Sò bên Vịnh San Hô mở cửa rồi đây — thử vận may ngay nào!',
      '🐚 Mở hộp gom Sò Biển đổi thẳng Cần, Máy Câu & Phao siêu hiếm khỏi lo xui!',
      '✨ Hôm nay gió biển mát lành, tay cháu có vẻ cực kỳ thơm để mở Hộp Thần Thoại đó!',
      '🏴‍☠️ Kho báu biển cả chờ cần thủ bản lĩnh — ghé quầy bác Bảy xem hộp mới nha!',
    ],
    mapLines: {
      lake: [
        '🎁 Quầy Hộp Báu bên Vịnh San Hô! Mở Hộp Cần, Máy Câu & Phao đổi đời ngay hôm nay!',
        '🐚 Gom Sò Biển từ các hộp báu rồi ghé bác Bảy đổi trang bị cực phẩm nha cháu!',
        '✨ Gần Hải Đăng San Hô nắng vàng rực rỡ — đứng đây mở hộp hên lắm đó!',
      ],
    },
  },
  enchanter: {
    radius: 1.0,
    lines: [
      '🔮 Ánh đom đóm Đầm Sương tụ linh khí... Hãy mang cần câu tới Đài Phù Phép!',
      '✨ Cần phẩm cao mở tới 5 dòng chỉ số & chỉ số VIP độc quyền cực hiếm!',
      '🔒 Quay ra dòng đẹp? Nhớ khóa lại trước khi đổi chỉ số mới nhé!',
      '🌙 Lắng nghe nhịp nước... Phù phép đúng dòng sẽ đổi vận cả buổi đi câu.',
    ],
    mapLines: {
      lake: [
        '🔮 Giữa Đầm Sương Đom Đóm linh thiêng, Đài Phù Phép đang chờ khắc chỉ số cho cần của cháu!',
        '👑 Cần SSR, UR & MYTHIC có thể thức tỉnh chỉ số VIP Đột Biến, Kéo Đôi và Thần Ngư!',
        '🌙 Linh khí đầm sương mạnh nhất khi màn đêm buông xuống...',
      ],
    },
  },
  rodsmith: {
    radius: 1.0,
    rod: 'rod_carbon',
    lines: [
      '⚒️ Xưởng Luyện Cần bên Thác Băng! Rèn cần nóng hổi rồi tôi bằng nước băng cực bền!',
      '🔧 Độ bền Cần, Máy Câu hay Phao xuống thấp rồi? Vào tab Sửa Đồ bảo dưỡng kẻo gãy nha!',
      '🔥 Cường hóa cần lên +10 cộng thêm lực kéo và may mắn cực đã tay!',
      '💎 Đá Cường Hóa & Vật Liệu rèn cần chú bày sẵn trong xưởng, cứ ghé chọn thoải mái!',
    ],
    mapLines: {
      lake: [
        '⚒️ Nước Thác Băng tôi thép làm cần câu dẻo dai vô đối! Ghé xưởng Tám Búa nào!',
        '🔧 Nhớ kiểm tra độ bền Cần, Máy & Phao trước khi săn Boss kẻo đứt gãy uổng lắm cháu!',
        '🔥 Đủ nguyên liệu rồi thì đem vào lò rèn nâng cấp cần lên bậc cao hơn đi nào!',
      ],
    },
  },
  questkeeper: {
    radius: 1.0,
    lines: [
      '📜 Bảng Nhiệm Vụ có đơn hàng mới! Hoàn thành nhận Vàng, Kim Cương & Mồi xịn liền tay!',
      '🎯 Nhớ ghé Cô Mai điểm danh và nhận nhiệm vụ hằng ngày trước khi thả cần nhé!',
      '⭐ Mọi kỷ lục câu cá đều được ghi vào Sổ Hội Ngư Thủ — cố lên nào!',
    ],
    mapLines: {
      lake: [
        '📜 Đầu lối xuống Đầm Sen là Bảng Nhiệm Vụ Hội Ngư Thủ! Ghé xem mục tiêu hôm nay nào!',
        '🎯 Hoàn thành chuỗi nhiệm vụ Vịnh Thanh Bình nhận thưởng Kim Cương cực hậu hĩnh!',
      ],
      coral_island: [
        '📜 Bảng Nhiệm Vụ San Hô ngay Vành Đai Núi Lửa! Săn cá biển hoàn thành đơn nhận thưởng lớn!',
      ],
      lantern_town: [
        '📜 Giữa Rừng Trúc Sương Mù thanh tịnh — ghé Cô Mai nhận nhiệm vụ Cổ Trấn Hoa Đăng nhé!',
      ],
      aurora_fjord: [
        '📜 Bảng Nhiệm Vụ Bắc Cực ngay Vịnh Viking! Chinh phục cá băng nhận thưởng hậu hĩnh!',
      ],
      sunset_mirage: [
        '📜 Tranh thủ giờ vàng Hoàng Hôn hoàn thành nhiệm vụ săn cá Biển Gương nào!',
      ],
      starfall_abyss: [
        '📜 Đảo Sao Rơi Tây có Bảng Nhiệm Vụ Tinh Vân! Hoàn thành nhận thưởng quý hiếm nhé!',
      ],
    },
  },
  rankmaster: {
    radius: 1.0,
    lines: [
      '🏆 Bảng Vinh Danh cập nhật liên tục! Xem ai đang giữ kỷ lục cá lớn nhất hôm nay nào!',
      '👑 Tham gia Đại Hội Câu Cá Tuần để tranh danh hiệu Ngư Vương & rương thưởng độc quyền!',
      '📊 Kéo được cá Vua hay Thần Thoại là điểm xếp hạng tăng vọt ngay lập tức!',
    ],
    mapLines: {
      lake: [
        '🏆 Bảng Vinh Danh Quảng Trường Thanh Bình! Ghi danh tên cháu lên top đầu đi nào!',
        '👑 Đại Hội Tuần đang diễn ra sôi nổi — ghé kiểm tra thứ hạng ngay nha!',
      ],
      coral_island: [
        '🏆 Đền Ngọc Trai Viễn Đông tôn vinh những huyền thoại biển cả Quần Đảo San Hô!',
      ],
      lantern_town: [
        '🏆 Cổ Tự Chùa Son bờ Bắc ghi danh các bậc thầy câu cá Cổ Trấn Hoa Đăng!',
      ],
      aurora_fjord: [
        '🏆 Lầu Vinh Danh bên Vòm Băng Cực Bắc — chỉ cần thủ bản lĩnh mới khắc tên tại đây!',
      ],
      sunset_mirage: [
        '🏆 Đền Vinh Danh trên Đảo Vầng Dương lưu giữ kỷ lục những mẻ cá Hoàng Hôn hiếm nhất!',
      ],
      starfall_abyss: [
        '🏆 Điện Vinh Danh giữa Đảo Thiên Hà Trôi — ghi dấu huyền thoại mùa mưa sao băng!',
      ],
    },
  },
};

export class StoryNpcActor {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  nameLabel: Phaser.GameObjects.Text;
  marker: Phaser.GameObjects.Text;
  bubble?: Phaser.GameObjects.Text;
  heldImg?: Phaser.GameObjects.Image;
  readonly homeX: number;
  readonly homeY: number;
  readonly fixedTalk: boolean;
  readonly it: { x: number; y: number; r: number; label: () => string | null; run: () => void };
  private tx: number;
  private ty: number;
  private moving = false;
  private facing: Dir = 'down';
  private nextMoveAt = 0;
  private nextActAt = 0;
  private readonly chibiId: ChibiSpriteId;
  private readonly hasSheet: boolean;
  private readonly isChibi: boolean;
  private readonly chibiScale = 0.142 * (192 / SHEET_FRAME_W);
  private readonly staticScale = 0.071;
  private readonly seed = Math.random() * 1000;

  constructor(private scene: WorldScene, public id: string, nx: number, ny: number, talk?: [number, number]) {
    const def = NPC_DEFS[id] ?? NPC_DEFS.fisher;
    const x = nx * T;
    const y = ny * T;
    this.homeX = x;
    this.homeY = y;
    this.tx = x;
    this.ty = y;
    this.fixedTalk = !!talk;

    const info = resolveChibiInfo(scene, def.tex, id);
    this.chibiId = info.chibiId;
    this.hasSheet = !!info.sheetKey;
    this.isChibi = !!(info.sheetKey || info.staticKey);

    if (info.sheetKey) {
      this.sprite = scene.add
        .sprite(x, y, info.sheetKey, 'idle_0')
        .setOrigin(0.5, 0.945)
        .setScale(this.chibiScale)
        .setDepth(y);
      playChibiAnim(scene, this.sprite, this.chibiId, 'idle');
      this.shadow = scene.textures.exists('soft_shadow')
        ? scene.add.image(x, y + 1, 'soft_shadow').setDisplaySize(23, 7.5).setAlpha(0.75).setDepth(y - 1)
        : scene.add.image(x, y + 1, 'shadow').setScale(1.18).setDepth(y - 1);
    } else if (info.staticKey) {
      this.sprite = scene.add.sprite(x, y, info.staticKey).setOrigin(0.5, 0.945).setScale(this.staticScale).setDepth(y);
      this.shadow = scene.textures.exists('soft_shadow')
        ? scene.add.image(x, y + 1, 'soft_shadow').setDisplaySize(23, 7.5).setAlpha(0.75).setDepth(y - 1)
        : scene.add.image(x, y + 1, 'shadow').setScale(1.18).setDepth(y - 1);
    } else {
      this.sprite = scene.add.sprite(x, y, def.tex, 'down_0').setOrigin(0.5, ORIGIN_Y).setDepth(y + 8);
      this.shadow = scene.add.image(x, y + 7, 'shadow').setDepth(y + 7);
    }

    this.nameLabel = scene.add
      .text(x, this.isChibi ? y - 35 : y - 19, def.name, {
        fontFamily: TEXT_FONT,
        fontSize: '4.8px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#071726',
        strokeThickness: 1.6,
        resolution: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(99000);
    this.marker = scene.add
      .text(x, this.isChibi ? y - 42 : y - 26, '❗', {
        fontFamily: TEXT_FONT,
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffd23a',
        stroke: '#1a1208',
        strokeThickness: 2,
        resolution: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(99001)
      .setVisible(false);

    const cfg = MAIN_NPC_ACT[id];
    if (cfg?.rod) {
      this.heldImg = scene.add
        .image(x + (this.isChibi ? 6.6 : 4), this.isChibi ? y - 9.6 : y - 1, `rodtex_${cfg.rod}`)
        .setOrigin(0.15, 0.85)
        .setScale(this.isChibi ? 0.86 : 0.76)
        .setDepth((this.isChibi ? y : y + 8) + 0.3);
    }

    const [ix, iy] = talk ?? [nx, ny + 0.5];
    this.it = {
      x: ix * T,
      y: iy * T,
      r: 22,
      label: () => {
        const st = npcQuestState(useGame.getState().game, id);
        return st === 'offer' ? `❗ Nói chuyện · ${def.name}` : st === 'done' ? `❓ Trả nhiệm vụ · ${def.name}` : `💬 ${def.name}`;
      },
      run: () => {
        sfx.open();
        bus.emit('dialog', id);
      },
    };
    this.nextMoveAt = 1200 + Math.random() * 2000;
    this.nextActAt = 2800 + Math.random() * 4200;
  }

  update(time: number, delta: number) {
    const def = NPC_DEFS[this.id] ?? NPC_DEFS.fisher;
    const cfg = MAIN_NPC_ACT[this.id];
    const s = this.sprite;
    const p = this.scene.player;
    const distP = Math.hypot(p.x - s.x, p.y - s.y);

    if (distP < 28 && !this.fixedTalk) {
      if (this.moving) {
        this.moving = false;
        if (!this.isChibi) s.anims.stop();
      }
      const dx = p.x - s.x;
      const dy = p.y - s.y;
      this.facing = resolveFacing(dx, dy, this.facing);
      if (this.isChibi) {
        if (this.facing === 'up') s.setFlipX(false);
        else if (Math.abs(dx) > 2) s.setFlipX(dx < 0);
      } else {
        const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
        s.setFlipX(this.facing === 'left').setFrame(`${ad}_0`);
      }
    } else if (this.moving) {
      const dx = this.tx - s.x;
      const dy = this.ty - s.y;
      const d = Math.hypot(dx, dy);
      const step = (24 * delta) / 1000;
      const nx = s.x + (dx / (d || 1)) * Math.min(d, step);
      const ny = s.y + (dy / (d || 1)) * Math.min(d, step);
      if (d <= step || !this.scene.canWalkAt(nx, ny)) {
        if (d <= step) {
          s.x = this.tx;
          s.y = this.ty;
        }
        this.moving = false;
        if (!this.isChibi) {
          s.anims.stop();
          const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
          s.setFrame(`${ad}_0`);
        }
        this.nextMoveAt = time + 2200 + Math.random() * 3200;
      } else {
        s.x = nx;
        s.y = ny;
        this.facing = resolveFacing(dx, dy, this.facing);
        if (this.isChibi) {
          if (this.facing === 'up') s.setFlipX(false);
          else if (Math.abs(dx) > 0.5) s.setFlipX(dx < 0);
        } else {
          const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
          s.setFlipX(this.facing === 'left');
          s.anims.play(`${def.tex}_walk_${ad}`, true);
        }
      }
    } else if (time > this.nextMoveAt) {
      const r = (cfg?.radius ?? 1.4) * T;
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2;
        const d = (0.3 + Math.random() * 0.7) * r;
        const nx = this.homeX + Math.cos(a) * d;
        const ny = this.homeY + Math.sin(a) * d;
        if (this.scene.canWalkAt(nx, ny)) {
          this.tx = nx;
          this.ty = ny;
          this.moving = true;
          break;
        }
      }
      if (!this.moving) this.nextMoveAt = time + 2200;
    }

    if (this.hasSheet) {
      const isUp = this.facing === 'up';
      if (isUp) s.setFlipX(false);
      playChibiAnim(this.scene, s, this.chibiId, this.moving ? (isUp ? 'walk_up' : 'walk') : isUp ? 'idle_up' : 'idle');
      s.setScale(this.chibiScale).setOrigin(0.5, 0.945).setAngle(0);
    } else if (this.isChibi) {
      animateStaticChibiFallback(s, this.staticScale, time, this.seed, this.moving);
    }

    const bob = this.moving ? 0 : Math.sin(time / 300 + this.homeX) * 0.4;
    const feet = this.isChibi ? s.y : s.y + 8;
    s.setDepth(feet);
    this.shadow.setPosition(s.x, this.isChibi ? s.y + 1 : feet - 1).setDepth(feet - 1);
    this.nameLabel.setPosition(s.x, (this.isChibi ? s.y - 35 : s.y - 19) + bob);
    this.marker.setPosition(s.x, (this.isChibi ? s.y - 42 : s.y - 26) + Math.sin(time / 180) * 1.4);
    if (!this.fixedTalk) {
      this.it.x = s.x;
      this.it.y = this.isChibi ? s.y - 2 : s.y + 5;
    }

    if (this.heldImg) {
      const left = this.isChibi ? s.flipX : this.facing === 'left';
      const up = this.facing === 'up';
      const handSway = this.moving ? Math.sin((time + this.seed) / 100) * 0.45 : bob;
      this.heldImg
        .setOrigin(left ? 0.85 : 0.15, 0.85)
        .setPosition(
          s.x + (this.isChibi ? (up ? 4.5 : left ? -6.6 : 6.6) : left ? -4 : 5),
          (this.isChibi ? s.y - 9.6 : s.y - 2) + handSway,
        )
        .setFlipX(!up && left)
        .setRotation(this.isChibi ? (up ? -0.16 : left ? -0.08 : 0.08) : left ? -0.28 : -0.24)
        .setDepth(up ? feet - 0.5 : feet + 0.3);
    }

    const bubbleY = this.isChibi ? s.y - 45 : s.y - 25;
    if (time > this.nextActAt) {
      this.nextActAt = time + 12000 + Math.random() * 12000;
      const mapKey: string = worldInfo.map;
      const lines = cfg?.mapLines?.[mapKey] ?? cfg?.lines;
      if (distP < 110 && lines?.length) {
        this.bubble?.destroy();
        this.bubble = showBubble(this.scene, s.x, bubbleY, pick(lines));
      }
    } else if (this.bubble?.active) {
      this.bubble.setPosition(s.x, bubbleY);
    }
  }
}

// ============================================================ 2. Cần thủ & Du khách thư giãn quanh 6 vùng câu

export type FolkRole = 'stroll' | 'angler';

interface FolkSpec {
  name: string;
  tex: string;
  chibi?: ChibiSpriteId;
  role: FolkRole;
  waypoints: [number, number][];
  wander?: number;
  speed?: number;
  rod?: string;
  bobber?: string;
  pet?: string;
  waterAt?: [number, number];
  lines: string[];
}

export class FolkActor {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  nameTag: Phaser.GameObjects.Text;
  petSprite?: Phaser.GameObjects.Sprite;
  petShadow?: Phaser.GameObjects.Image;
  heldImg?: Phaser.GameObjects.Image;
  fishLine?: Phaser.GameObjects.Graphics;
  bobber?: Phaser.GameObjects.Image;
  ripple?: Phaser.GameObjects.Image;
  bubble?: Phaser.GameObjects.Text;
  readonly it: { x: number; y: number; r: number; label: () => string | null; run: () => void };

  private wpIdx = 0;
  private tx: number;
  private ty: number;
  private moving = false;
  private facing: Dir = 'down';
  private pauseUntil = 0;
  private nextActAt = 0;
  private swingAt = -9999;
  private seed = Math.random() * 1000;
  private fishingCast = false;
  private readonly chibiId: ChibiSpriteId;
  private readonly hasSheet: boolean;
  private readonly isChibi: boolean;
  private readonly chibiScale = 0.136 * (192 / SHEET_FRAME_W);
  private readonly staticScale = 0.068;

  constructor(private scene: WorldScene, public spec: FolkSpec) {
    const start = this.safeTile(spec.waypoints[0]);
    const x = start[0] * T + 8;
    const y = start[1] * T + 8;
    this.tx = x;
    this.ty = y;

    const info = resolveChibiInfo(scene, spec.tex, undefined, spec.chibi);
    this.chibiId = info.chibiId;
    this.hasSheet = !!info.sheetKey;
    this.isChibi = !!(info.sheetKey || info.staticKey);

    if (info.sheetKey) {
      this.sprite = scene.add
        .sprite(x, y, info.sheetKey, 'idle_0')
        .setOrigin(0.5, 0.945)
        .setScale(this.chibiScale)
        .setDepth(y);
      playChibiAnim(scene, this.sprite, this.chibiId, 'idle');
      this.shadow = scene.textures.exists('soft_shadow')
        ? scene.add.image(x, y + 1, 'soft_shadow').setDisplaySize(22, 7).setAlpha(0.72).setDepth(y - 1)
        : scene.add.image(x, y + 1, 'shadow').setScale(1.12).setDepth(y - 1);
    } else if (info.staticKey) {
      this.sprite = scene.add.sprite(x, y, info.staticKey).setOrigin(0.5, 0.945).setScale(this.staticScale).setDepth(y);
      this.shadow = scene.textures.exists('soft_shadow')
        ? scene.add.image(x, y + 1, 'soft_shadow').setDisplaySize(22, 7).setAlpha(0.72).setDepth(y - 1)
        : scene.add.image(x, y + 1, 'shadow').setScale(1.12).setDepth(y - 1);
    } else {
      this.sprite = scene.add.sprite(x, y, spec.tex, 'down_0').setOrigin(0.5, ORIGIN_Y).setDepth(y + 8);
      this.shadow = scene.add.image(x, y + 7, 'shadow').setDepth(y + 7);
    }

    this.nameTag = scene.add
      .text(x, this.isChibi ? y - 35 : y - 19, spec.name, {
        fontFamily: TEXT_FONT,
        fontSize: '4.4px',
        fontStyle: 'bold',
        color: '#bae6fd',
        stroke: '#071726',
        strokeThickness: 1.5,
        resolution: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(98900);

    if (spec.pet && scene.textures.exists(spec.pet)) {
      const py = this.isChibi ? y - 2 : y + 4;
      this.petSprite = scene.add.sprite(x - 10, py, spec.pet, '0').play(`${spec.pet}_move`);
      this.petShadow = scene.add.image(x - 10, py + 6, 'shadow').setScale(0.7);
    }
    if (spec.rod) {
      this.heldImg = scene.add
        .image(x + (this.isChibi ? 6.4 : 4), this.isChibi ? y - 9.4 : y - 1, `rodtex_${spec.rod}`)
        .setOrigin(0.15, 0.85)
        .setScale(this.isChibi ? 0.82 : 0.74);
    }
    if (spec.role === 'angler') {
      const bobTex = spec.bobber && scene.textures.exists(`bobber_${spec.bobber}`) ? `bobber_${spec.bobber}` : 'bobber';
      this.fishLine = scene.add.graphics().setDepth(98950);
      this.bobber = scene.add.image(x, y, bobTex).setScale(0.78).setDepth(98951).setVisible(false);
      this.ripple = scene.add.image(x, y, 'ripple').setAlpha(0.7).setDepth(y - 2).setVisible(false);
      scene.tweens.add({ targets: this.ripple, scale: { from: 0.45, to: 1.35 }, alpha: { from: 0.78, to: 0 }, duration: 1450, repeat: -1 });
      // Bắt đầu thả câu ngay tại mốc đầu tiên cho thế giới sinh động từ giây đầu tiên!
      if (spec.waterAt) {
        this.faceWater();
        this.fishingCast = true;
        this.pauseUntil = 5000 + Math.random() * 6000;
      }
    }

    this.it = {
      x,
      y: y + 4,
      r: 16,
      label: () => `💬 Trò chuyện · ${spec.name}`,
      run: () => this.greetPlayer(),
    };

    if (!this.fishingCast) this.pauseUntil = 600 + Math.random() * 1400;
    this.nextActAt = 2400 + Math.random() * 4800;
  }

  private safeTile([wx, wy]: [number, number]): [number, number] {
    if (this.scene.canWalkAt(wx * T + 8, wy * T + 8)) return [wx, wy];
    for (let r = 1; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          if (this.scene.canWalkAt((wx + dx) * T + 8, (wy + dy) * T + 8)) return [wx + dx, wy + dy];
        }
      }
    }
    return [wx, wy];
  }

  private faceWater() {
    if (!this.spec.waterAt) return;
    const s = this.sprite;
    const wx = this.spec.waterAt[0] * T + 8;
    const wy = this.spec.waterAt[1] * T + 8;
    const dx = wx - s.x;
    const dy = wy - s.y;
    this.facing = resolveFacing(dx, dy, this.facing);
    if (this.isChibi) {
      if (this.facing === 'up') s.setFlipX(false);
      else if (Math.abs(dx) > 2) s.setFlipX(dx < 0);
      else s.setFlipX(this.facing === 'left');
    } else {
      const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
      s.setFlipX(this.facing === 'left').setFrame(`${ad}_0`);
    }
  }

  private greetPlayer() {
    const s = this.sprite;
    const p = this.scene.player;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    this.facing = resolveFacing(dx, dy, this.facing);
    this.moving = false;
    this.fishingCast = false;
    if (this.isChibi) {
      if (this.facing === 'up') s.setFlipX(false);
      else if (Math.abs(dx) > 2) s.setFlipX(dx < 0);
    } else {
      const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
      s.anims.stop();
      s.setFlipX(this.facing === 'left').setFrame(`${ad}_0`);
    }
    this.pauseUntil = this.scene.time.now + 3200;
    const line = pick(this.spec.lines);
    this.say(line);
    sfx.open();
    useGame.getState().toast(`💬 ${this.spec.name}: "${line}"`);
  }

  private say(text: string, color = '#fffbe8') {
    this.bubble?.destroy();
    this.bubble = showBubble(this.scene, this.sprite.x, this.isChibi ? this.sprite.y - 45 : this.sprite.y - 25, text, color);
  }

  update(time: number, delta: number) {
    const s = this.sprite;
    const p = this.scene.player;
    const distP = Math.hypot(p.x - s.x, p.y - s.y);
    const sp = this.spec.speed ?? 26;

    if (this.moving) {
      const dx = this.tx - s.x;
      const dy = this.ty - s.y;
      const d = Math.hypot(dx, dy);
      const step = (sp * delta) / 1000;
      const nx = s.x + (dx / (d || 1)) * Math.min(d, step);
      const ny = s.y + (dy / (d || 1)) * Math.min(d, step);
      if (d <= step || !this.scene.canWalkAt(nx, ny)) {
        if (d <= step) {
          s.x = this.tx;
          s.y = this.ty;
        }
        this.moving = false;
        if (!this.isChibi) s.anims.stop();
        this.onArrive(time);
      } else {
        s.x = nx;
        s.y = ny;
        this.facing = resolveFacing(dx, dy, this.facing);
        if (this.isChibi) {
          if (this.facing === 'up') s.setFlipX(false);
          else if (Math.abs(dx) > 0.5) s.setFlipX(dx < 0);
        } else {
          const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
          s.setFlipX(this.facing === 'left');
          s.anims.play(`${this.spec.tex}_walk_${ad}`, true);
        }
      }
    } else if (time > this.pauseUntil) {
      this.pickNextTarget(time);
    }

    if (time > this.nextActAt) {
      this.nextActAt = time + 4800 + Math.random() * 6200;
      this.performActivity(time, distP);
    }

    const tSwing = (time - this.swingAt) / 360;
    const tug = tSwing >= 0 && tSwing < 1 ? Math.sin(tSwing * Math.PI) * 0.42 : 0;

    if (this.hasSheet) {
      const isUp = this.facing === 'up';
      if (isUp) s.setFlipX(false);
      const animKind: ChibiAnimSuffix = this.moving
        ? isUp
          ? 'walk_up'
          : 'walk'
        : this.fishingCast && tug > 0.04
          ? 'reel'
          : isUp
            ? 'idle_up'
            : 'idle';
      playChibiAnim(this.scene, s, this.chibiId, animKind);
      s.setScale(this.chibiScale).setOrigin(0.5, 0.945).setAngle(0);
    } else if (this.isChibi) {
      const tugTilt = this.fishingCast && tug > 0 ? (s.flipX ? 5 : -5) * (tug / 0.42) : 0;
      animateStaticChibiFallback(s, this.staticScale, time, this.seed, this.moving, tugTilt);
    }

    const feet = this.isChibi ? s.y : s.y + 8;
    s.setDepth(feet);
    this.shadow.setPosition(s.x, this.isChibi ? s.y + 1 : feet - 1).setDepth(feet - 1);
    this.nameTag.setPosition(s.x, this.isChibi ? s.y - 35 : s.y - 19);
    this.it.x = s.x;
    this.it.y = this.isChibi ? s.y - 2 : s.y + 4;
    if (this.bubble?.active) this.bubble.setPosition(s.x, this.isChibi ? s.y - 45 : s.y - 25);

    if (this.petSprite && this.petShadow) {
      const [fx, fy] = DIR_VEC[this.facing];
      const ptx = s.x - fx * 12 - (fy !== 0 ? 8 : 0);
      const pty = (this.isChibi ? s.y - 2 : s.y + 4) - fy * 9;
      const k = Math.min(1, delta * 0.006);
      const pdx = ptx - this.petSprite.x;
      this.petSprite.x += pdx * k;
      this.petSprite.y += (pty - this.petSprite.y) * k;
      if (Math.abs(pdx) > 0.8) this.petSprite.setFlipX(pdx < 0);
      this.petSprite.setDepth(this.petSprite.y + 6);
      this.petShadow.setPosition(this.petSprite.x, this.petSprite.y + 6).setDepth(this.petSprite.y + 5);
    }

    let rodTipX = this.isChibi
      ? s.x + (s.flipX ? -18 : 18)
      : s.x + (this.facing === 'left' ? -11 : this.facing === 'right' ? 11 : 6);
    let rodTipY = this.isChibi ? s.y - 23 : s.y - 10;

    if (this.heldImg) {
      const left = this.isChibi ? s.flipX : this.facing === 'left';
      const up = this.facing === 'up';
      const bobY = this.moving ? Math.sin((time + this.seed) / 100) * 0.45 : Math.sin((time + this.seed) / 420) * 0.25;

      if (this.isChibi) {
        const hx = s.x + (up ? 4.4 : left ? -6.4 : 6.4);
        const hy = s.y - 9.4 + bobY;
        const originX = !up && left ? 0.85 : 0.15;
        let rot = up ? -0.16 : left ? -0.08 : 0.08;
        if (this.fishingCast) rot = (up ? -0.1 : left ? -0.02 : 0.02) + (left ? -tug : tug);
        this.heldImg
          .setOrigin(originX, 0.85)
          .setPosition(hx, hy)
          .setFlipX(!up && left)
          .setRotation(rot)
          .setDepth(up ? feet - 0.5 : feet + 0.3);
        const localTipX = !up && left ? -14.2 : 14.2;
        const localTipY = -14.2;
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);
        rodTipX = hx + localTipX * cosR - localTipY * sinR;
        rodTipY = hy + localTipX * sinR + localTipY * cosR;
      } else {
        const hx = s.x + (left ? -3.5 : this.facing === 'right' ? 3.5 : 5.2);
        const hy = s.y - (up ? 3 : 2) + bobY;
        const originX = left ? 0.85 : 0.15;
        let rot = left ? -0.3 : -0.24;
        if (this.fishingCast) rot = (left ? 0.22 : -0.22) + (left ? -tug : tug);

        this.heldImg
          .setOrigin(originX, 0.85)
          .setPosition(hx, hy)
          .setFlipX(left)
          .setRotation(rot)
          .setDepth(up ? feet - 0.5 : feet + 0.3);
      }
    }

    if (this.fishLine && this.bobber && this.ripple) {
      if (this.fishingCast && !this.moving && this.spec.waterAt) {
        const wx = this.spec.waterAt[0] * T + 8;
        const wy = this.spec.waterAt[1] * T + 8 + Math.sin((time + this.seed) / 280) * 1.1;
        this.bobber.setVisible(true).setPosition(wx, wy);
        this.ripple.setVisible(true).setPosition(wx, this.spec.waterAt[1] * T + 10);
        const hx = rodTipX;
        const hy = rodTipY;
        const sag = 5.5 + Math.sin((time + this.seed) / 360) * 1.1;
        this.fishLine.clear().lineStyle(0.6, 0xf0f8ff, 0.82);
        this.fishLine.beginPath();
        this.fishLine.moveTo(hx, hy);
        for (let i = 1; i <= 6; i++) {
          const k = i / 6;
          this.fishLine.lineTo(hx + (wx - hx) * k, hy + (wy - 3 - hy) * k + Math.sin(k * Math.PI) * sag);
        }
        this.fishLine.strokePath();
      } else {
        this.fishLine.clear();
        this.bobber.setVisible(false);
        this.ripple.setVisible(false);
      }
    }
  }

  private pickNextTarget(time: number) {
    this.fishingCast = false;
    const wps = this.spec.waypoints;
    this.wpIdx = (this.wpIdx + 1) % wps.length;
    const [bx, by] = wps[this.wpIdx];
    const w = this.spec.wander ?? 0.4;
    for (let k = 0; k < 8; k++) {
      const nx = (bx + (Math.random() - 0.5) * 2 * w) * T + 8;
      const ny = (by + (Math.random() - 0.5) * 2 * w) * T + 8;
      if (this.scene.canWalkAt(nx, ny)) {
        this.tx = nx;
        this.ty = ny;
        this.moving = true;
        return;
      }
    }
    this.pauseUntil = time + 1600;
  }

  private onArrive(time: number) {
    const s = this.sprite;
    if (this.spec.role === 'angler' && this.spec.waterAt && this.wpIdx === 0) {
      this.faceWater();
      this.fishingCast = true;
      this.swingAt = time;
      this.pauseUntil = time + 7500 + Math.random() * 6500;
      return;
    }
    if (!this.isChibi) {
      const ad = this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
      s.setFlipX(this.facing === 'left').setFrame(`${ad}_0`);
    }
    this.pauseUntil = time + 2000 + Math.random() * 2800;
  }

  private performActivity(time: number, distP: number) {
    if (distP > 260) return;
    const s = this.sprite;
    if (this.spec.role === 'angler' && this.fishingCast && this.spec.waterAt) {
      this.swingAt = time;
      const wx = this.spec.waterAt[0] * T + 8;
      const wy = this.spec.waterAt[1] * T + 8;
      if (Math.random() < 0.52) {
        const fishEmoji = pick(['🐟', '🐠', '🎏', '🐡', '🦐']);
        const fish = this.scene.add.text(wx, wy, fishEmoji, { fontSize: '10px', resolution: 4 }).setOrigin(0.5).setDepth(99500);
        const targetY = this.isChibi ? s.y - 23 : s.y - 10;
        this.scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 600,
          onUpdate: (tw) => {
            const k = tw.getValue() ?? 0;
            fish
              .setPosition(wx + (s.x - wx) * k, wy + (targetY - wy) * k - Math.sin(k * Math.PI) * 22)
              .setAngle(k * 360);
          },
          onComplete: () => fish.destroy(),
        });
        this.say(pick(['🎣 Dính hàng rồi!', `✨ Lên được ${fishEmoji} tươi rói!`, '🐟 Cá hôm nay cắn đều quá!']), '#bae6fd');
      } else {
        this.say(pick(this.spec.lines));
      }
      return;
    }
    if (Math.random() < 0.6) this.say(pick(this.spec.lines));
  }
}

// ============================================================ 3. Cộng đồng cần thủ & du khách trên Hồ Thanh Bình
// Tự động định vị theo cầu gỗ, bờ nước & waypoints thực tế của MapData (không hardcode tọa độ cũ!)

export function buildMapFolk(scene: WorldScene, m: MapData): FolkActor[] {
  const { w: MAP_W, h: MAP_H } = m.info;
  const usedSpots: [number, number][] = m.npcs.map((n) => [Math.round(n.x), Math.round(n.y)]);
  for (const st of m.structures) {
    usedSpots.push([Math.round(st.door[0]), Math.round(st.door[1])]);
  }

  const inBounds = (tx: number, ty: number) => tx >= 2 && ty >= 2 && tx < MAP_W - 2 && ty < MAP_H - 2;
  const isWalkTile = (tx: number, ty: number) =>
    inBounds(tx, ty) && !m.solid[ty]?.[tx] && !isWaterTile(m.ground[ty][tx]);
  const isDockTile = (tx: number, ty: number) => {
    if (!inBounds(tx, ty)) return false;
    const t = m.ground[ty][tx];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };
  const isWaterAt = (tx: number, ty: number) => inBounds(tx, ty) && isWaterTile(m.ground[ty][tx]);

  const tooClose = (tx: number, ty: number, minDist = 2.6) =>
    usedSpots.some(([ux, uy]) => Math.hypot(ux - tx, uy - ty) < minDist);

  /** Tìm ô nước mở gần nhất (cách 2–3 ô) từ 1 vị trí đứng để thả phao câu tự nhiên */
  const findCastWater = (tx: number, ty: number): [number, number] | null => {
    const dirs: [number, number][] = [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    let best: [number, number] | null = null;
    let bestScore = -Infinity;
    for (const [dx, dy] of dirs) {
      const adjWater = isWaterAt(tx + dx, ty + dy);
      if (!adjWater) continue;
      for (const dist of [2, 3]) {
        const wx = tx + dx * dist;
        const wy = ty + dy * dist;
        if (!isWaterAt(wx, wy)) continue;
        // Ưu tiên nước hướng Nam/Đông/Tây (đẹp góc nhìn camera) & ô nước không bị đá ngầm
        const openBonus = !m.boatSolid[wy]?.[wx] ? 4 : 0;
        const dirBonus = dy > 0 ? 3.5 : dy === 0 ? 2.5 : 0.8;
        const cardinalBonus = dx === 0 || dy === 0 ? 2 : 0;
        const score = openBonus + dirBonus + cardinalBonus + (dist === 2 ? 1.2 : 0.6);
        if (score > bestScore) {
          bestScore = score;
          best = [wx, wy];
        }
      }
    }
    return best;
  };

  /** Kiểm tra 2 ô cách nhau ngắn có nối liền bằng đường đi bộ không */
  const walkableLink = (ax: number, ay: number, bx: number, by: number): boolean => {
    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1);
    for (let i = 1; i <= steps; i++) {
      const tx = Math.round(ax + ((bx - ax) * i) / steps);
      const ty = Math.round(ay + ((by - ay) * i) / steps);
      if (!isWalkTile(tx, ty)) return false;
    }
    return true;
  };

  const wpForZone = (zoneId: number, excludeVillage = true): [number, number] => {
    if (excludeVillage) {
      const exactZoneWp = m.waypoints.find((w) => w.zoneId === zoneId && w.id === `wp_zone${zoneId}`);
      if (exactZoneWp) return [Math.round(exactZoneWp.x), Math.round(exactZoneWp.y)];
    }
    const match = m.waypoints.find((w) => w.zoneId === zoneId && (!excludeVillage || w.id !== 'wp_village'));
    if (match) return [Math.round(match.x), Math.round(match.y)];
    const anyMatch = m.waypoints.find((w) => w.zoneId === zoneId);
    if (anyMatch) return [Math.round(anyMatch.x), Math.round(anyMatch.y)];
    return [Math.round(m.info.spawn[0]), Math.round(m.info.spawn[1])];
  };

  /** Tìm vị trí câu cá đẹp nhất (ưu tiên cầu gỗ ven mặt nước) quanh waypoint vùng câu */
  const findAnglerPlacement = (
    zoneId: number,
    opts?: { preferWest?: boolean; preferEast?: boolean; maxRadius?: number; minDist?: number },
  ): { waypoints: [number, number][]; waterAt: [number, number] } => {
    const [cx, cy] = wpForZone(zoneId, true);
    const maxR = opts?.maxRadius ?? 11;
    const tryFind = (minDist: number) => {
      let bestSpot: [number, number] | null = null;
      let bestWater: [number, number] | null = null;
      let bestScore = -Infinity;

      for (let r = 0; r <= maxR; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (r > 0 && Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const tx = cx + dx;
            const ty = cy + dy;
            if (!isWalkTile(tx, ty) || tooClose(tx, ty, minDist)) continue;
            const water = findCastWater(tx, ty);
            if (!water) continue;

            const dockBonus = isDockTile(tx, ty) ? 14 : 0;
            const distPenalty = Math.hypot(dx, dy) * 0.85;
            const sideBonus = opts?.preferWest
              ? dx < 0
                ? 6
                : -2
              : opts?.preferEast
                ? dx > 0
                  ? 6
                  : -2
                : 0;
            const score = dockBonus + sideBonus - distPenalty;
            if (score > bestScore) {
              bestScore = score;
              bestSpot = [tx, ty];
              bestWater = water;
            }
          }
        }
        if (bestSpot && bestScore >= 10 && r >= 4) break;
      }
      return { bestSpot, bestWater };
    };

    const reqDist = opts?.minDist ?? 2.6;
    let { bestSpot, bestWater } = tryFind(reqDist);
    if ((!bestSpot || !bestWater) && reqDist > 2.6) {
      ({ bestSpot, bestWater } = tryFind(2.6));
    }

    if (!bestSpot || !bestWater) {
      // Dự phòng an toàn tuyệt đối: đứng ngay tại waypoint & tìm nước lân cận
      const fallback: [number, number] = isWalkTile(cx, cy) ? [cx, cy] : [Math.round(m.info.spawn[0]), Math.round(m.info.spawn[1])];
      usedSpots.push(fallback);
      return { waypoints: [fallback, fallback], waterAt: [fallback[0], Math.min(MAP_H - 3, fallback[1] + 2)] };
    }

    usedSpots.push(bestSpot);

    // Tìm mốc đi dạo ngắn (1–2 ô trên cùng cầu gỗ / bờ hồ) để cần thủ thỉnh thoảng giãn gân cốt
    let buddy: [number, number] = bestSpot;
    const stepOffsets: [number, number][] = [
      [0, -2],
      [0, -1],
      [2, 0],
      [-2, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [1, -1],
      [-1, -1],
    ];
    for (const [ox, oy] of stepOffsets) {
      const bx = bestSpot[0] + ox;
      const by = bestSpot[1] + oy;
      if (isWalkTile(bx, by) && walkableLink(bestSpot[0], bestSpot[1], bx, by)) {
        if (isDockTile(bx, by) || !isDockTile(bestSpot[0], bestSpot[1])) {
          buddy = [bx, by];
          break;
        }
        if (buddy === bestSpot) buddy = [bx, by];
      }
    }

    return { waypoints: [bestSpot, buddy], waterAt: bestWater };
  };

  /** Tạo tuyến đi dạo liền mạch quanh một vùng câu cá (đảm bảo mọi điểm đều đi bộ được) */
  const findStrollPlacement = (zoneId: number, minDist = 2.2): [number, number][] => {
    const [cx, cy] = wpForZone(zoneId, true);
    const findAnchor = (dist: number): [number, number] | null => {
      for (let r = 0; r <= 8; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = cx + dx;
            const ty = cy + dy;
            if (isWalkTile(tx, ty) && !tooClose(tx, ty, dist)) {
              return [tx, ty];
            }
          }
        }
      }
      return null;
    };
    let anchor = findAnchor(minDist) ?? (minDist > 2.2 ? findAnchor(2.2) : null);
    if (!anchor) anchor = [Math.round(m.info.spawn[0]), Math.round(m.info.spawn[1])];
    usedSpots.push(anchor);

    const route: [number, number][] = [anchor];
    const probes: [number, number][] = [
      [-2, 0],
      [2, 0],
      [0, -3],
      [0, 2],
      [-2, -2],
      [2, -2],
    ];
    for (const [dx, dy] of probes) {
      const last = route[route.length - 1];
      const nx = anchor[0] + dx;
      const ny = anchor[1] + dy;
      if (isWalkTile(nx, ny) && walkableLink(last[0], last[1], nx, ny) && route.every(([rx, ry]) => Math.hypot(rx - nx, ry - ny) >= 1.8)) {
        route.push([nx, ny]);
        if (route.length >= 4) break;
      }
    }
    if (route.length === 1) route.push(anchor);
    return route;
  };

  if ((m.info.id as string) === 'sunset_mirage') {
    const z19West = findAnglerPlacement(19, { preferWest: true, maxRadius: 11 });
    const z19East = findAnglerPlacement(19, { preferEast: true, maxRadius: 11, minDist: 4.0 });
    const z19Stroll = findStrollPlacement(19, 3.2);
    const z20West = findAnglerPlacement(20, { preferWest: true, maxRadius: 11 });
    const z20East = findAnglerPlacement(20, { preferEast: true, maxRadius: 11, minDist: 4.0 });

    const sunsetSpecs: FolkSpec[] = [
      {
        name: 'Chú Phong Biển Gương',
        tex: 'folk_farmer',
        chibi: 'm_aloha',
        role: 'angler',
        waypoints: z19West.waypoints,
        wander: 0.22,
        rod: 'rod_coral',
        bobber: 'bobber_lantern',
        waterAt: z19West.waterAt,
        lines: [
          '🌅 Mặt biển lúc hoàng hôn phản chiếu mây chiều như một tấm gương khổng lồ bằng vàng hồng vậy!',
          '🪞 Cá ở Biển Gương Hoàng Hôn hay mang ánh kim Nhật Thực lấp lánh đẹp mê hồn cháu ơi!',
          '🔥 Giữ chuỗi câu liên tục + giật chuẩn hoàn hảo là vàng rủng rỉnh đầy túi ngay!',
        ],
      },
      {
        name: 'Nàng Thơ Gương Trời',
        tex: 'folk_lady',
        chibi: 'f_lotus',
        role: 'angler',
        waypoints: z19East.waypoints,
        wander: 0.22,
        rod: 'rod_willow',
        bobber: 'bobber_lotus',
        pet: 'pet_cat',
        waterAt: z19East.waterAt,
        lines: [
          '🌸 Đứng trên cầu gỗ giữa trụ nắng hoàng hôn thả Phao Hoa Sen đẹp như bước ra từ phim Ghibli~',
          '🐱 Bé mèo nhà chị cứ nhìn bóng mây dưới nước rồi vồ hụt hoài đáng yêu xỉu!',
          '📸 Câu được cá hiếm nhớ lưu ngay tấm ảnh Polaroid kỷ niệm Đảo Ảo Ảnh nha!',
        ],
      },
      {
        name: 'Cô Chi Săn Hoàng Hôn',
        tex: 'folk_lady',
        chibi: 'f_kimono',
        role: 'stroll',
        waypoints: z19Stroll,
        wander: 0.28,
        pet: 'pet_bunny',
        lines: [
          '🌅 Em canh đúng khung giờ vàng để sang Đảo Ảo Ảnh ngắm nắng lặn trên biển gương nè~',
          '🐰 Bé thỏ mê chạy dọc cồn cát vàng hồng nhặt vỏ sò phát sáng lắm luôn!',
          '✨ Nghe nói đi hết cầu gỗ chéo kia sẽ tới Cổng Mặt Trời Chìm cổ kính linh thiêng lắm đó!',
        ],
      },
      {
        name: 'Người Gác Cổng Mặt Trời',
        tex: 'folk_angler',
        chibi: 'm_captain',
        role: 'angler',
        waypoints: z20West.waypoints,
        wander: 0.22,
        rod: 'rod_crystal',
        bobber: 'bobber_starfish',
        waterAt: z20West.waterAt,
        lines: [
          '⛩️ Cổng Mặt Trời Chìm kia đã soi bóng giữa biển gương suốt nghìn năm, chỉ hiện rõ vào giờ ảo ảnh...',
          '☀️ Dưới vòng khảm nhật thực ngập nước kia ẩn náu những sinh vật hoàng kim hiếm gặp nhất!',
          '🎣 Chuẩn bị cần mạnh và thả đúng điểm sủi bọt để đánh thức Thần Ngư Hoàng Hôn nào!',
        ],
      },
      {
        name: 'Thiếu Nữ Nhật Thực',
        tex: 'folk_girl',
        chibi: 'f_sailor',
        role: 'angler',
        waypoints: z20East.waypoints,
        wander: 0.24,
        rod: 'rod_moon_shadow',
        bobber: 'bobber_koi',
        waterAt: z20East.waterAt,
        lines: [
          '✨ Khi tia nắng chiếu xiên qua đỉnh Cổng Mặt Trời, mặt nước bỗng rực lên sắc đào pha vàng đồng!',
          '🐟 Em vừa kéo lên một chú cá đột biến Nhật Thực phát sáng rực rỡ luôn nè~',
          '🌅 Tiếc là cổng thời gian chỉ mở theo khung giờ — phải tranh thủ từng phút quý giá thôi!',
        ],
      },
    ];

    return sunsetSpecs.map((spec) => new FolkActor(scene, spec));
  }

  if ((m.info.id as string) === 'starfall_abyss') {
    const z21West = findAnglerPlacement(21, { preferWest: true, maxRadius: 12 });
    const z21East = findAnglerPlacement(21, { preferEast: true, maxRadius: 12, minDist: 4.5 });
    const z21Stroll = findStrollPlacement(21, 3.2);
    const z22West = findAnglerPlacement(22, { preferWest: true, maxRadius: 11 });
    const z22East = findAnglerPlacement(22, { preferEast: true, maxRadius: 11, minDist: 4.0 });

    const starfallSpecs: FolkSpec[] = [
      {
        name: 'Nhà Thiên Văn Bến Sao',
        tex: 'folk_angler',
        chibi: 'm_angler',
        role: 'angler',
        waypoints: z21West.waypoints,
        wander: 0.22,
        rod: 'rod_crystal',
        bobber: 'bobber_crystal',
        waterAt: z21West.waterAt,
        lines: [
          '🌠 Đêm nay mưa sao băng rợp trời — nhìn dải tinh vân lam tím phản chiếu dưới làn nước kìa!',
          '🌌 Đảo Thiên Hà Trôi là điểm hội tụ của đàn cá ngân hà chỉ xuất hiện khi cổng sao mở!',
          '🔭 Ta đã ghi chép hàng chục năm, những con cá đột biến Tinh Vân ở đây quý hơn cả vàng ròng!',
        ],
      },
      {
        name: 'Tiên Nữ Ngân Hà',
        tex: 'folk_mage',
        chibi: 'f_cozy',
        role: 'angler',
        waypoints: z21East.waypoints,
        wander: 0.24,
        rod: 'rod_moon_shadow',
        bobber: 'bobber_lotus',
        pet: 'pet_penguin',
        waterAt: z21East.waterAt,
        lines: [
          '✨ Mỗi khi một ngôi sao băng xẹt qua mặt đầm, phao câu lại khẽ rung lên như có phép màu~',
          '🐧 Bé cánh cụt của em cứ ngước mắt đếm từng vệt sao rơi trên mặt nước tím biếc!',
          '💎 Đi sang đôi Đảo Sao Rơi Tây–Đông cũng có góc câu ngắm Hố Đen Pha Lê siêu đẹp luôn!',
        ],
      },
      {
        name: 'Anh Minh Đếm Sao',
        tex: 'folk_gent',
        chibi: 'm_casual',
        role: 'stroll',
        waypoints: z21Stroll,
        wander: 0.28,
        pet: 'pet_cat',
        lines: [
          '🌌 Đứng trên Đĩa La Bàn Đá Mặt Trăng nghe sóng vỗ rì rào dưới bầu trời sao thật bình yên...',
          '🐱 Bé mèo cứ đuổi theo mấy đốm bụi sao bay quanh cầu ánh sáng mãi không chán~',
          '🎟️ Hết khung giờ mở vẫn có thể dùng Vé Xuyên Không 15 phút để quay lại bất cứ lúc nào nhé!',
        ],
      },
      {
        name: 'Thợ Săn Sao Băng',
        tex: 'folk_angler',
        chibi: 'm_captain',
        role: 'angler',
        waypoints: z22West.waypoints,
        wander: 0.22,
        rod: 'rod_crystal',
        bobber: 'bobber_crystal',
        waterAt: z22West.waterAt,
        lines: [
          '☄️ Trước mặt ta là Hố Đen Pha Lê Sao Băng — nơi mảnh thiên thạch cổ tạo nên vực nước sâu thẳm!',
          '⚡ Phản xạ giật hoàn hảo trong tích tắc đầu tiên giúp tăng vọt cơ hội trúng đột biến Tinh Vân ×2.8!',
          '👑 Chỉ những đại sư cần thủ bản lĩnh nhất mới đủ sức kéo Thần Ngư Vũ Trụ lên từ vực này!',
        ],
      },
      {
        name: 'Ái Nữ Tinh Vân',
        tex: 'folk_lady',
        chibi: 'f_lotus',
        role: 'angler',
        waypoints: z22East.waypoints,
        wander: 0.24,
        rod: 'rod_moon_shadow',
        bobber: 'bobber_lantern',
        pet: 'pet_bunny',
        waterAt: z22East.waterAt,
        lines: [
          '🔮 Ánh sáng lam–hồng từ lõi tháp thiên thạch soi rõ cả những sinh vật vũ trụ ẩn sâu dưới vực...',
          '🐰 Bé thỏ lấp lánh dưới mưa sao băng — nơi này đúng là giấc mơ của mọi nhà sưu tầm cá!',
          '📸 Đừng quên lưu lại khoảnh khắc câu trúng cá sao băng vào Phòng Vinh Danh nhé!',
        ],
      },
    ];

    return starfallSpecs.map((spec) => new FolkActor(scene, spec));
  }

  if ((m.info.id as string) === 'aurora_fjord') {
    const z15West = findAnglerPlacement(15, { preferWest: true, maxRadius: 14 });
    const z15East = findAnglerPlacement(15, { preferEast: true, maxRadius: 14, minDist: 4.5 });
    const z16Viking = findAnglerPlacement(16, { maxRadius: 11 });
    const z17Onsen = findAnglerPlacement(17, { maxRadius: 11 });
    const z17Stroll = findStrollPlacement(17, 3.6);
    const z18Abyss = findAnglerPlacement(18, { maxRadius: 11 });

    const auroraSpecs: FolkSpec[] = [
      // Vùng 15 Tây — Bến Cảng Cực Quang Bắc Cực
      {
        name: 'Bác Hùng Bắc Cực',
        tex: 'folk_angler',
        chibi: 'm_angler',
        role: 'angler',
        waypoints: z15West.waypoints,
        wander: 0.22,
        rod: 'rod_crystal',
        bobber: 'bobber_crystal',
        waterAt: z15West.waterAt,
        lines: [
          '🌌 Vịnh Cực Quang Bắc Cực đêm xuống xanh ngọc tím biếc đẹp muốn xỉu luôn cháu ơi!',
          '❄️ Cần Pha Lê đi kèm Phao Tinh Thể Băng câu cá tuyết cực bắc cực kỳ đầm tay!',
          '🔥 Lạnh quá thì chạy vô Nhà Gỗ Cực Quang của Ông Năm hơ tay rồi ra kéo tiếp!',
        ],
      },
      // Vùng 15 Đông — Bến Băng Tuyết & Chim Cánh Cụt
      {
        name: 'Bé Băng Cực Quang',
        tex: 'folk_mage',
        chibi: 'f_cozy',
        role: 'angler',
        waypoints: z15East.waypoints,
        wander: 0.24,
        rod: 'rod_silver',
        bobber: 'bobber_duck',
        pet: 'pet_penguin',
        waterAt: z15East.waterAt,
        lines: [
          '🐧 Bé cánh cụt của em cứ nhảy cẫng lên mỗi khi Phao Vịt Vàng rung rinh đó~',
          '❄️ Tuyết rơi lất phất trên bến băng mát lạnh mà chẳng lạnh chút nào vì có áo len ấm!',
          '✨ Em vừa thấy bóng cá phát sáng màu ngọc lục bảo lướt qua ngay dưới chân cầu nè!',
        ],
      },
      // Vùng 16 — Bến Chiến Thuyền Viking Cổ Đại
      {
        name: 'Chiến Binh Viking Nhí',
        tex: 'folk_angler',
        chibi: 'm_captain',
        role: 'angler',
        waypoints: z16Viking.waypoints,
        wander: 0.24,
        rod: 'rod_coral',
        bobber: 'bobber_lantern',
        waterAt: z16Viking.waterAt,
        lines: [
          '⚓ Con Chiến Thuyền Viking cổ kia mũi rồng phát sáng xanh lam ngầu bá cháy luôn!',
          '🛡️ Chỉ những ngư thủ dũng cảm nhất mới dám săn thủy quái quanh vịnh Viking này!',
          '🏮 Gắn Phao Đèn Lồng thả giữa làn sương băng vừa ấm mắt vừa dụ cá khủng cắn mồi!',
        ],
      },
      // Vùng 17 — Bến Suối Nước Nóng Onsen Nghi Ngút Khói
      {
        name: 'Cô Tuyết Onsen',
        tex: 'folk_lady',
        chibi: 'f_kimono',
        role: 'angler',
        waypoints: z17Onsen.waypoints,
        wander: 0.22,
        rod: 'rod_willow',
        bobber: 'bobber_lotus',
        waterAt: z17Onsen.waterAt,
        lines: [
          '♨️ Hơi ấm từ Suối Nước Nóng Onsen hòa cùng tuyết trắng tạo cảm giác tiên cảnh lắm~',
          '🪷 Cá quanh mạch nước ấm rất thích đớp mồi gần Phao Hoa Sen hồng dịu nhẹ này!',
          '🍵 Vừa buông cần câu bên lầu Onsen vừa ngắm cực quang trôi — còn gì chill bằng!',
        ],
      },
      // Vùng 17 — Du khách tản bộ ngắm Cực Quang quanh Suối Onsen
      {
        name: 'Anh Khoa Ngắm Cực Quang',
        tex: 'folk_gent',
        chibi: 'm_casual',
        role: 'stroll',
        waypoints: z17Stroll,
        wander: 0.28,
        pet: 'pet_cat',
        lines: [
          '🌌 Dải ánh sáng xanh ngọc, lam băng và tím oải hương trên vịnh này xứng đáng 10 điểm!',
          '🐱 Bé mèo nhà anh mê đứng gần Suối Onsen ấm áp ngắm tuyết rơi lắm luôn~',
          '❄️ Nhớ ghé Tiệm Thời Trang Băng Giá sắm đồ mùa đông cho hợp cảnh Bắc Cực nha!',
        ],
      },
      // Vùng 18 — Bến Vực Sâu Sông Băng Vĩnh Cửu
      {
        name: 'Nữ Thám Hiểm Sông Băng',
        tex: 'folk_girl',
        chibi: 'f_sailor',
        role: 'angler',
        waypoints: z18Abyss.waypoints,
        wander: 0.24,
        rod: 'rod_moon_shadow',
        bobber: 'bobber_crystal',
        waterAt: z18Abyss.waterAt,
        lines: [
          '🧊 Dưới lòng Vực Sông Băng Vĩnh Cửu ẩn náu những sinh vật Bắc Cực cổ đại kỳ vĩ nhất!',
          '💎 Ánh đèn lồng pha lê cực quang soi rọi xuống hẻm băng làm cá sâu phát sáng lung linh!',
          '🐋 Chuẩn bị cần mạnh + máy câu xịn rồi thử sức kéo cá thần thoại sông băng nào!',
        ],
      },
    ];

    return auroraSpecs.map((spec) => new FolkActor(scene, spec));
  }

  if ((m.info.id as string) === 'lantern_town') {
    const z11West = findAnglerPlacement(11, { preferWest: true, maxRadius: 8 });
    const z11East = findAnglerPlacement(11, { preferEast: true, maxRadius: 8, minDist: 3.0 });
    const z12Bamboo = findAnglerPlacement(12, { maxRadius: 11 });
    const z13Pagoda = findAnglerPlacement(13, { maxRadius: 11 });
    const z13Stroll = findStrollPlacement(13, 3.6);
    const z14Grotto = findAnglerPlacement(14, { maxRadius: 11 });

    const lanternSpecs: FolkSpec[] = [
      // Vùng 11 Tây — Bến Kênh Hoa Đăng Phố Cổ
      {
        name: 'Bác Năm Hoa Đăng',
        tex: 'folk_angler',
        chibi: 'm_angler',
        role: 'angler',
        waypoints: z11West.waypoints,
        wander: 0.22,
        rod: 'rod_willow',
        bobber: 'bobber_lantern',
        waterAt: z11West.waterAt,
        lines: [
          '🏮 Đêm xuống trăm chiếc hoa đăng trôi trên sông Hoài đẹp rụng rời luôn cháu ơi!',
          '🎣 Gắn Phao Đèn Lồng thả câu ngay bến phố cổ cá chép vàng mê lắm đó!',
          '✨ Nghe đồn giữa dòng đèn lồng có đàn Cá Kim Long Hoa Đăng lấp lánh!',
        ],
      },
      // Vùng 11 Đông — Phố Cổ Đèn Lồng & Tiệm Lụa
      {
        name: 'Cô Út Phố Hội',
        tex: 'folk_lady',
        chibi: 'f_kimono',
        role: 'angler',
        waypoints: z11East.waypoints,
        wander: 0.24,
        rod: 'rod_silver',
        bobber: 'bobber_lotus',
        waterAt: z11East.waterAt,
        lines: [
          '🌸 Cánh hoa giấy hồng bay lất phất bên Tiệm Lụa thơ mộng quá chừng luôn~',
          '🏮 Em vừa ghé Tiệm Đèn Lồng sắm thêm mồi thơm để câu cá dọc kênh phố cổ nè!',
          '🪷 Thả Phao Hoa Sen giữa ánh đèn lồng soi bóng nước chụp ảnh đẹp hết nấc!',
        ],
      },
      // Vùng 12 — Đảo Rừng Trúc Xanh Mát
      {
        name: 'Lão Ngư Rừng Trúc',
        tex: 'folk_gent',
        chibi: 'm_casual',
        role: 'angler',
        waypoints: z12Bamboo.waypoints,
        wander: 0.22,
        rod: 'rod_bamboo',
        bobber: 'bobber_gourd',
        waterAt: z12Bamboo.waterAt,
        lines: [
          '🎋 Gió thổi rặng trúc xào xạc, buông cần tre mộc bên đảo xanh thật thanh nhàn!',
          '🍵 Lòng tĩnh như mặt nước rừng trúc thì cá quý tự khắc tìm đến đớp mồi.',
          '🐟 Nước quanh Đảo Rừng Trúc trong vắt, câu được toàn cá hương béo ngọt!',
        ],
      },
      // Vùng 13 — Đảo Hoa Sen Cổ Trấn & Cổ Tự Chùa Son (cần thủ)
      {
        name: 'Tiểu Thư Hoa Sen',
        tex: 'folk_lady',
        chibi: 'f_lotus',
        role: 'angler',
        waypoints: z13Pagoda.waypoints,
        wander: 0.22,
        rod: 'rod_moon_shadow',
        bobber: 'bobber_koi',
        pet: 'pet_cat',
        waterAt: z13Pagoda.waterAt,
        lines: [
          '🏯 Mái ngói son vàng Cổ Tự Chùa Son soi bóng xuống Đảo Hoa Sen huyền ảo như chốn tiên cảnh~',
          '🐱 Bé mèo nhà chị cứ ngồi canh Phao Cá Koi chờ kéo cá lên thưởng nè!',
          '🎏 Đêm trăng thanh quanh Đảo Hoa Sen Cổ Trấn hay xuất hiện Cá Koi Tancho & Phượng Hoàng Ngư đó!',
        ],
      },
      // Vùng 13 — Du khách tản bộ ngắm đèn quanh Đảo Hoa Sen & Cầu Đỏ
      {
        name: 'Anh Tuấn Ngắm Đèn',
        tex: 'folk_boy',
        chibi: 'm_sailor',
        role: 'stroll',
        waypoints: z13Stroll,
        wander: 0.28,
        pet: 'pet_bunny',
        lines: [
          '🏮 Phố cổ lên đèn lụa đỏ vàng rực cả góc trời, đi dạo mãi không muốn về!',
          '🐰 Bé thỏ mê tít mấy đốm đom đóm hoa đăng bay quanh Đảo Hoa Sen & Cầu Đỏ luôn~',
          '👘 Nhớ ghé Tiệm Lụa Phố Hội chọn bộ trang phục lễ hội đi ngắm hoa đăng nha!',
        ],
      },
      // Vùng 14 — Sông Ngân Hà Hoa Đăng (Vịnh Hoa Đăng Phía Đông)
      {
        name: 'Ẩn Sĩ Ngân Hà',
        tex: 'folk_mage',
        chibi: 'f_cozy',
        role: 'angler',
        waypoints: z14Grotto.waypoints,
        wander: 0.24,
        rod: 'rod_crystal',
        bobber: 'bobber_crystal',
        waterAt: z14Grotto.waterAt,
        lines: [
          '🌙 Ánh trăng bạc rọi xuống Sông Ngân Hà Hoa Đăng lung linh như dải ngân hà rơi xuống trần gian...',
          '💎 Chỉ những cần thủ kiên nhẫn với cần xịn mới đủ duyên gặp Linh Quy & Nguyệt Quang Kỳ Lân!',
          '✨ Ngắm trăm ngọn hoa đăng trôi về Bến Liễu Nguyệt Quang — bí mật cổ trấn nằm ngay dưới làn nước này.',
        ],
      },
    ];

    return lanternSpecs.map((spec) => new FolkActor(scene, spec));
  }

  if (m.info.id === 'coral_island') {
    const z7West = findAnglerPlacement(7, { preferWest: true, maxRadius: 14 });
    const z7East = findAnglerPlacement(7, { preferEast: true, maxRadius: 14 });
    const z8Pirate = findAnglerPlacement(8, { maxRadius: 10 });
    const z9Pearl = findAnglerPlacement(9, { maxRadius: 10 });
    const z9Stroll = findStrollPlacement(9);
    const z10Volc = findAnglerPlacement(10, { maxRadius: 11 });

    const coralSpecs: FolkSpec[] = [
      {
        name: 'Chú Ba San Hô',
        tex: 'folk_farmer',
        chibi: 'm_aloha',
        role: 'angler',
        waypoints: z7West.waypoints,
        wander: 0.22,
        rod: 'rod_coral',
        bobber: 'bobber_starfish',
        waterAt: z7West.waterAt,
        lines: [
          '🏖️ Bãi Biển Hải Đường trong vắt nhìn thấy cả đàn Cá Hề San Hô bơi luôn!',
          '🌴 Gió biển mát rượi, tối lên đèn Tiki đẹp mê ly cháu ơi!',
          '👑 Nghe đồn Cá Đuối Hoàng Kim hay lượn qua đầm phá này lúc chiều tà đó!',
        ],
      },
      {
        name: 'Bé Na Biển Xanh',
        tex: 'folk_girl',
        chibi: 'f_sailor',
        role: 'angler',
        waypoints: z7East.waypoints,
        wander: 0.24,
        rod: 'rod_silver',
        bobber: 'bobber_duck',
        waterAt: z7East.waterAt,
        lines: [
          '🐠 Em vừa thấy Cá Bắp Nẻ Hoàng Gia bơi ngang qua cầu gỗ Tiki kìa!',
          '⛵ Bấm [E] ngay Bến Phà cạnh Chú Sáu là về lại Vịnh Thanh Bình ngay nha!',
          '🐚 Hôm nay em lặn san hô trúng tận 2 viên Ngọc Trai hồng luôn đó~',
        ],
      },
      {
        name: 'Thuyền Trưởng Hải Tặc',
        tex: 'folk_angler',
        chibi: 'm_captain',
        role: 'angler',
        waypoints: z8Pirate.waypoints,
        wander: 0.24,
        rod: 'rod_coral',
        bobber: 'bobber_lantern',
        waterAt: z8Pirate.waterAt,
        lines: [
          '⚓ Con tàu hải tặc đắm kia ẩn giấu biết bao rương vàng và cá dữ!',
          '🐙 Ai đủ bản lĩnh khuất phục Hải Tặc Bạch Tuộc Đế Vương nào?!',
          '🏴‍☠️ Chèo thuyền vòng quanh xác tàu cảm giác phiêu lưu cực đã!',
        ],
      },
      {
        name: 'Tiên Nữ Ngọc Trai',
        tex: 'folk_lady',
        chibi: 'f_lotus',
        role: 'angler',
        waypoints: z9Pearl.waypoints,
        wander: 0.22,
        rod: 'rod_moon_shadow',
        bobber: 'bobber_lotus',
        pet: 'pet_cat',
        waterAt: z9Pearl.waterAt,
        lines: [
          '🐚 Ánh sáng từ Đền Ngọc Trai gọi đàn Sứa Ánh Trăng nổi đầy mặt vịnh!',
          '✨ Đêm xuống đầm phá dạ quang tím ngọc đẹp như chốn bồng lai~',
          '👑 Biết đâu hôm nay hữu duyên gặp Nữ Hoàng Ngọc Trai Biển Đông!',
        ],
      },
      {
        name: 'Cô Mây Dạo Đảo',
        tex: 'folk_lady',
        chibi: 'f_kimono',
        role: 'stroll',
        waypoints: z9Stroll,
        wander: 0.28,
        pet: 'pet_bunny',
        lines: [
          '🌺 Quần Đảo San Hô lên đèn buổi tối lung linh quá trời luôn!',
          '🐰 Bé thỏ rất thích nhặt vỏ sò phát sáng quanh Đền Ngọc Trai~',
          '👗 Ghé Biệt Thự Thời Trang Cô Linh phối đồ đi biển chuẩn bài nhé!',
        ],
      },
      {
        name: 'Thợ Lặn Núi Lửa',
        tex: 'folk_mage',
        chibi: 'm_angler',
        role: 'angler',
        waypoints: z10Volc.waypoints,
        wander: 0.24,
        rod: 'rod_crystal',
        bobber: 'bobber_crystal',
        waterAt: z10Volc.waterAt,
        lines: [
          '🌋 Dòng nước thủy nhiệt dưới Hố Sâu thu hút toàn Cá Kiếm & Cá Mái Chèo khổng lồ!',
          '🔥 Chuẩn bị cần xịn + máy câu bền trước khi săn Cự Long Núi Lửa nhé!',
          '🌊 Đây là vùng biển sâu thách thức nhất Quần Đảo San Hô đó!',
        ],
      },
    ];

    return coralSpecs.map((spec) => new FolkActor(scene, spec));
  }

  const z1West = findAnglerPlacement(1, { preferWest: true, maxRadius: 12 });
  const z1East = findAnglerPlacement(1, { preferEast: true, maxRadius: 12 });
  const z2Angler = findAnglerPlacement(2, { maxRadius: 10 });
  const z2Stroll = findStrollPlacement(2);
  const z3Angler = findAnglerPlacement(3, { maxRadius: 11 });
  const z4Angler = findAnglerPlacement(4, { maxRadius: 10 });
  const z5Angler = findAnglerPlacement(5, { maxRadius: 11 });
  const z6Angler = findAnglerPlacement(6, { maxRadius: 11 });

  const specs: FolkSpec[] = [
    // Vùng 1 — Cầu Gỗ Tây Làng
    {
      name: 'Bác Hai Cần Thủ',
      tex: 'folk_angler',
      role: 'angler',
      waypoints: z1West.waypoints,
      wander: 0.22,
      rod: 'rod_bamboo',
      bobber: 'bobber_gourd',
      waterAt: z1West.waterAt,
      lines: [
        '🎣 Câu cá bên bến làng sáng sớm thư thái thật sự!',
        '🐟 Cá chép hoa ở Bờ Hồ Bình Minh béo lắm đó nha!',
        '☕ Uống ngụm trà nóng ngắm phao trôi — hết ý!',
      ],
    },
    // Vùng 1 — Cầu Gỗ Chính
    {
      name: 'Bé Tí Câu Cá',
      tex: 'folk_boy',
      role: 'angler',
      waypoints: z1East.waypoints,
      wander: 0.25,
      rod: 'rod_reed',
      bobber: 'bobber_duck',
      waterAt: z1East.waterAt,
      lines: [
        '🦆 Phao vịt vàng của em nổi đẹp chưa nè!',
        '🐟 Em sắp câu được con cá to hơn của Ông Năm luôn!',
        '✨ Nhìn kìa, bóng cá đang bơi ngay dưới phao đó!',
      ],
    },
    // Vùng 2 — Chòi Trà Đầm Sen (cần thủ)
    {
      name: 'Anh Minh Đầm Sen',
      tex: 'folk_gent',
      role: 'angler',
      waypoints: z2Angler.waypoints,
      wander: 0.22,
      rod: 'rod_willow',
      bobber: 'bobber_lotus',
      waterAt: z2Angler.waterAt,
      lines: [
        '🌸 Hương sen thơm ngát, cá Koi ở đây đẹp mê hồn!',
        '🎣 Dùng Phao Hoa Sen câu trong Đầm Sen cứ gọi là trúng đậm.',
        '🍃 Gió thổi cánh hoa anh đào rơi xuống mặt hồ thơ mộng quá!',
      ],
    },
    // Vùng 2 — Du khách tản bộ ngắm sen & cầu đá
    {
      name: 'Cô Lan Ngắm Sen',
      tex: 'folk_lady',
      role: 'stroll',
      waypoints: z2Stroll,
      wander: 0.3,
      pet: 'pet_bunny',
      lines: [
        '🌸 Chòi Trà giữa Đầm Sen lên ảnh đẹp như tranh vẽ vậy!',
        '🐰 Bé thỏ nhà chị mê ngắm mấy chú vịt con bơi dưới đầm lắm~',
        '✨ Ghé Tiệm Thời Trang chọn bộ Nàng Thơ đi dạo cầu đá hợp lắm nha!',
      ],
    },
    // Vùng 3 — Đảo Ngọc Vực Thẳm
    {
      name: 'Chị Hà Đảo Ngọc',
      tex: 'folk_girl',
      role: 'angler',
      waypoints: z3Angler.waypoints,
      wander: 0.25,
      rod: 'rod_silver',
      bobber: 'bobber_koi',
      pet: 'pet_cat',
      waterAt: z3Angler.waterAt,
      lines: [
        '🌊 Nước quanh Đảo Ngọc sâu thẳm, toàn cá khổng lồ thôi!',
        '🦑 Nghe đồn Thủy Quái Leviathan ngủ yên ngay dưới vực này đó!',
        '🐱 Mèo cưng đang chờ chị kéo cá lên cho ăn nè~',
      ],
    },
    // Vùng 4 — Đầm Sương Đom Đóm
    {
      name: 'Bà Tư Đầm Sương',
      tex: 'npc_villager',
      chibi: 'f_kimono',
      role: 'angler',
      waypoints: z4Angler.waypoints,
      wander: 0.25,
      rod: 'rod_moon_shadow',
      bobber: 'bobber_lantern',
      waterAt: z4Angler.waterAt,
      lines: [
        '🌙 Đêm xuống đom đóm bay sáng rực cả hàng liễu rủ luôn con!',
        '🔮 Cá dạ quang vùng này phát sáng huyền ảo như ngọc trời.',
        '🏮 Nhớ gắn Phao Đèn Lồng câu đêm nhìn rõ cực kỳ!',
      ],
    },
    // Vùng 5 — Vịnh Biển San Hô
    {
      name: 'Chú Tư San Hô',
      tex: 'folk_farmer',
      role: 'angler',
      waypoints: z5Angler.waypoints,
      wander: 0.25,
      rod: 'rod_coral',
      bobber: 'bobber_starfish',
      waterAt: z5Angler.waterAt,
      lines: [
        '🏝️ Nắng gió Vịnh San Hô mát rượi, nước xanh ngọc nhìn thấu đáy!',
        '🪸 Rạn san hô dưới cầu có cá hề, cá buồm và cả Kỳ Lân Ngư đó!',
        '🗼 Đêm đến ngọn Hải Đăng San Hô xoay đèn đẹp nức lòng!',
      ],
    },
    // Vùng 6 — Thác Băng Cực Phong
    {
      name: 'Nữ Ngư Thủ Tuyết',
      tex: 'folk_mage',
      role: 'angler',
      waypoints: z6Angler.waypoints,
      wander: 0.25,
      rod: 'rod_crystal',
      bobber: 'bobber_crystal',
      pet: 'pet_penguin',
      waterAt: z6Angler.waterAt,
      lines: [
        '❄️ Tiếng Thác Băng đổ nghe mát lạnh cả tâm hồn!',
        '🐧 Cánh cụt nhỏ thích đứng trên cầu tuyết xem câu cá tuyết pha lê lắm.',
        '🐲 Cần xịn + mồi tốt biết đâu gặp Băng Long Thần Ngư đó nha!',
      ],
    },
  ];

  return specs.map((spec) => new FolkActor(scene, spec));
}
