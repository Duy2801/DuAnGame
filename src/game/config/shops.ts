// Đồ ở Khu Mua Sắm (cánh, thú cưng, mũ), Tiệm Câu Cá và Tiệm Diều

export type CosmeticKind = 'wings' | 'hat' | 'pet' | 'top' | 'bottom' | 'shoes' | 'neck' | 'ear' | 'face' | 'back';

export interface CosmeticDef {
  id: string;
  kind: CosmeticKind;
  name: string;
  emoji: string;
  /** độ hiếm — quyết định tỉ lệ ra trong hộp quà (không bán thẳng) */
  rarity: RodRarity;
  desc: string;
  speed?: number;
  def?: number;
  goldBonus?: number;
  xpBonus?: number;
  /**
   * Món chỉ dành cho 1 giới ('m' nam / 'f' nữ); bỏ trống = cả hai giới mặc được.
   * Món unisex vẫn có thể có dáng khác nhau cho nam/nữ — khai báo { m, f } ở COSMETIC_LOOK (art/avatar.ts).
   */
  gender?: Gender;
  /** true = độc quyền chế tác từ Lò Rèn Huyền Thoại (không mở bán đại trà) */
  craftOnly?: boolean;
  /** true = độc quyền mở Hộp Thời Trang tại Tiệm Cô Linh (tuyệt đối không bán thẳng!) */
  boxOnly?: boolean;
}

export type Gender = 'm' | 'f';

const c = (d: CosmeticDef) => d;

// Đồ ở Khu Mua Sắm chỉ ra từ hộp quà ngẫu nhiên (xem COS_BOXES). Hình: cánh/thú cưng ở world/textures2.ts,
// áo/quần/giày ở COSMETIC_LOOK, mũ ở drawHat, trang sức ở NECK_COLOR/EAR_COLOR/FACE_STYLE (art/avatar.ts).
export const COSMETICS: CosmeticDef[] = [
  // ---------------- cánh: tăng tốc chạy
  c({ id: 'wings_leaf', kind: 'wings', rarity: 'N', name: 'Cánh lá non', emoji: '🍃', speed: 0.02, desc: 'Xanh mướt mùa xuân' }),
  c({ id: 'wings_butterfly', kind: 'wings', rarity: 'N', name: 'Cánh bướm', emoji: '🦋', speed: 0.02, desc: 'Lấp lánh sắc hồng' }),
  c({ id: 'wings_dragonfly', kind: 'wings', rarity: 'N', name: 'Cánh chuồn chuồn', emoji: '🪰', speed: 0.03, desc: 'Mỏng tang trong suốt' }),
  c({ id: 'wings_angel', kind: 'wings', rarity: 'R', name: 'Cánh thiên thần', emoji: '🕊️', speed: 0.04, desc: 'Trắng muốt thánh thiện' }),
  c({ id: 'wings_bat', kind: 'wings', rarity: 'R', name: 'Cánh dơi', emoji: '🦇', speed: 0.04, desc: 'Bí ẩn trong bóng đêm' }),
  c({ id: 'wings_moth', kind: 'wings', rarity: 'R', name: 'Cánh bướm đêm', emoji: '🌙', speed: 0.05, desc: 'Xanh tím huyền ảo' }),
  c({ id: 'wings_frost', kind: 'wings', rarity: 'R', name: 'Cánh băng giá', emoji: '❄️', speed: 0.05, desc: 'Toả hơi lạnh khi bay' }),
  c({ id: 'wings_sakura', kind: 'wings', rarity: 'SR', name: 'Cánh tiên anh đào', emoji: '🌸', speed: 0.06, desc: 'Cánh tiên hồng phấn' }),
  c({ id: 'wings_seraph', kind: 'wings', rarity: 'SR', name: 'Cánh thiên sứ vàng', emoji: '😇', speed: 0.07, desc: 'Viền vàng rực rỡ' }),
  c({ id: 'wings_thunder', kind: 'wings', rarity: 'SR', name: 'Cánh sấm sét', emoji: '⚡', speed: 0.08, desc: 'Nhanh như tia chớp' }),
  c({ id: 'wings_phoenix', kind: 'wings', rarity: 'SSR', name: 'Cánh phượng hoàng', emoji: '🔥', speed: 0.09, goldBonus: 0.02, desc: 'Rực lửa bất diệt · +2% vàng' }),
  c({ id: 'wings_dragon', kind: 'wings', rarity: 'SSR', name: 'Cánh rồng', emoji: '🐉', speed: 0.09, def: 3, desc: 'Vảy rồng cứng cáp · +3 phòng thủ' }),
  c({ id: 'wings_demon', kind: 'wings', rarity: 'SSR', name: 'Cánh ác quỷ', emoji: '😈', speed: 0.1, xpBonus: 0.02, desc: 'Đỏ thẫm ma mị · +2% XP' }),
  c({ id: 'wings_void', kind: 'wings', rarity: 'UR', name: 'Cánh hư không', emoji: '🌌', speed: 0.12, xpBonus: 0.03, desc: 'Nuốt cả ánh sao · +3% XP' }),
  c({ id: 'wings_rainbow', kind: 'wings', rarity: 'UR', name: 'Cánh thần cầu vồng', emoji: '🌈', speed: 0.12, goldBonus: 0.03, desc: 'Bảy sắc huyền thoại · +3% vàng' }),
  c({ id: 'wings_sunburst', kind: 'wings', rarity: 'MYTHIC', name: 'Cánh Phượng Dương Bùng Nổ', emoji: '🔥', speed: 0.14, goldBonus: 0.05, xpBonus: 0.04, desc: 'Lông vũ mặt trời vàng san hô tỏa hào quang nhật thực · +5% vàng, +4% XP' }),
  c({ id: 'wings_galaxy_ribbon', kind: 'wings', rarity: 'MYTHIC', name: 'Dải Lụa Cánh Ngân Hà', emoji: '🌌', speed: 0.14, goldBonus: 0.04, xpBonus: 0.05, desc: 'Dải lụa tinh vân tím lam lấp lánh ánh sao băng · +4% vàng, +5% XP' }),
  c({ id: 'wings_leviathan_crest', kind: 'wings', rarity: 'MYTHIC', name: 'Cánh Vây Hải Vương Leviathan', emoji: '🌊', speed: 0.15, goldBonus: 0.05, xpBonus: 0.04, craftOnly: true, desc: 'Độc quyền Lò Rèn Huyền Thoại — đôi vây pha lê biển sâu phát quang · +15% tốc, +5% vàng, +4% XP' }),
  c({ id: 'wings_phoenix_crown', kind: 'wings', rarity: 'MYTHIC', name: 'Thiên Dực Phượng Hoàng Lửa', emoji: '🔥', speed: 0.15, goldBonus: 0.05, xpBonus: 0.05, craftOnly: true, desc: 'Độc quyền Lò Rèn Huyền Thoại — đôi cánh rực lửa bất diệt · +15% tốc, +5% vàng, +5% XP' }),

  // ---------------- thú cưng: đi theo, tăng vàng/XP
  c({ id: 'pet_chick', kind: 'pet', rarity: 'N', name: 'Gà con', emoji: '🐥', goldBonus: 0.01, xpBonus: 0.01, desc: 'Lon ton dễ thương' }),
  c({ id: 'pet_duck', kind: 'pet', rarity: 'N', name: 'Vịt bông', emoji: '🦆', goldBonus: 0.01, xpBonus: 0.01, desc: 'Cạp cạp suốt ngày' }),
  c({ id: 'pet_cat', kind: 'pet', rarity: 'N', name: 'Mèo mướp', emoji: '🐱', goldBonus: 0.02, desc: 'Lười nhưng đáng yêu' }),
  c({ id: 'pet_dog', kind: 'pet', rarity: 'N', name: 'Cún vàng', emoji: '🐶', xpBonus: 0.02, desc: 'Trung thành' }),
  c({ id: 'pet_slime_green', kind: 'pet', rarity: 'N', name: 'Slime xanh', emoji: '🟢', goldBonus: 0.01, xpBonus: 0.01, desc: 'Dẻo dẻo mát lạnh' }),
  c({ id: 'pet_cat_black', kind: 'pet', rarity: 'R', name: 'Mèo mun', emoji: '🐈‍⬛', goldBonus: 0.03, desc: 'Mắt vàng bí ẩn' }),
  c({ id: 'pet_husky', kind: 'pet', rarity: 'R', name: 'Husky ngáo', emoji: '🐺', xpBonus: 0.03, desc: 'Ngáo ngơ mà khoẻ' }),
  c({ id: 'pet_bunny', kind: 'pet', rarity: 'R', name: 'Thỏ bông', emoji: '🐰', goldBonus: 0.02, xpBonus: 0.02, desc: 'Tai dài, nhảy tưng tưng' }),
  c({ id: 'pet_slime', kind: 'pet', rarity: 'R', name: 'Slime hồng', emoji: '🩷', goldBonus: 0.02, xpBonus: 0.01, desc: 'Nhún nhảy suốt ngày' }),
  c({ id: 'pet_penguin', kind: 'pet', rarity: 'R', name: 'Cánh cụt nhỏ', emoji: '🐧', goldBonus: 0.02, xpBonus: 0.02, desc: 'Lạch bạch theo chân' }),
  c({ id: 'pet_fox', kind: 'pet', rarity: 'SR', name: 'Cáo lửa', emoji: '🦊', goldBonus: 0.03, xpBonus: 0.03, desc: 'Đuôi rực như lửa' }),
  c({ id: 'pet_fox_snow', kind: 'pet', rarity: 'SR', name: 'Cáo tuyết', emoji: '🤍', goldBonus: 0.02, xpBonus: 0.04, desc: 'Trắng như tuyết đầu mùa' }),
  c({ id: 'pet_cat_lucky', kind: 'pet', rarity: 'SR', name: 'Mèo thần tài', emoji: '😺', goldBonus: 0.05, desc: 'Vẫy tay gọi vàng' }),
  c({ id: 'pet_slime_crystal', kind: 'pet', rarity: 'SR', name: 'Slime pha lê', emoji: '💎', goldBonus: 0.03, xpBonus: 0.03, desc: 'Lấp lánh như kim cương' }),
  c({ id: 'pet_dragon', kind: 'pet', rarity: 'SSR', name: 'Rồng bé', emoji: '🐲', goldBonus: 0.04, xpBonus: 0.04, desc: 'Phun lửa tí hon' }),
  c({ id: 'pet_unicorn', kind: 'pet', rarity: 'SSR', name: 'Kỳ lân con', emoji: '🦄', goldBonus: 0.03, xpBonus: 0.05, desc: 'Sừng vàng phát sáng' }),
  c({ id: 'pet_phoenix', kind: 'pet', rarity: 'SSR', name: 'Phượng hoàng con', emoji: '🐦‍🔥', goldBonus: 0.05, xpBonus: 0.03, desc: 'Lông vũ rực lửa' }),
  c({ id: 'pet_dragon_dark', kind: 'pet', rarity: 'UR', name: 'Hắc long', emoji: '🖤', goldBonus: 0.06, xpBonus: 0.06, desc: 'Rồng đen huyền thoại' }),
  c({ id: 'pet_kitsune', kind: 'pet', rarity: 'UR', name: 'Cửu vĩ hồ', emoji: '🦊', goldBonus: 0.07, xpBonus: 0.05, desc: 'Cáo chín đuôi linh thiêng' }),
  c({ id: 'pet_solar_phoenix', kind: 'pet', rarity: 'MYTHIC', name: 'Tiểu Phượng Hoàng Nhật Thực', emoji: '🐦‍🔥', speed: 0.02, goldBonus: 0.08, xpBonus: 0.07, desc: 'Phượng hoàng con ánh vàng hồng của Đảo Ảo Ảnh · +8% vàng, +7% XP' }),
  c({ id: 'pet_nebula_jelly', kind: 'pet', rarity: 'UR', name: 'Sứa Tinh Vân Dạ Quang', emoji: '🪼', speed: 0.02, goldBonus: 0.06, xpBonus: 0.07, desc: 'Sứa vũ trụ phát sáng kéo đuôi bụi sao lấp lánh · +6% vàng, +7% XP' }),

  // ---------------- mũ
  c({ id: 'hat_bucket_angler', kind: 'hat', rarity: 'N', name: 'Mũ Bucket Cần Thủ', emoji: '🎣', desc: 'Mũ tai bèo kaki gắn mồi câu giả cực chuẩn ngư phủ' }),
  c({ id: 'hat_sunhat_ribbon', kind: 'hat', rarity: 'N', name: 'Mũ Rơm Ruy-Băng', emoji: '👒', desc: 'Mũ rộng vành thắt nơ lụa dịu dàng che nắng ven hồ' }),
  c({ id: 'hat_straw', kind: 'hat', rarity: 'N', name: 'Mũ rơm', emoji: '👒', def: 1, desc: 'Mũ rơm dã ngoại thoáng mát' }),
  c({ id: 'hat_nonla', kind: 'hat', rarity: 'N', name: 'Nón lá', emoji: '🎍', def: 1, desc: 'Đậm chất sông nước Việt Nam' }),
  c({ id: 'hat_beanie', kind: 'hat', rarity: 'R', name: 'Mũ len đỏ', emoji: '🧶', def: 2, desc: 'Ấm áp mùa đông bên hồ băng' }),
  c({ id: 'hat_cap', kind: 'hat', rarity: 'R', name: 'Mũ lưỡi trai', emoji: '🧢', def: 2, desc: 'Thể thao năng động' }),
  c({ id: 'hat_cat_ears', kind: 'hat', rarity: 'R', name: 'Mũ Tai Mèo Bông', emoji: '🐱', xpBonus: 0.01, desc: 'Tai mèo mềm mịn dễ thương · +1% XP' }),
  c({ id: 'hat_captain', kind: 'hat', rarity: 'SR', name: 'Mũ Thuyền Trưởng', emoji: '⚓', goldBonus: 0.015, desc: 'Uy phong chèo thuyền ra khơi · +1.5% vàng' }),
  c({ id: 'hat_bow', gender: 'f', kind: 'hat', rarity: 'R', name: 'Nơ hồng', emoji: '🎀', def: 1, xpBonus: 0.01, desc: 'Xinh xắn · +1% XP' }),
  c({ id: 'hat_wizard', kind: 'hat', rarity: 'SR', name: 'Mũ phù thủy', emoji: '🧙', def: 3, xpBonus: 0.015, desc: 'Có ngôi sao lấp lánh · +1.5% XP' }),
  c({ id: 'hat_knight', kind: 'hat', rarity: 'SR', name: 'Mũ hiệp sĩ', emoji: '⛑️', def: 5, desc: 'Sắt nguyên khối' }),
  c({ id: 'hat_tophat', kind: 'hat', rarity: 'SSR', name: 'Mũ chóp ảo thuật', emoji: '🎩', def: 4, goldBonus: 0.02, desc: 'Lôi ra cả thỏ lẫn vàng · +2% vàng' }),
  c({ id: 'hat_crown', kind: 'hat', rarity: 'UR', name: 'Vương miện Ngư Vương', emoji: '👑', def: 8, goldBonus: 0.025, xpBonus: 0.025, desc: 'Dành cho Ngư Vương · +2.5% vàng, +2.5% XP' }),
  c({ id: 'hat_beret_paris', kind: 'hat', rarity: 'R', name: 'Mũ Beret Pháp Thanh Lịch', emoji: '🎨', def: 1, xpBonus: 0.01, desc: 'Mũ nồi len hồng dâu đậm chất nghệ sĩ Paris · +1% XP' }),
  c({ id: 'hat_cowboy', kind: 'hat', rarity: 'R', name: 'Mũ Cao Bồi Thảo Nguyên', emoji: '🤠', def: 2, goldBonus: 0.01, desc: 'Mũ da lộn vành cong đai khóa vàng phong trần · +1% vàng' }),
  c({ id: 'hat_bunny_ears', kind: 'hat', rarity: 'SR', name: 'Mũ Tai Thỏ Bông Mềm', emoji: '🐰', speed: 0.01, xpBonus: 0.015, desc: 'Mũ len trắng hồng có đôi tai thỏ bông siêu cưng · +1.5% XP' }),
  c({ id: 'hat_lotus_band', kind: 'hat', rarity: 'SR', name: 'Băng Đô Hoa Sen Ngọc', emoji: '🪷', goldBonus: 0.015, xpBonus: 0.01, desc: 'Băng đô ngọc bích điểm đóa sen hồng thanh tao · +1.5% vàng' }),
  c({ id: 'hat_pirate', kind: 'hat', rarity: 'SSR', name: 'Mũ Thuyền Trưởng Hải Tặc', emoji: '🏴‍☠️', def: 5, goldBonus: 0.025, desc: 'Mũ ba góc viền vàng lông đỏ uy dũng săn kho báu · +2.5% vàng' }),
  c({ id: 'hat_coral_tiara', kind: 'hat', rarity: 'UR', name: 'Vương Miện San Hô Ngọc Trai', emoji: '🪸', def: 7, goldBonus: 0.025, xpBonus: 0.025, desc: 'Vương miện san hô nạm ngọc trai rực rỡ của biển cả · +2.5% vàng & XP' }),
  c({ id: 'hat_aurora_halo', kind: 'hat', rarity: 'MYTHIC', name: 'Vòng Hào Quang Cực Quang', emoji: '✨', def: 10, goldBonus: 0.03, xpBonus: 0.03, desc: 'Vòng tinh thể cực quang lơ lửng tỏa sáng huyền thoại · +3% vàng & XP' }),
  c({ id: 'hat_sunset_halo', kind: 'hat', rarity: 'UR', name: 'Vòng Hào Quang Hoàng Hôn', emoji: '🌅', def: 8, goldBonus: 0.028, xpBonus: 0.022, desc: 'Vầng thái dương vàng hồng lơ lửng nạm ngọc hổ phách · +2.8% vàng, +2.2% XP' }),
  c({ id: 'hat_starfall_tiara', kind: 'hat', rarity: 'UR', name: 'Vương Miện Sao Băng', emoji: '🌠', def: 8, goldBonus: 0.022, xpBonus: 0.028, desc: 'Vương miện pha lê tinh tú đính mảnh sao băng lam tím · +2.2% vàng, +2.8% XP' }),
  c({ id: 'hat_master_beret', kind: 'hat', rarity: 'SR', name: 'Mũ Beret Đại Sư Cần Thủ', emoji: '👑', def: 4, goldBonus: 0.02, xpBonus: 0.02, desc: 'Mũ nồi nhung xanh viền chỉ vàng gắn huy hiệu Đại Sư · +2% vàng & XP' }),

  // ---------------- áo câu cá & thời trang
  c({ id: 'top_angler_vest', kind: 'top', rarity: 'N', name: 'Áo Ghile Cần Thủ', emoji: '🦺', desc: 'Áo khoác nhiều túi đựng mồi chuyên nghiệp kèm dây đeo thẻ câu' }),
  c({ id: 'top_raincoat', kind: 'top', rarity: 'N', name: 'Áo Mưa Vàng Năng Động', emoji: '🧥', desc: 'Áo khoác chống thấm màu vàng rực rỡ cho ngày mưa câu cá' }),
  c({ id: 'top_hawaii', kind: 'top', rarity: 'N', name: 'Sơ Mi Hawaii Nhiệt Đới', emoji: '🌺', desc: 'Áo sơ mi hoa biển tươi mát, chuẩn phong cách Vịnh San Hô' }),
  c({ id: 'top_sundress_daisy', kind: 'top', rarity: 'N', name: 'Váy Yếm Hoa Cúc', emoji: '🌼', desc: 'Váy yếm cotton nhẹ nhàng điểm hoa cúc trắng ven đầm sen' }),
  c({ id: 'top_cozy_knit', kind: 'top', rarity: 'R', name: 'Áo Len Cổ Lọ Mùa Đông', emoji: '🧶', xpBonus: 0.01, desc: 'Áo len đan ấm áp khi săn cá vùng thác băng' }),
  c({ id: 'top_captain_coat', kind: 'top', rarity: 'SR', name: 'Áo Khoác Thuyền Trưởng', emoji: '⚓', goldBonus: 0.015, desc: 'Áo hải quân viền vàng đầy khí chất đại dương' }),
  c({ id: 'top_kimono_summer', kind: 'top', rarity: 'SR', name: 'Yukata Lễ Hội Đêm Hè', emoji: '🎐', goldBonus: 0.01, xpBonus: 0.01, desc: 'Trang phục lễ hội mùa hè họa tiết sóng nước & hoa sen' }),
  c({ id: 'top_tee', kind: 'top', rarity: 'N', name: 'Áo thun trắng', emoji: '👕', desc: 'Đơn giản mà đẹp' }),
  c({ id: 'top_tee_green', kind: 'top', rarity: 'N', name: 'Áo thun xanh lá', emoji: '🟩', desc: 'Tươi mát' }),
  c({ id: 'top_apron', kind: 'top', rarity: 'N', name: 'Tạp dề nhà bếp', emoji: '🧑‍🍳', desc: 'Đầu bếp tại gia' }),
  c({ id: 'top_hoodie', kind: 'top', rarity: 'R', name: 'Áo hoodie đỏ', emoji: '🧥', desc: 'Phong cách đường phố' }),
  c({ id: 'top_hoodie_black', kind: 'top', rarity: 'R', name: 'Hoodie đen', emoji: '🖤', desc: 'Ngầu lòi' }),
  c({ id: 'top_sailor', kind: 'top', rarity: 'R', name: 'Áo thủy thủ', emoji: '⚓', desc: 'Cổ xanh, nơ đỏ' }),
  c({ id: 'top_denim', kind: 'top', rarity: 'R', name: 'Áo khoác jean', emoji: '🧑‍🎤', def: 1, desc: 'Bụi bặm · +1 phòng thủ' }),
  c({ id: 'top_suit', kind: 'top', rarity: 'SR', name: 'Vest lịch lãm', emoji: '🤵', def: 1, goldBonus: 0.01, desc: 'Sang trọng · +1% vàng' }),
  c({ id: 'top_aodai', gender: 'f', kind: 'top', rarity: 'SR', name: 'Áo dài đỏ', emoji: '👘', goldBonus: 0.015, desc: 'Nét đẹp Việt · +1.5% vàng' }),
  c({ id: 'top_aodai_white', gender: 'f', kind: 'top', rarity: 'SR', name: 'Áo dài trắng', emoji: '🤍', xpBonus: 0.015, desc: 'Nữ sinh thanh lịch · +1.5% XP' }),
  c({ id: 'top_dress', gender: 'f', kind: 'top', rarity: 'SR', name: 'Váy tiểu thư', emoji: '👗', goldBonus: 0.01, xpBonus: 0.01, desc: 'Bồng bềnh duyên dáng' }),
  c({ id: 'top_mage', kind: 'top', rarity: 'SR', name: 'Áo choàng pháp sư', emoji: '🔮', xpBonus: 0.015, desc: 'Thêu sao bạc · +1.5% XP' }),
  c({ id: 'top_royal', kind: 'top', rarity: 'SSR', name: 'Hoàng bào', emoji: '🫅', goldBonus: 0.02, xpBonus: 0.02, desc: 'Áo vua kèm áo choàng' }),
  c({ id: 'top_shadow', kind: 'top', rarity: 'SSR', name: 'Áo choàng bóng đêm', emoji: '🥷', def: 2, xpBonus: 0.025, desc: 'Ẩn mình trong màn đêm' }),
  c({ id: 'top_queen', gender: 'f', kind: 'top', rarity: 'SSR', name: 'Áo dài hoàng hậu', emoji: '👸', goldBonus: 0.025, xpBonus: 0.015, desc: 'Vàng son lộng lẫy' }),
  c({ id: 'top_dragonrobe', kind: 'top', rarity: 'UR', name: 'Long bào', emoji: '🐉', def: 3, goldBonus: 0.03, xpBonus: 0.03, desc: 'Thêu rồng vàng chín tầng' }),
  // đồ riêng nam
  c({ id: 'top_aodai_nam', gender: 'm', kind: 'top', rarity: 'SR', name: 'Áo dài khăn đóng', emoji: '🎎', goldBonus: 0.015, desc: 'Nam nhi đất Việt · +1.5% vàng' }),
  c({ id: 'top_prince', gender: 'm', kind: 'top', rarity: 'SSR', name: 'Lễ phục hoàng tử', emoji: '🤴', goldBonus: 0.025, xpBonus: 0.015, desc: 'Áo trắng viền vàng, choàng lam' }),
  // đồ riêng nữ
  c({ id: 'top_blouse', gender: 'f', kind: 'top', rarity: 'N', name: 'Áo blouse hồng', emoji: '🎀', desc: 'Tay phồng, cổ sen' }),
  c({ id: 'top_princess', gender: 'f', kind: 'top', rarity: 'SSR', name: 'Đầm công chúa', emoji: '👸', goldBonus: 0.015, xpBonus: 0.025, desc: 'Váy dài chấm gót lấp lánh' }),
  c({ id: 'top_holy', kind: 'top', rarity: 'UR', name: 'Thánh y ánh sáng', emoji: '✨', def: 5, goldBonus: 0.02, xpBonus: 0.035, desc: 'Giáp lễ của thánh kỵ sĩ' }),
  c({ id: 'top_plaid_shirt', kind: 'top', rarity: 'N', name: 'Áo Sơ Mi Kẻ Caro Năng Động', emoji: '👔', desc: 'Áo sơ mi flannel kẻ caro trẻ trung, phối đồ cực dễ' }),
  c({ id: 'top_cardigan_cream', kind: 'top', rarity: 'R', name: 'Áo Khoác Len Cardigan Kem', emoji: '🧶', xpBonus: 0.01, desc: 'Áo len dệt màu kem dịu mắt, phong cách dịu dàng · +1% XP' }),
  c({ id: 'top_bomber_street', kind: 'top', rarity: 'R', name: 'Áo Khoác Bomber Đường Phố', emoji: '🧥', def: 1, speed: 0.01, desc: 'Áo bomber hai tông cá tính chuẩn street-style · +1% tốc độ' }),
  c({ id: 'top_rainbow_rain', kind: 'top', rarity: 'SR', name: 'Áo Choàng Mưa Cầu Vồng', emoji: '🌈', goldBonus: 0.01, xpBonus: 0.015, desc: 'Áo choàng mưa pastel 7 sắc lấp lánh sau cơn mưa · +1% vàng, +1.5% XP' }),
  c({ id: 'top_hanbok_royal', gender: 'f', kind: 'top', rarity: 'SR', name: 'Áo Hanbok Cung Đình', emoji: '👘', goldBonus: 0.015, xpBonus: 0.01, desc: 'Hanbok lụa đào thêu chỉ vàng uyển chuyển quý phái · +1.5% vàng, +1% XP' }),
  c({ id: 'top_sakura_kimono', kind: 'top', rarity: 'SSR', name: 'Kimono Hoa Anh Đào Hoàng Gia', emoji: '🌸', goldBonus: 0.025, xpBonus: 0.025, desc: 'Kimono lụa hoa anh đào thắt obi gấm đỏ sang trọng · +2.5% vàng & XP' }),
  c({ id: 'top_admiral_coat', kind: 'top', rarity: 'SSR', name: 'Áo Khoác Đô Đốc Đại Dương', emoji: '⚓', def: 4, goldBonus: 0.03, desc: 'Lễ phục trắng viền vàng kèm áo choàng Đô Đốc oai phong · +3% vàng' }),
  c({ id: 'top_galaxy_tuxedo', kind: 'top', rarity: 'UR', name: 'Lễ Phục Tinh Tú Ngân Hà', emoji: '🌌', def: 5, goldBonus: 0.03, xpBonus: 0.03, desc: 'Lễ phục nhung đêm dệt ánh sao lấp lánh vũ trụ · +3% vàng & XP' }),
  c({ id: 'top_aurora_empress', kind: 'top', rarity: 'MYTHIC', name: 'Thiên Y Cực Quang Tối Thượng', emoji: '💫', def: 8, goldBonus: 0.04, xpBonus: 0.04, desc: 'Tuyệt tác thiên y dệt từ ánh sáng cực quang bất diệt · +4% vàng & XP' }),
  c({ id: 'top_sunset_cloak', kind: 'top', rarity: 'UR', name: 'Áo Choàng Ảo Ảnh Hoàng Hôn', emoji: '🌇', def: 6, goldBonus: 0.035, xpBonus: 0.03, desc: 'Áo choàng lụa hoàng hôn chuyển sắc cam đào viền vàng ròng · +3.5% vàng, +3% XP' }),
  c({ id: 'top_nebula_coat', kind: 'top', rarity: 'MYTHIC', name: 'Lễ Phục Tinh Vân Vô Cực', emoji: '🌌', def: 8, goldBonus: 0.04, xpBonus: 0.05, desc: 'Áo khoác dạ hội ngân hà lấp lánh bầu trời sao băng · +4% vàng, +5% XP' }),
  c({ id: 'top_master_jacket', kind: 'top', rarity: 'SSR', name: 'Áo Khoác Đại Sư Biển Cả', emoji: '🧥', def: 5, speed: 0.02, goldBonus: 0.03, xpBonus: 0.02, desc: 'Áo khoác hải quân hoàng gia thêu huân chương Đại Sư · +3% vàng, +2% XP' }),

  // ---------------- quần / váy
  c({ id: 'bottom_waders', kind: 'bottom', rarity: 'N', name: 'Quần Yếm Lội Nước', emoji: '👖', desc: 'Quần chống thấm chuyên dụng đứng mép nước câu cá cả ngày' }),
  c({ id: 'bottom_beach_shorts', kind: 'bottom', rarity: 'N', name: 'Quần Short Biển Xanh', emoji: '🩳', desc: 'Thoải mái, thoáng mát khi đi câu Vịnh San Hô' }),
  c({ id: 'bottom_denim_skirt', kind: 'bottom', rarity: 'N', name: 'Chân Váy Jean Xòe', emoji: '👗', desc: 'Chân váy năng động phối hợp với mọi kiểu áo' }),
  c({ id: 'bottom_shorts', kind: 'bottom', rarity: 'N', name: 'Quần short', emoji: '🩳', desc: 'Mát mẻ ngày hè' }),
  c({ id: 'bottom_jeans', kind: 'bottom', rarity: 'N', name: 'Quần jean', emoji: '👖', desc: 'Bụi bặm, năng động' }),
  c({ id: 'bottom_khaki', kind: 'bottom', rarity: 'N', name: 'Quần kaki', emoji: '🟫', desc: 'Gọn gàng' }),
  c({ id: 'bottom_skirt', gender: 'f', kind: 'bottom', rarity: 'R', name: 'Chân váy hồng', emoji: '🩰', desc: 'Xòe xinh xắn' }),
  c({ id: 'bottom_black', kind: 'bottom', rarity: 'R', name: 'Quần âu đen', emoji: '👔', desc: 'Đi cùng vest rất hợp' }),
  c({ id: 'bottom_pleat', gender: 'f', kind: 'bottom', rarity: 'SR', name: 'Váy xếp ly xanh', emoji: '🎽', xpBonus: 0.01, desc: 'Đồng phục học viện' }),
  c({ id: 'bottom_white', kind: 'bottom', rarity: 'SR', name: 'Quần lụa trắng', emoji: '🤍', goldBonus: 0.01, desc: 'Đi cùng áo dài' }),
  c({ id: 'bottom_cargo', gender: 'm', kind: 'bottom', rarity: 'R', name: 'Quần túi hộp', emoji: '🪖', def: 1, desc: 'Bụi bặm phong trần · +1 phòng thủ' }),
  c({ id: 'bottom_gown', gender: 'f', kind: 'bottom', rarity: 'SSR', name: 'Váy dạ hội tím', emoji: '💜', goldBonus: 0.015, desc: 'Lấp lánh ánh sao' }),
  c({ id: 'bottom_sport_shorts', kind: 'bottom', rarity: 'N', name: 'Quần Short Thể Thao Năng Động', emoji: '🩳', speed: 0.01, desc: 'Quần short viền sọc thoáng nhẹ chạy dọc bờ hồ · +1% tốc độ' }),
  c({ id: 'bottom_ripped_jeans', kind: 'bottom', rarity: 'R', name: 'Quần Jean Rách Cá Tính', emoji: '👖', speed: 0.01, desc: 'Quần denim rách gối cực ngầu đậm chất đường phố · +1% tốc độ' }),
  c({ id: 'bottom_plaid_skirt', gender: 'f', kind: 'bottom', rarity: 'SR', name: 'Chân Váy Caro Học Viện', emoji: '🎀', goldBonus: 0.01, xpBonus: 0.01, desc: 'Váy xếp ly kẻ caro đỏ vàng phong cách học viện · +1% vàng & XP' }),
  c({ id: 'bottom_mermaid_skirt', gender: 'f', kind: 'bottom', rarity: 'SSR', name: 'Chân Váy Tiên Cá Ngọc Trai', emoji: '🧜‍♀️', goldBonus: 0.02, xpBonus: 0.015, desc: 'Váy đuôi cá ánh ngọc bích điểm chuỗi ngọc trai biển · +2% vàng, +1.5% XP' }),
  c({ id: 'bottom_imperial_silk', kind: 'bottom', rarity: 'UR', name: 'Quần Lụa Thêu Rồng Đế Vương', emoji: '🐉', def: 4, goldBonus: 0.025, xpBonus: 0.02, desc: 'Quần lụa gấm đỏ thêu mây rồng vàng chuẩn hoàng tộc · +2.5% vàng, +2% XP' }),
  c({ id: 'bottom_nebula_skirt', gender: 'f', kind: 'bottom', rarity: 'MYTHIC', name: 'Váy Tinh Vân Ngân Hà', emoji: '🌌', speed: 0.02, goldBonus: 0.03, xpBonus: 0.03, desc: 'Váy tầng tinh vân lấp lánh cả dải ngân hà · +3% vàng & XP' }),
  c({ id: 'bottom_sunset_silk', kind: 'bottom', rarity: 'SSR', name: 'Quần Lụa Ánh Dương', emoji: '🧡', speed: 0.015, goldBonus: 0.02, xpBonus: 0.02, desc: 'Lụa đào hoàng hôn thắt đai vàng óng nhẹ bước trên biển gương · +2% vàng & XP' }),
  c({ id: 'bottom_starfall_silk', kind: 'bottom', rarity: 'UR', name: 'Quần Lụa Tinh Vân Sao Băng', emoji: '💫', speed: 0.02, goldBonus: 0.025, xpBonus: 0.025, desc: 'Lụa chàm đêm dệt chỉ bạc tinh tú dành cho cả nam & nữ · +2.5% vàng & XP' }),

  // ---------------- giày
  c({ id: 'shoes_rain_boots', kind: 'shoes', rarity: 'N', name: 'Ủng Cao Su Câu Cá', emoji: '🥾', speed: 0.01, desc: 'Ủng chống trơn trượt ven bến gỗ & bờ đá ẩm ướt' }),
  c({ id: 'shoes_sandals', kind: 'shoes', rarity: 'N', name: 'Sandal Bãi Biển', emoji: '🩴', speed: 0.01, desc: 'Nhẹ chân dạo bước trên bờ cát mịn' }),
  c({ id: 'shoes_sneaker', kind: 'shoes', rarity: 'N', name: 'Giày thể thao', emoji: '👟', speed: 0.01, desc: 'Chạy êm chân' }),
  c({ id: 'shoes_boots', kind: 'shoes', rarity: 'R', name: 'Bốt da nâu', emoji: '🥾', def: 1, speed: 0.01, desc: 'Leo núi thoải mái' }),
  c({ id: 'shoes_red', gender: 'f', kind: 'shoes', rarity: 'R', name: 'Giày đỏ', emoji: '👠', speed: 0.02, desc: 'Nổi bật giữa đám đông' }),
  c({ id: 'shoes_loafer', gender: 'm', kind: 'shoes', rarity: 'R', name: 'Giày tây da', emoji: '👞', speed: 0.02, desc: 'Lịch lãm từng bước' }),
  c({ id: 'shoes_black', kind: 'shoes', rarity: 'SR', name: 'Bốt chiến binh', emoji: '🖤', def: 2, speed: 0.02, desc: 'Đế thép chắc chắn' }),
  c({ id: 'shoes_gold', kind: 'shoes', rarity: 'SSR', name: 'Giày vàng', emoji: '✨', speed: 0.03, goldBonus: 0.01, desc: 'Bước tới đâu vàng tới đó' }),
  c({ id: 'shoes_glass', gender: 'f', kind: 'shoes', rarity: 'UR', name: 'Giày thủy tinh', emoji: '🩵', speed: 0.04, xpBonus: 0.02, desc: 'Của nàng công chúa' }),
  c({ id: 'shoes_shark_slides', kind: 'shoes', rarity: 'N', name: 'Dép Lê Cá Mập Siêu Cưng', emoji: '🦈', speed: 0.01, desc: 'Dép đi biển hình chú cá mập há miệng cực êm chân · +1% tốc độ' }),
  c({ id: 'shoes_canvas_cream', kind: 'shoes', rarity: 'N', name: 'Giày Vải Canvas Kem', emoji: '👟', speed: 0.01, desc: 'Giày vải màu kem tối giản, hợp mọi phong cách dạo phố · +1% tốc độ' }),
  c({ id: 'shoes_neon_sneaker', kind: 'shoes', rarity: 'R', name: 'Giày Sneaker Neon Đường Phố', emoji: '⚡', speed: 0.02, xpBonus: 0.005, desc: 'Sneaker đen đế phát sáng neon siêu nổi bật · +2% tốc độ' }),
  c({ id: 'shoes_pearl_heels', gender: 'f', kind: 'shoes', rarity: 'SR', name: 'Giày Ngọc Trai Quý Cô', emoji: '👠', speed: 0.025, goldBonus: 0.01, desc: 'Giày cao gót lụa hồng quai ngọc trai sang chảnh · +2.5% tốc độ, +1% vàng' }),
  c({ id: 'shoes_arctic_boots', kind: 'shoes', rarity: 'SR', name: 'Bốt Tuyết Lông Cừu Bắc Cực', emoji: '🥾', def: 3, speed: 0.025, desc: 'Bốt lót lông cừu trắng ấm áp vượt băng giá · +3 phòng thủ, +2.5% tốc độ' }),
  c({ id: 'shoes_hermes_wings', kind: 'shoes', rarity: 'SSR', name: 'Giày Cánh Thần Hermes', emoji: '🪽', speed: 0.04, xpBonus: 0.015, desc: 'Đôi hài vàng mọc cánh trắng lướt đi như gió · +4% tốc độ, +1.5% XP' }),
  c({ id: 'shoes_aurora_royal', kind: 'shoes', rarity: 'MYTHIC', name: 'Hài Tinh Tú Cực Quang', emoji: '🌟', speed: 0.05, goldBonus: 0.02, xpBonus: 0.02, desc: 'Hài pha lê ánh cực quang bước chân lưu lại ánh sao · +5% tốc độ, +2% vàng & XP' }),
  c({ id: 'shoes_sunset_sandals', kind: 'shoes', rarity: 'SSR', name: 'Sandal Gương Vàng', emoji: '🩴', speed: 0.035, goldBonus: 0.015, xpBonus: 0.015, desc: 'Sandal quai lụa vàng hồng lướt êm trên bãi cát hoàng hôn · +3.5% tốc độ, +1.5% vàng & XP' }),
  c({ id: 'shoes_starlight_boots', kind: 'shoes', rarity: 'SSR', name: 'Bốt Ánh Sao Ngân Hà', emoji: '🥾', def: 3, speed: 0.04, goldBonus: 0.015, xpBonus: 0.015, desc: 'Bốt da chàm viền pha lê lam tỏa ánh sao mỗi bước chân · +4% tốc độ, +1.5% vàng & XP' }),

  // ---------------- trang sức & kính
  c({ id: 'face_angler_shades', kind: 'face', rarity: 'N', name: 'Kính Phân Cực Cần Thủ', emoji: '🕶️', desc: 'Chống chói mặt nước, nhìn rõ bóng cá bơi dưới đáy hồ' }),
  c({ id: 'face_round', kind: 'face', rarity: 'N', name: 'Kính tròn', emoji: '👓', desc: 'Thư sinh' }),
  c({ id: 'ear_gold', kind: 'ear', rarity: 'R', name: 'Bông tai vàng', emoji: '🟡', goldBonus: 0.005, desc: '+0.5% vàng' }),
  c({ id: 'neck_gold', kind: 'neck', rarity: 'R', name: 'Dây chuyền vàng', emoji: '📿', goldBonus: 0.01, desc: '+1% vàng' }),
  c({ id: 'face_sun', kind: 'face', rarity: 'R', name: 'Kính râm', emoji: '🕶️', desc: 'Ngầu lòi' }),
  c({ id: 'ear_pearl', kind: 'ear', rarity: 'SR', name: 'Bông tai ngọc trai', emoji: '⚪', xpBonus: 0.01, desc: '+1% XP' }),
  c({ id: 'neck_ruby', kind: 'neck', rarity: 'SR', name: 'Mặt dây ruby', emoji: '❤️', xpBonus: 0.015, desc: '+1.5% XP' }),
  c({ id: 'face_heart', kind: 'face', rarity: 'SR', name: 'Kính trái tim', emoji: '😍', goldBonus: 0.01, desc: 'Đáng yêu · +1% vàng' }),
  c({ id: 'neck_jade', kind: 'neck', rarity: 'SSR', name: 'Ngọc bội', emoji: '💚', goldBonus: 0.02, xpBonus: 0.02, desc: 'Ngọc quý gia truyền' }),
  c({ id: 'neck_diamond', kind: 'neck', rarity: 'UR', name: 'Dây chuyền kim cương', emoji: '💎', goldBonus: 0.025, xpBonus: 0.025, desc: 'Sáng chói cả khu phố' }),
  c({ id: 'neck_shell', kind: 'neck', rarity: 'N', name: 'Vòng vỏ sò', emoji: '🐚', goldBonus: 0.005, desc: 'Nhặt ở bãi biển hồ câu' }),
  c({ id: 'neck_silver', kind: 'neck', rarity: 'N', name: 'Dây chuyền bạc', emoji: '🔗', xpBonus: 0.005, desc: '+0.5% XP' }),
  c({ id: 'ear_silver', kind: 'ear', rarity: 'N', name: 'Khuyên bạc', emoji: '⚪', goldBonus: 0.005, desc: 'Đơn giản mà tinh tế' }),
  c({ id: 'face_star', kind: 'face', rarity: 'R', name: 'Kính ngôi sao', emoji: '🤩', xpBonus: 0.005, desc: 'Ngôi sao sân khấu · +0.5% XP' }),
  c({ id: 'ear_ruby', kind: 'ear', rarity: 'SR', name: 'Bông tai ruby', emoji: '🔴', goldBonus: 0.01, desc: '+1% vàng' }),
  c({ id: 'face_gold', kind: 'face', rarity: 'SSR', name: 'Kính gọng vàng', emoji: '🧐', goldBonus: 0.015, xpBonus: 0.01, desc: 'Phong thái quý tộc' }),
  c({ id: 'ear_star', kind: 'ear', rarity: 'SSR', name: 'Bông tai sao băng', emoji: '🌠', xpBonus: 0.015, desc: 'Lấp lánh như sao trời' }),
  c({ id: 'ear_diamond', kind: 'ear', rarity: 'UR', name: 'Bông tai kim cương', emoji: '💠', goldBonus: 0.02, xpBonus: 0.02, desc: 'Cặp đôi với dây chuyền kim cương' }),
  c({ id: 'face_cat_eye', kind: 'face', rarity: 'R', name: 'Kính Mắt Mèo Thời Thượng', emoji: '🕶️', goldBonus: 0.01, desc: 'Kính gọng mắt mèo quyến rũ đậm chất fashionista · +1% vàng' }),
  c({ id: 'face_venice_mask', kind: 'face', rarity: 'SSR', name: 'Mặt Nạ Dạ Hội Venice', emoji: '🎭', goldBonus: 0.02, xpBonus: 0.02, desc: 'Mặt nạ dạ vũ chạm vàng nạm ruby đầy bí ẩn · +2% vàng & XP' }),
  c({ id: 'neck_pearl_strand', kind: 'neck', rarity: 'SR', name: 'Chuỗi Ngọc Trai Biển Đông', emoji: '📿', goldBonus: 0.015, xpBonus: 0.01, desc: 'Chuỗi ngọc trai biển sâu sáng bóng quý phái · +1.5% vàng, +1% XP' }),
  c({ id: 'neck_ocean_heart', kind: 'neck', rarity: 'MYTHIC', name: 'Trái Tim Đại Dương Huyền Thoại', emoji: '💙', goldBonus: 0.03, xpBonus: 0.03, desc: 'Viên lam ngọc hình trái tim huyền thoại viền kim cương · +3% vàng & XP' }),
  c({ id: 'ear_coral_drop', kind: 'ear', rarity: 'SR', name: 'Khuyên San Hô Hoàng Hôn', emoji: '🪸', goldBonus: 0.01, xpBonus: 0.01, desc: 'Khuyên tai nhánh san hô cam hồng điểm ngọc trai · +1% vàng & XP' }),
  c({ id: 'neck_sun_crystal', kind: 'neck', rarity: 'SSR', name: 'Dây Chuyền Tinh Thể Mặt Trời', emoji: '☀️', goldBonus: 0.02, xpBonus: 0.015, desc: 'Viên pha lê hổ phách nhốt tia nắng nhật thực ấm áp · +2% vàng, +1.5% XP' }),
  c({ id: 'ear_astral_drop', kind: 'ear', rarity: 'SSR', name: 'Khuyên Tai Giọt Tinh Tú', emoji: '✨', goldBonus: 0.015, xpBonus: 0.02, desc: 'Giọt pha lê ánh trăng lơ lửng đung đưa theo gió đêm · +1.5% vàng, +2% XP' }),
  c({ id: 'face_aurora_shades', kind: 'face', rarity: 'SR', name: 'Kính Râm Cực Quang', emoji: '🕶️', goldBonus: 0.015, xpBonus: 0.015, desc: 'Tròng phân cực chuyển sắc cực quang chuẩn Đại Sư Cần Thủ · +1.5% vàng & XP' }),

  // ---------------- ba-lô / giỏ cá đeo lưng
  c({ id: 'back_creel', kind: 'back', rarity: 'N', name: 'Giỏ Đựng Cá Đan Mây', emoji: '🧺', desc: 'Giỏ mây truyền thống đeo hông giữ cá tươi rói' }),
  c({ id: 'back_tackle_pack', kind: 'back', rarity: 'N', name: 'Ba-lô Đồ Câu Chuyên Dụng', emoji: '🎒', speed: 0.01, desc: 'Ba-lô gọn nhẹ đựng đủ hộp mồi và phụ kiện câu' }),
  c({ id: 'back_rod_tube', kind: 'back', rarity: 'R', name: 'Ống Đựng Cần Thể Thao', emoji: '筒', speed: 0.015, desc: 'Ống đeo chéo chống sốc dành cho dân câu chuyên nghiệp' }),
  c({ id: 'back_lifebuoy', kind: 'back', rarity: 'R', name: 'Phao Cứu Sinh Đỏ Trắng', emoji: '🛟', goldBonus: 0.01, desc: 'Phụ kiện biển cả siêu nổi bật khi đi tàu ra khơi' }),
  c({ id: 'back_shark_pack', kind: 'back', rarity: 'SR', name: 'Ba-lô Cá Mập Nhồi Bông', emoji: '🦈', goldBonus: 0.015, xpBonus: 0.015, desc: 'Chú cá mập xanh ôm lưng cực dễ thương · +1.5% vàng & XP' }),
  c({ id: 'back_cat_plush', kind: 'back', rarity: 'SR', name: 'Ba-lô Mèo Con Ôm Lưng', emoji: '🐱', goldBonus: 0.015, xpBonus: 0.015, desc: 'Chú mèo cam bông mềm bám chặt sau lưng cực đáng yêu · +1.5% vàng & XP' }),
  c({ id: 'back_panda_pack', kind: 'back', rarity: 'SR', name: 'Ba-lô Gấu Trúc Bông', emoji: '🐼', speed: 0.015, xpBonus: 0.02, desc: 'Gấu trúc bông ôm cành trúc xanh đi câu cùng bạn · +1.5% tốc độ, +2% XP' }),
  c({ id: 'back_treasure_chest', kind: 'back', rarity: 'SSR', name: 'Rương Kho Báu Đeo Lưng', emoji: '💰', def: 3, goldBonus: 0.025, desc: 'Rương vàng đầy ắp châu báu hải tặc tỏa sáng rực rỡ · +2.5% vàng' }),
  c({ id: 'back_aurora_orb', kind: 'back', rarity: 'MYTHIC', name: 'Tinh Cầu Cực Quang Hộ Thể', emoji: '🔮', speed: 0.03, goldBonus: 0.03, xpBonus: 0.03, desc: 'Tinh cầu vũ trụ xoay vòng cực quang bảo hộ huyền thoại · +3% tốc độ, +3% vàng & XP' }),
  c({ id: 'back_trophy_quiver', kind: 'back', rarity: 'SSR', name: 'Ống Cần Vinh Danh Vàng', emoji: '🏆', def: 3, speed: 0.02, goldBonus: 0.025, xpBonus: 0.02, desc: 'Ống đeo lưng mạ vàng gắn cúp quán quân của Đại Sư Cần Thủ · +2.5% vàng, +2% XP' }),

  // ---------------- 🎁 17 MÓN ĐỘC QUYỀN MỞ HỘP THỜI TRANG (KHÔNG BÁN THẲNG!)
  // Bộ Thanh Long Thủy Cung (Độc Quyền Hộp)
  c({ id: 'hat_jade_dragon_crown', kind: 'hat', rarity: 'MYTHIC', boxOnly: true, name: 'Mũ Long Vương Ngọc Bích', emoji: '🐉', def: 10, goldBonus: 0.035, xpBonus: 0.035, desc: 'Độc quyền Hộp Thời Trang — vương miện sừng thanh long nạm ngọc bích phát quang · +3.5% vàng & XP' }),
  c({ id: 'top_jade_emperor_robe', kind: 'top', rarity: 'MYTHIC', boxOnly: true, name: 'Long Cẩm Thanh Ngọc Bào', emoji: '🐉', def: 9, goldBonus: 0.045, xpBonus: 0.045, desc: 'Độc quyền Hộp Thời Trang — chiến bào gấm ngọc bích thêu rồng vàng & áo choàng lụa lam · +4.5% vàng & XP' }),
  c({ id: 'bottom_jade_dragon_silk', kind: 'bottom', rarity: 'UR', boxOnly: true, name: 'Quần Lụa Thanh Long', emoji: '🐉', def: 4, speed: 0.02, goldBonus: 0.025, xpBonus: 0.025, desc: 'Độc quyền Hộp Thời Trang — quần gấm ngọc lam viền chỉ vàng hoàng gia · +2.5% vàng & XP' }),
  c({ id: 'shoes_cloud_stepper', kind: 'shoes', rarity: 'UR', boxOnly: true, name: 'Hài Đạp Vân Ngọc Bích', emoji: '☁️', speed: 0.045, goldBonus: 0.02, xpBonus: 0.02, desc: 'Độc quyền Hộp Thời Trang — đôi hài mây ngọc bích lướt gió trên mặt nước · +4.5% tốc, +2% vàng & XP' }),
  c({ id: 'neck_dragon_pearl', kind: 'neck', rarity: 'MYTHIC', boxOnly: true, name: 'Ngọc Bội Long Châu Thần Hải', emoji: '🟢', goldBonus: 0.035, xpBonus: 0.035, desc: 'Độc quyền Hộp Thời Trang — viên Long Châu xanh ngọc bọc rồng vàng hộ mệnh · +3.5% vàng & XP' }),

  // Bộ Huyết Nguyệt Hoa Thần (Độc Quyền Hộp)
  c({ id: 'hat_crimson_moon_veil', kind: 'hat', rarity: 'UR', boxOnly: true, name: 'Trâm Nguyệt Hoa Huyết Ngọc', emoji: '🌙', def: 8, goldBonus: 0.028, xpBonus: 0.028, desc: 'Độc quyền Hộp Thời Trang — trâm trăng khuyết hồng ngọc điểm hoa trà phát sáng · +2.8% vàng & XP' }),
  c({ id: 'top_crimson_moon_kimono', kind: 'top', rarity: 'MYTHIC', boxOnly: true, name: 'Lễ Phục Huyết Nguyệt Hoa Thần', emoji: '🌺', def: 8, goldBonus: 0.045, xpBonus: 0.04, desc: 'Độc quyền Hộp Thời Trang — lễ phục lụa đỏ thẫm viền vàng ánh trăng huyết nguyệt · +4.5% vàng, +4% XP' }),
  c({ id: 'bottom_moonlight_tulle', gender: 'f', kind: 'bottom', rarity: 'SSR', boxOnly: true, name: 'Váy Xòe Ánh Trăng Huyền', emoji: '🌙', speed: 0.015, goldBonus: 0.022, xpBonus: 0.02, desc: 'Độc quyền Hộp Thời Trang — váy voan đêm tím hồng điểm bụi sao rơi · +2.2% vàng, +2% XP' }),
  c({ id: 'shoes_ruby_slippers', kind: 'shoes', rarity: 'SSR', boxOnly: true, name: 'Hài Hồng Ngọc Dạ Vũ', emoji: '👠', speed: 0.038, goldBonus: 0.018, xpBonus: 0.015, desc: 'Độc quyền Hộp Thời Trang — hài nhung đỏ nạm hồng ngọc dạ hội hoàng gia · +3.8% tốc, +1.8% vàng' }),
  c({ id: 'ear_eclipse_crystal', kind: 'ear', rarity: 'UR', boxOnly: true, name: 'Khuyên Tai Nhật Thực Pha Lê', emoji: '🌘', goldBonus: 0.022, xpBonus: 0.022, desc: 'Độc quyền Hộp Thời Trang — đôi khuyên mặt trời & trăng khuyết pha lê phát sáng · +2.2% vàng & XP' }),

  // Dàn Thời Trang Viễn Dương & Tinh Tú (Độc Quyền Hộp)
  c({ id: 'hat_astral_fedora', kind: 'hat', rarity: 'SSR', boxOnly: true, name: 'Mũ Phớt Tinh Vân Hoàng Kim', emoji: '🎩', def: 5, goldBonus: 0.025, xpBonus: 0.02, desc: 'Độc quyền Hộp Thời Trang — mũ phớt nhung tím gài lông sao vàng lấp lánh · +2.5% vàng, +2% XP' }),
  c({ id: 'top_phantom_corsair', kind: 'top', rarity: 'UR', boxOnly: true, name: 'Áo Choàng Ma Tặc Ngân Hà', emoji: '🏴‍☠️', def: 6, speed: 0.02, goldBonus: 0.035, xpBonus: 0.03, desc: 'Độc quyền Hộp Thời Trang — áo khoác hải tặc nhung đen viền điện lam bí ẩn · +3.5% vàng, +3% XP' }),
  c({ id: 'bottom_corsair_trousers', kind: 'bottom', rarity: 'SR', boxOnly: true, name: 'Quần Chiến Bào Viễn Dương', emoji: '⚓', def: 2, speed: 0.015, goldBonus: 0.015, desc: 'Độc quyền Hộp Thời Trang — quần chiến bào hải tặc đai vàng khóa bạc · +1.5% tốc & vàng' }),
  c({ id: 'back_celestial_lantern', kind: 'back', rarity: 'MYTHIC', boxOnly: true, name: 'Đèn Lồng Tinh Tú Hộ Mệnh', emoji: '🏮', speed: 0.035, goldBonus: 0.035, xpBonus: 0.035, desc: 'Độc quyền Hộp Thời Trang — đèn lồng pha lê vàng lam lơ lửng tỏa sáng phía sau · +3.5% tốc, vàng & XP' }),
  c({ id: 'face_celestial_monocle', kind: 'face', rarity: 'UR', boxOnly: true, name: 'Kính Một Mắt Hoàng Gia Tinh Tú', emoji: '🧐', goldBonus: 0.025, xpBonus: 0.025, desc: 'Độc quyền Hộp Thời Trang — kính đơn vàng ròng gắn chuỗi sao lam quý tộc · +2.5% vàng & XP' }),

  // Cánh & Thú Cưng Tối Thượng (Độc Quyền Hộp)
  c({ id: 'wings_celestial_seraph', kind: 'wings', rarity: 'MYTHIC', boxOnly: true, name: 'Thiên Dực Thánh Quang Tinh Tú', emoji: '👼', speed: 0.15, goldBonus: 0.05, xpBonus: 0.05, desc: 'Độc quyền Hộp Thánh Dực — đôi cánh 6 lông vàng bạch kim rực hào quang thánh khiết · +15% tốc, +5% vàng & XP' }),
  c({ id: 'pet_celestial_dragon', kind: 'pet', rarity: 'MYTHIC', boxOnly: true, name: 'Thanh Long Ngọc Bích Hộ Chủ', emoji: '🐉', speed: 0.03, goldBonus: 0.08, xpBonus: 0.08, desc: 'Độc quyền Hộp Linh Thú — tiểu Thanh Long ngọc bích vảy vàng bay lượn hộ chủ · +3% tốc, +8% vàng & XP' }),
];

export const COSMETIC_BY_ID = Object.fromEntries(COSMETICS.map((c) => [c.id, c]));

/** món này nhân vật giới tính `g` có mặc được không (món không rõ id coi như không) */
export const fitsGender = (id: string | null | undefined, g: Gender) => {
  const d = id ? COSMETIC_BY_ID[id] : undefined;
  return !!d && (!d.gender || d.gender === g);
};

// ---------------- Hộp quà ngẫu nhiên ở Khu Mua Sắm (Cánh / Thú Cưng / Thời Trang / Mũ Nón / Trang Sức)

export type CosShop = 'wings' | 'pets' | 'fashion' | 'hats' | 'jewelry';
export const COS_SHOP_KINDS: Record<CosShop, CosmeticKind[]> = {
  wings: ['wings'],
  pets: ['pet'],
  fashion: ['top', 'bottom', 'shoes'],
  hats: ['hat'],
  jewelry: ['neck', 'ear', 'face'],
};

export interface CosBox {
  id: string;
  shop: CosShop;
  name: string;
  emoji: string;
  price: number;
  /** giá kim cương (hộp VIP) — có thì không bán bằng vàng */
  gems?: number;
  odds: Partial<Record<RodRarity, number>>;
  /** 3 bậc hộp: thường / bạc / VIP — quyết định màu khung */
  tier: 1 | 2 | 3;
}

const ODDS_1 = { N: 0.86, R: 0.125, SR: 0.0135, SSR: 0.0013, UR: 0.0002 };
const ODDS_2 = { N: 0.62, R: 0.305, SR: 0.066, SSR: 0.008, UR: 0.001 };
const ODDS_3 = { N: 0.36, R: 0.45, SR: 0.167, SSR: 0.02, UR: 0.003 };

export const COS_BOXES: CosBox[] = [
  { id: 'cbox_wing1', shop: 'wings', tier: 1, name: 'Hộp Lông Vũ', emoji: '🪶', price: 6500, odds: ODDS_1 },
  { id: 'cbox_wing2', shop: 'wings', tier: 2, name: 'Hộp Cánh Bạc', emoji: '🪽', price: 45000, odds: ODDS_2 },
  { id: 'cbox_wing3', shop: 'wings', tier: 3, name: 'Hộp Cánh Thần VIP', emoji: '👼', price: 0, gems: 50, odds: ODDS_3 },
  { id: 'cbox_pet1', shop: 'pets', tier: 1, name: 'Trứng Thú Cưng', emoji: '🥚', price: 8500, odds: ODDS_1 },
  { id: 'cbox_pet2', shop: 'pets', tier: 2, name: 'Trứng Bạc Lấp Lánh', emoji: '🪺', price: 55000, odds: ODDS_2 },
  { id: 'cbox_pet3', shop: 'pets', tier: 3, name: 'Trứng Rồng Hoàng Kim VIP', emoji: '🐉', price: 0, gems: 60, odds: ODDS_3 },
  { id: 'cbox_fash1', shop: 'fashion', tier: 1, name: 'Túi Mù Thời Trang', emoji: '🛍️', price: 3800, odds: ODDS_1 },
  { id: 'cbox_fash2', shop: 'fashion', tier: 2, name: 'Hộp Thời Trang Bạc', emoji: '🎁', price: 28000, odds: ODDS_2 },
  { id: 'cbox_fash3', shop: 'fashion', tier: 3, name: 'Rương Dạ Hội VIP', emoji: '💝', price: 0, gems: 40, odds: ODDS_3 },
  { id: 'cbox_hat1', shop: 'hats', tier: 1, name: 'Túi Mũ Bất Ngờ', emoji: '👒', price: 3400, odds: ODDS_1 },
  { id: 'cbox_hat2', shop: 'hats', tier: 2, name: 'Hộp Mũ Quý Ông', emoji: '🎩', price: 24000, odds: ODDS_2 },
  { id: 'cbox_hat3', shop: 'hats', tier: 3, name: 'Rương Vương Miện VIP', emoji: '👑', price: 0, gems: 40, odds: ODDS_3 },
  { id: 'cbox_jew1', shop: 'jewelry', tier: 1, name: 'Túi Nhung May Mắn', emoji: '👝', price: 4200, odds: ODDS_1 },
  { id: 'cbox_jew2', shop: 'jewelry', tier: 2, name: 'Hộp Ngọc Trai', emoji: '🦪', price: 32000, odds: ODDS_2 },
  { id: 'cbox_jew3', shop: 'jewelry', tier: 3, name: 'Két Kim Cương VIP', emoji: '💎', price: 0, gems: 50, odds: ODDS_3 },
];
export const COS_BOX_BY_ID = Object.fromEntries(COS_BOXES.map((b) => [b.id, b]));
/** trùng món đã có → đổi vàng */
export const COS_DUP_GOLD: Record<RodRarity, number> = { N: 450, R: 1600, SR: 5500, SSR: 18000, UR: 55000, MYTHIC: 180000 };

// ---------------- Cần câu: chỉ mở được từ hộp quà ngẫu nhiên

export type RodRarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';

export interface RodDef {
  id: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  /** cộng thêm vào độ rộng vùng xanh */
  zone: number;
  /** nhân tỉ lệ cá hiếm */
  rare: number;
  /** đẩy kích thước cá lên (0 = bình thường) */
  size: number;
  /** <1: kim chạy chậm hơn */
  slow: number;
  /** <1: cá cắn câu nhanh hơn */
  bite: number;
  /** <1: ít bị cá rỉa mồi / đứt dây hơn */
  miss: number;
  desc: string;
}

export const RODS: RodDef[] = [
  // =========================================================================
  // 1. Phẩm cấp Thường (N) - 8 cần (Đồng, Gỗ, Tre, Tự nhiên)
  // =========================================================================
  { id: 'rod_bamboo', name: 'Cần Tre Đồng Quê', emoji: '🎋', rarity: 'N', zone: 0, rare: 1.0, size: 0, slow: 1.0, bite: 1.0, miss: 1.0, desc: 'Cần câu vót từ thân tre già, mộc mạc và gần gũi với mọi cần thủ.' },
  { id: 'rod_reed', name: 'Cần Trúc Ven Sông', emoji: '🎋', rarity: 'N', zone: 0.004, rare: 1.02, size: 0.01, slow: 0.995, bite: 0.99, miss: 0.99, desc: 'Thân trúc mảnh dẻ, vung cần êm ái, kéo cá nhỏ rất nhẹ tay.' },
  { id: 'rod_wood', name: 'Cần Gỗ Lim Cổ Thụ', emoji: '🪵', rarity: 'N', zone: 0.008, rare: 1.04, size: 0.02, slow: 0.99, bite: 0.98, miss: 0.98, desc: 'Gọt đẽo từ thân gỗ lim rừng sâu, chắc nịch và bền bỉ trước mưa nắng.' },
  { id: 'rod_pine', name: 'Cần Bách Tùng Rừng Già', emoji: '🌲', rarity: 'N', zone: 0.012, rare: 1.06, size: 0.03, slow: 0.985, bite: 0.97, miss: 0.97, desc: 'Gỗ bách tỏa hương thơm dịu nhẹ làm cá bớt cảnh giác khi rỉa mồi.' },
  { id: 'rod_bronze_old', name: 'Cần Cổ Đồng Đầm Lầy', emoji: '🥉', rarity: 'N', zone: 0.015, rare: 1.08, size: 0.04, slow: 0.98, bite: 0.96, miss: 0.96, desc: 'Đúc từ đồng cổ xỉn màu vớt dưới đáy đầm, dìm phao rất đầm và vững.' },
  { id: 'rod_willow', name: 'Cần Liễu Rủ Bờ Suối', emoji: '🌿', rarity: 'N', zone: 0.018, rare: 1.1, size: 0.05, slow: 0.978, bite: 0.955, miss: 0.95, desc: 'Độ dẻo uốn lượn như cành liễu mùa xuân, cá giãy giụa cũng khó gãy cần.' },
  { id: 'rod_clay', name: 'Cần Gốm Nung Men Ngọc', emoji: '🏺', rarity: 'N', zone: 0.022, rare: 1.12, size: 0.06, slow: 0.974, bite: 0.948, miss: 0.935, desc: 'Lớp men gốm gia truyền giữ mồi câu lan tỏa mùi thơm ngát dưới nước.' },
  { id: 'rod_oak', name: 'Cần Gỗ Sồi Ngàn Năm', emoji: '🌰', rarity: 'N', zone: 0.025, rare: 1.14, size: 0.07, slow: 0.97, bite: 0.94, miss: 0.92, desc: 'Gỗ sồi cổ thụ đanh chắc, chịu được va đập trước đá ngầm và xoáy nước.' },

  // =========================================================================
  // 2. Phẩm cấp Hiếm (R) - 10 cần (Đồng tinh luyện, Bạc, Sắt, Thép, Xương, Hợp kim)
  // =========================================================================
  { id: 'rod_iron', name: 'Cần Thiết Tinh Lò Rèn', emoji: '🎣', rarity: 'R', zone: 0.03, rare: 1.18, size: 0.09, slow: 0.96, bite: 0.92, miss: 0.9, desc: 'Sắt tôi luyện qua than hồng, chịu lực kéo cá nặng vùng nước chảy xiết.' },
  { id: 'rod_alu', name: 'Cần Hợp Kim Nhôm Hàng Không', emoji: '🎣', rarity: 'R', zone: 0.033, rare: 1.21, size: 0.1, slow: 0.956, bite: 0.91, miss: 0.89, desc: 'Siêu nhẹ và dẻo dai, cần thủ có thể vung cần cả ngày không mỏi tay.' },
  { id: 'rod_fiber', name: 'Cần Sợi Thủy Tinh Cao Cấp', emoji: '🪢', rarity: 'R', zone: 0.036, rare: 1.24, size: 0.11, slow: 0.952, bite: 0.9, miss: 0.875, desc: 'Sợi thủy tinh đan dệt tinh vi, cảm nhận được từng cú rỉa mồi nhỏ nhất.' },
  { id: 'rod_bone', name: 'Cần Bạch Cốt Cự Ngư', emoji: '🦴', rarity: 'R', zone: 0.039, rare: 1.28, size: 0.12, slow: 0.948, bite: 0.892, miss: 0.86, desc: 'Khắc từ xương gai lưng của cá khổng lồ tiền sử, mang linh khí thu hút đồng loại.' },
  { id: 'rod_copper_refined', name: 'Cần Đồng Đỏ Tinh Luyện', emoji: '🥉', rarity: 'R', zone: 0.042, rare: 1.31, size: 0.13, slow: 0.944, bite: 0.884, miss: 0.845, desc: 'Đồng đỏ dẫn truyền xung lực siêu nhạy, phát hiện cá ngậm mồi trong tích tắc.' },
  { id: 'rod_steel', name: 'Cần Thép Mạ Crôm Sáng Bóng', emoji: '⚙️', rarity: 'R', zone: 0.045, rare: 1.35, size: 0.14, slow: 0.94, bite: 0.876, miss: 0.83, desc: 'Thép hợp kim chống rỉ sét nước mặn, chịu được những cú giật bất ngờ của cá dữ.' },
  { id: 'rod_coral', name: 'Cần San Hô Thềm Lục Địa', emoji: '🪸', rarity: 'R', zone: 0.048, rare: 1.38, size: 0.15, slow: 0.935, bite: 0.868, miss: 0.818, desc: 'Khảm vụn san hô biển sâu, tỏa hương biển khơi kích thích cá háu ăn.' },
  { id: 'rod_amber', name: 'Cần Hổ Phách Hóa Thạch', emoji: '🪨', rarity: 'R', zone: 0.05, rare: 1.42, size: 0.165, slow: 0.93, bite: 0.86, miss: 0.805, desc: 'Lõi hổ phách triệu năm tỏa sắc cam ấm, khiến cá tò mò vây quanh phao.' },
  { id: 'rod_silver_plain', name: 'Cần Bạc Trắng Tinh Khiết', emoji: '🥈', rarity: 'R', zone: 0.052, rare: 1.46, size: 0.18, slow: 0.925, bite: 0.85, miss: 0.792, desc: 'Bạc trắng đánh bóng phản chiếu mặt nước, lưỡi câu bén ngót chống sẩy cá.' },
  { id: 'rod_abyss_stone', name: 'Cần Huyền Thạch Đáy Vực', emoji: '🌑', rarity: 'R', zone: 0.055, rare: 1.5, size: 0.19, slow: 0.92, bite: 0.84, miss: 0.78, desc: 'Đá đen đáy vực sâu hấp thụ sóng ngầm, giữ phao thăng bằng trước xoáy nước.' },

  // =========================================================================
  // 3. Phẩm cấp Siêu Hiếm (SR) - 10 cần (Bạc Nguyệt Quang, Pha Lê, Carbon, Cực Quang, Bạch Kim)
  // =========================================================================
  { id: 'rod_carbon', name: 'Cần Carbon Thi Đấu Quốc Tế', emoji: '🎣', rarity: 'SR', zone: 0.06, rare: 1.56, size: 0.21, slow: 0.91, bite: 0.82, miss: 0.75, desc: 'Vật liệu carbon đa lớp cao cấp chuyên dùng cho các giải vô địch thế giới.' },
  { id: 'rod_silver', name: 'Cần Bạch Ngân Nguyệt Quang', emoji: '🥈', rarity: 'SR', zone: 0.063, rare: 1.61, size: 0.225, slow: 0.905, bite: 0.812, miss: 0.735, desc: 'Bạc nguyên chất dát mỏng phản chiếu ánh trăng, cá dưới đáy sâu nhìn thấy là mê mẩn.' },
  { id: 'rod_crystal', name: 'Cần Băng Tinh Pha Lê', emoji: '💎', rarity: 'SR', zone: 0.066, rare: 1.66, size: 0.24, slow: 0.9, bite: 0.804, miss: 0.72, desc: 'Kết tinh từ khối băng vĩnh cửu, tỏa ra luồng hàn khí làm cá cắn câu chậm chạp dễ bắt.' },
  { id: 'rod_aurora', name: 'Cần Cực Quang Ảo Diệu', emoji: '🌌', rarity: 'SR', zone: 0.069, rare: 1.72, size: 0.255, slow: 0.895, bite: 0.796, miss: 0.705, desc: 'Ánh sáng 7 sắc cực quang lượn lờ quanh cần, mê hoặc cả những loài cá lẩn khuất nhất.' },
  { id: 'rod_platinum', name: 'Cần Bạch Kim Quý Tộc', emoji: '✨', rarity: 'SR', zone: 0.072, rare: 1.77, size: 0.27, slow: 0.89, bite: 0.788, miss: 0.69, desc: 'Đúc bằng bạch kim sáng lóa, phong thái quý tộc thu hút các loài cá thượng lưu.' },
  { id: 'rod_amethyst', name: 'Cần Thạch Anh Tím Hoàng Gia', emoji: '🔮', rarity: 'SR', zone: 0.075, rare: 1.82, size: 0.285, slow: 0.884, bite: 0.78, miss: 0.675, desc: 'Viên ngọc thạch anh tím tích tụ linh khí đất trời, cá bơi ngang qua liền mê muội cắn câu.' },
  { id: 'rod_topaz', name: 'Cần Hoàng Ngọc Sa Mạc', emoji: '🔶', rarity: 'SR', zone: 0.078, rare: 1.88, size: 0.3, slow: 0.878, bite: 0.77, miss: 0.66, desc: 'Thạch anh vàng ấm áp, tăng tốc độ giật mồi và khả năng bắt cá cỡ đại.' },
  { id: 'rod_obsidian', name: 'Cần Hắc Diệu Thạch Dung Nham', emoji: '🌋', rarity: 'SR', zone: 0.081, rare: 1.94, size: 0.315, slow: 0.872, bite: 0.76, miss: 0.645, desc: 'Thủy tinh núi lửa đen huyền bí, lưỡi câu nung đỏ khiến cá dữ ngoan ngoãn mắc câu.' },
  { id: 'rod_emerald_mist', name: 'Cần Lục Bảo Lam Sương', emoji: '🍃', rarity: 'SR', zone: 0.085, rare: 2.0, size: 0.33, slow: 0.866, bite: 0.75, miss: 0.632, desc: 'Ngưng đọng từ giọt sương rừng nguyên sinh, vung cần êm ru không một tiếng động.' },
  { id: 'rod_pearl', name: 'Cần Dạ Minh Châu Đại Dương', emoji: '🦪', rarity: 'SR', zone: 0.088, rare: 2.05, size: 0.35, slow: 0.86, bite: 0.74, miss: 0.62, desc: 'Đính ngọc trai phát quang dưới đáy biển sâu, chiếu sáng dẫn đường cho cá khủng cắn câu.' },

  // =========================================================================
  // 4. Phẩm cấp Cực Hiếm (SSR) - 10 cần (Vàng Ròng, Kim Cương, Huyết Ngọc, Sét, Lam Ngọc)
  // =========================================================================
  { id: 'rod_gold', name: 'Cần Hoàng Kim Phú Quý', emoji: '🏆', rarity: 'SSR', zone: 0.092, rare: 2.15, size: 0.38, slow: 0.85, bite: 0.72, miss: 0.59, desc: 'Đúc từ vàng khối 24K nạm ngọc trai, cá to và cá quý tìm tới như bị nam châm hút.' },
  { id: 'rod_jade', name: 'Cần Bích Ngọc Tiên Cảnh', emoji: '💚', rarity: 'SSR', zone: 0.095, rare: 2.22, size: 0.398, slow: 0.845, bite: 0.712, miss: 0.578, desc: 'Báu vật ngọc bích của tiên nhân để lại bờ hồ, tẩy sạch tạp khí, rước lộc đầy thuyền.' },
  { id: 'rod_ruby', name: 'Cần Huyết Ngọc Liệt Hỏa', emoji: '🔴', rarity: 'SSR', zone: 0.098, rare: 2.29, size: 0.415, slow: 0.84, bite: 0.704, miss: 0.565, desc: 'Viên hồng ngọc bốc lửa gắn đầu cần truyền sức mạnh vô song khi giằng co với cá dữ.' },
  { id: 'rod_thunder', name: 'Cần Lôi Đình Phong Bạo', emoji: '⚡', rarity: 'SSR', zone: 0.101, rare: 2.36, size: 0.432, slow: 0.834, bite: 0.696, miss: 0.552, desc: 'Hấp thụ tia sét của mây bão, phóng xung điện khiến cá khổng lồ choáng váng ngoan ngoãn lên bờ.' },
  { id: 'rod_diamond', name: 'Cần Kim Cương Hoàng Gia Vĩnh Cửu', emoji: '💎', rarity: 'SSR', zone: 0.104, rare: 2.44, size: 0.45, slow: 0.828, bite: 0.688, miss: 0.54, desc: 'Chế tác từ kim cương nguyên khối phản chiếu vạn ánh hào quang, độ cứng vô song không loài thủy quái nào bẻ gãy!' },
  { id: 'rod_sapphire', name: 'Cần Lam Ngọc Hải Uyên', emoji: '🔷', rarity: 'SSR', zone: 0.107, rare: 2.51, size: 0.468, slow: 0.822, bite: 0.678, miss: 0.528, desc: 'Trái tim của đại dương kết tinh trong viên lam ngọc xanh thẳm, điều khiển dòng hải lưu đưa cá quý vào lưới.' },
  { id: 'rod_magma', name: 'Cần Nham Thạch Địa Ngục', emoji: '🔥', rarity: 'SSR', zone: 0.11, rare: 2.58, size: 0.486, slow: 0.816, bite: 0.668, miss: 0.516, desc: 'Dòng dung nham cuồn cuộn chảy dọc thân cần, thiêu rụi sức chống cự của các loài cá săn mồi hung hãn nhất.' },
  { id: 'rod_rainbow', name: 'Cần Cầu Vồng Thất Sắc Thần Kỳ', emoji: '🌈', rarity: 'SSR', zone: 0.113, rare: 2.65, size: 0.504, slow: 0.81, bite: 0.658, miss: 0.504, desc: 'Hòa quyện hào quang 7 màu sau cơn mưa thần thoại, tăng mạnh tỷ lệ gặp cá đột biến sắc tố cỡ đại.' },
  { id: 'rod_sun_gold', name: 'Cần Thái Dương Kim Quang', emoji: '☀️', rarity: 'SSR', zone: 0.116, rare: 2.72, size: 0.522, slow: 0.805, bite: 0.649, miss: 0.492, desc: 'Tích tụ năng lượng mặt trời chói lọi, cá cắn câu như bị thiêu đốt ý chí chạy trốn.' },
  { id: 'rod_moon_shadow', name: 'Cần Nguyệt Ảnh U Linh', emoji: '🌙', rarity: 'SSR', zone: 0.12, rare: 2.8, size: 0.54, slow: 0.8, bite: 0.64, miss: 0.48, desc: 'Tỏa ánh sáng huyền bí của vầng trăng khuyết, câu cá đêm và cá kỳ dị đạt hiệu suất đỉnh cao.' },

  // =========================================================================
  // 5. Phẩm cấp Huyền Thoại (UR) - 7 cần (Thần Thú, Hải Thần, Vực Sâu, Sen Vàng)
  // =========================================================================
  { id: 'rod_dragon', name: 'Cần Long Vương Trấn Hải', emoji: '🐉', rarity: 'UR', zone: 0.125, rare: 2.95, size: 0.58, slow: 0.79, bite: 0.62, miss: 0.45, desc: 'Cần câu mang hình rồng vàng uốn lượn, uy nghi thống trị vạn dặm đầm hồ sông suối.' },
  { id: 'rod_phoenix', name: 'Cần Chu Tước Niết Bàn', emoji: '🪶', rarity: 'UR', zone: 0.13, rare: 3.05, size: 0.605, slow: 0.782, bite: 0.608, miss: 0.435, desc: 'Kết thành từ lông đuôi Phượng Hoàng Lửa, cá cắn câu liền bốc lên vầng hào quang rực rỡ.' },
  { id: 'rod_poseidon', name: 'Cần Hải Thần Tam Xoa Poseidon', emoji: '🔱', rarity: 'UR', zone: 0.135, rare: 3.16, size: 0.63, slow: 0.774, bite: 0.596, miss: 0.42, desc: 'Rèn từ mũi đinh ba của Thần Biển Poseidon — lệnh cho muôn loài thủy quái quy phục!' },
  { id: 'rod_leviathan', name: 'Cần Nanh Băng Cự Thú Leviathan', emoji: '❄️', rarity: 'UR', zone: 0.14, rare: 3.27, size: 0.658, slow: 0.765, bite: 0.584, miss: 0.405, desc: 'Khắc từ nanh băng của quái thú Leviathan Bắc Cực, đóng băng mặt nước khóa chặt cá khổng lồ.' },
  { id: 'rod_kraken', name: 'Cần Xúc Tu Hắc Hải Kraken', emoji: '🐙', rarity: 'UR', zone: 0.145, rare: 3.38, size: 0.685, slow: 0.757, bite: 0.572, miss: 0.39, desc: 'Ẩn chứa bóng tối của chúa tể biển sâu Kraken, dây cước dẻo dai siết chặt không một con mồi nào thoát nổi.' },
  { id: 'rod_valkyrie', name: 'Cần Chiến Nữ Valkyrie Thiên Giới', emoji: '⚔️', rarity: 'UR', zone: 0.15, rare: 3.49, size: 0.712, slow: 0.748, bite: 0.561, miss: 0.375, desc: 'Mang phước lành của các nữ chiến thần Valhalla, giật cần với uy lực thần thánh chém đứt mọi giằng co.' },
  { id: 'rod_lotus', name: 'Cần Cửu Phẩm Kim Liên Bồ Đề', emoji: '🪷', rarity: 'UR', zone: 0.155, rare: 3.6, size: 0.74, slow: 0.74, bite: 0.55, miss: 0.36, desc: 'Hoa sen vàng 9 cánh bung nở nơi ngọn cần, thuần hóa dịu êm cả những loài cá khổng lồ hung bạo nhất.' },

  // =========================================================================
  // 6. Phẩm cấp Thần Thoại / Tối Thượng (MYTHIC) - 5 cần (Vũ Trụ, Khởi Nguyên, Thời Gian, Thế Giới Thụ, Lỗ Đen)
  // =========================================================================
  { id: 'rod_genesis', name: 'Cần Khởi Nguyên Tối Thượng', emoji: '👑', rarity: 'MYTHIC', zone: 0.162, rare: 3.85, size: 0.78, slow: 0.73, bite: 0.53, miss: 0.34, desc: 'Tuyệt phẩm tối thượng của Vũ Trụ — Thức tỉnh sức mạnh cực hạn thu hút Thần Ngư huyền thoại!' },
  { id: 'rod_galaxy', name: 'Cần Tinh Cầu Ngân Hà Vũ Trụ', emoji: '🌌', rarity: 'MYTHIC', zone: 0.169, rare: 4.08, size: 0.82, slow: 0.718, bite: 0.512, miss: 0.318, desc: 'Mang một dải ngân hà xoay quanh ngọn cần, trường trọng lực vũ trụ tự động hút trọn các loài cá huyền bí về phía bạn!' },
  { id: 'rod_chronos', name: 'Cần Thời Không Vĩnh Hằng Chronos', emoji: '⏳', rarity: 'MYTHIC', zone: 0.176, rare: 4.3, size: 0.86, slow: 0.705, bite: 0.495, miss: 0.295, desc: 'Thao túng dòng thời gian, làm chậm chuyển động của cá xuống mức cực kỳ dễ canh nhịp!' },
  { id: 'rod_chaos', name: 'Cần Hỗn Độn Thế Giới Thụ Yggdrasil', emoji: '🌳', rarity: 'MYTHIC', zone: 0.183, rare: 4.55, size: 0.9, slow: 0.692, bite: 0.478, miss: 0.272, desc: 'Gọt đẽo từ nhánh Thần Thụ kết nối 9 cõi thế giới, năng lượng sinh mệnh nguyên thủy gọi đàn cá nghìn năm tụ hội!' },
  { id: 'rod_singularity', name: 'Cần Điểm Kỳ Dị Lỗ Đen Vô Cực', emoji: '🌀', rarity: 'MYTHIC', zone: 0.19, rare: 4.8, size: 0.95, slow: 0.68, bite: 0.46, miss: 0.25, desc: 'Đỉnh cao tối hậu không gian vũ trụ: Lỗ đen siêu vi mô tại ngọn cần bẻ cong thực tại, chinh phục mọi kỷ lục đại dương!' },
];

export const ROD_BY_ID = Object.fromEntries(RODS.map((r) => [r.id, r]));

export const RARITY_COLOR: Record<RodRarity, string> = {
  N: '#9a9282',
  R: '#3d7cc8',
  SR: '#8e4dc8',
  SSR: '#e0a020',
  UR: '#e8402a',
  MYTHIC: '#ff007f',
};

export const RARITY_NAME: Record<RodRarity, string> = {
  N: 'Thường',
  R: 'Hiếm',
  SR: 'Siêu Hiếm',
  SSR: 'Cực Hiếm',
  UR: 'Huyền Thoại',
  MYTHIC: 'Thần Thoại',
};

export const RARITY_STARS: Record<RodRarity, number> = {
  N: 1,
  R: 2,
  SR: 3,
  SSR: 4,
  UR: 5,
  MYTHIC: 6,
};

export interface RodBox {
  id: string;
  name: string;
  emoji: string;
  price: number;
  gems?: number;
  odds: Partial<Record<RodRarity, number>>;
  durationOdds?: { '1d': number; '3d': number; '7d': number; perm: number };
  desc: string;
}

export const ROD_BOXES: RodBox[] = [
  {
    id: 'box_wood',
    name: 'Hộp Cần Câu Gỗ Sơ Cấp',
    emoji: '📦',
    price: 2500,
    desc: 'Hộp cần sơ cấp quay thuần ngẫu nhiên (N → UR) — cần càng VIP tỉ lệ càng hiếm, phần còn lại rơi 🐚 Sò Biển.',
    odds: { N: 0.04, R: 0.012, SR: 0.0025, SSR: 0.0004, UR: 0.00005 },
  },
  {
    id: 'box_silver',
    name: 'Hộp Cần Câu Bạc Tinh Chế',
    emoji: '🎁',
    price: 18000,
    desc: 'Hộp cần bạc tinh chế quay thuần ngẫu nhiên (N → MYTHIC) — mở khóa cơ hội săn Cần Thần Thoại cực hiếm.',
    odds: { N: 0.05, R: 0.025, SR: 0.0075, SSR: 0.0016, UR: 0.00025, MYTHIC: 0.00004 },
  },
  {
    id: 'box_gold',
    name: 'Hộp Cần Hoàng Kim VIP',
    emoji: '💝',
    price: 0,
    gems: 45,
    desc: 'Hộp VIP thượng hạng (loại bỏ phẩm N, rơi R → MYTHIC) — quay thuần ngẫu nhiên săn Cần SSR/UR/MYTHIC.',
    odds: { R: 0.06, SR: 0.024, SSR: 0.0065, UR: 0.0012, MYTHIC: 0.0002 },
  },
  {
    id: 'box_mythic',
    name: 'Hộp Cần Thần Thoại Vô Cực',
    emoji: '👑',
    price: 0,
    gems: 120,
    desc: 'Rương tối thượng (loại bỏ N/R, rơi SR → MYTHIC) — quay thuần ngẫu nhiên săn 5 Tuyệt Phẩm Thần Thoại độc bản.',
    odds: { SR: 0.065, SSR: 0.022, UR: 0.0045, MYTHIC: 0.0008 },
  },
];

/** mở trùng cần đã có vĩnh viễn → đổi thành vàng tương ứng */
export const ROD_DUP_GOLD: Record<RodRarity, number> = {
  N: 500,
  R: 1800,
  SR: 6000,
  SSR: 18000,
  UR: 55000,
  MYTHIC: 150000,
};

export interface BaitDef {
  id: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  rare: number;
  superRareMult: number;
  bite: number;
  size: number;
  target: string;
  desc: string;
}

export const BAITS: BaitDef[] = [
  {
    id: 'bait_worm',
    name: 'Mồi Giun Đào Đất Đỏ',
    emoji: '🪱',
    rarity: 'N',
    rare: 1.0,
    superRareMult: 1,
    bite: 1.0,
    size: 0,
    target: 'Cá nước ngọt bờ hồ & suối cạn (Chép, Diếc, Rô)',
    desc: 'Giun đất đỏ tươi đào sau mưa, ngọ nguậy tự nhiên dưới nước, mồi câu kinh điển của mọi cần thủ.',
  },
  {
    id: 'bait_dough',
    name: 'Mồi Cám Thơm Ngũ Cốc',
    emoji: '🌾',
    rarity: 'N',
    rare: 1.12,
    superRareMult: 1.5,
    bite: 0.95,
    size: 0.04,
    target: 'Cá ăn cỏ & cá đàn mặt nước (Trắm, Mè, Cá Vàng)',
    desc: 'Ủ từ bột ngô nếp, khoai lang mật và cám gạo rang thơm lừng, tan chậm tạo ổ dụ đàn cá kéo tới.',
  },
  {
    id: 'bait_cricket',
    name: 'Mồi Dế Cơm Béo Ngậy',
    emoji: '🦗',
    rarity: 'R',
    rare: 1.25,
    superRareMult: 3,
    bite: 0.9,
    size: 0.08,
    target: 'Cá suối đá & cá phàm ăn tầng giữa (Cá Quả, Cá Lăng)',
    desc: 'Dế cơm đồng quê béo tròn, đôi càng đạp nước tạo sóng âm kích thích cá săn mồi đớp câu nhanh.',
  },
  {
    id: 'bait_shrimp',
    name: 'Mồi Tôm Bạc Tươi Sống',
    emoji: '🦐',
    rarity: 'R',
    rare: 1.42,
    superRareMult: 6,
    bite: 0.86,
    size: 0.14,
    target: 'Cá dữ đầm lầy & cửa biển (Cá Lóc, Cá Chình, Cá Vược)',
    desc: 'Tôm sông vỏ bạc búng khỏe, mùi tanh nồng nàn lan xa trong nước dụ cá săn mồi cỡ lớn.',
  },
  {
    id: 'bait_squid',
    name: 'Mồi Mực Ống Cắt Khứa',
    emoji: '🦑',
    rarity: 'SR',
    rare: 1.65,
    superRareMult: 14,
    bite: 0.82,
    size: 0.2,
    target: 'Cá đại dương & Vịnh San Hô (Cá Ngừ, Cá Kiếm, Cá Đuối)',
    desc: 'Thịt mực ống biển trắng ngần khứa vảy rồng, dai chắc không sợ cá nhỏ rỉa mất, chuyên trị cá biển lớn.',
  },
  {
    id: 'bait_glow',
    name: 'Mồi Sứa Dạ Quang Vực Thẳm',
    emoji: '🪼',
    rarity: 'SR',
    rare: 1.9,
    superRareMult: 28,
    bite: 0.78,
    size: 0.26,
    target: 'Cá câu đêm, Vực Sâu Đại Dương & Đảo Băng',
    desc: 'Tinh chất xúc tu sứa phát quang sinh học xanh-tím, tỏa sáng ma mị dưới đáy vực tối tăm thu hút cá kỳ dị.',
  },
  {
    id: 'bait_lure_silver',
    name: 'Mồi Cá Giả Bạc Cơ Khí',
    emoji: '🐟',
    rarity: 'SSR',
    rare: 2.2,
    superRareMult: 55,
    bite: 0.74,
    size: 0.33,
    target: 'Cá săn mồi đầu bảng & Cá Mập (Mọi vùng nước)',
    desc: 'Mồi Minnow 3D mạ bạc gắn thìa xoay phản quang và bi tạo sóng âm, khiêu khích bản năng săn mồi của cự ngư.',
  },
  {
    id: 'bait_gold',
    name: 'Mồi Kim Thiền Hoàng Kim',
    emoji: '🐝',
    rarity: 'SSR',
    rare: 2.6,
    superRareMult: 120,
    bite: 0.7,
    size: 0.4,
    target: 'Cá Quý Hiếm, Cá Hoàng Gia & Cá Đột Biến Cỡ Đại',
    desc: 'Nhộng ve sầu phủ bụi vàng 24K tẩm xạ hương thượng hạng và mật hoa ngàn năm, cá quý tranh nhau đớp mồi.',
  },
  {
    id: 'bait_dragon_blood',
    name: 'Mồi Huyết Tinh Hải Vương',
    emoji: '🩸',
    rarity: 'UR',
    rare: 3.1,
    superRareMult: 300,
    bite: 0.66,
    size: 0.49,
    target: 'Thủy Quái Biển Sâu & Cá Bậc Huyền Thoại',
    desc: 'Viên huyết tinh cô đặc từ máu thủy quái cổ đại, tỏa xung năng lượng đỏ thẫm triệu hồi bá chủ vùng nước.',
  },
  {
    id: 'bait_abyss',
    name: 'Mồi Long Châu Thần Thoại',
    emoji: '🔮',
    rarity: 'MYTHIC',
    rare: 3.8,
    superRareMult: 750,
    bite: 0.62,
    size: 0.6,
    target: 'Đánh Thức Thần Ngư & Cá Thần Thoại Độc Bản',
    desc: 'Bảo châu kết tinh linh khí Long Vương ngàn năm, tỏa hào quang ngũ sắc đánh thức Thần Ngư ẩn mình dưới đáy thế giới!',
  },
];

export const BAIT_BY_ID = Object.fromEntries(BAITS.map((b) => [b.id, b]));

export interface BaitShopItem {
  id: string;
  name: string;
  emoji: string;
  qty: number;
  price: number;
  gems?: number;
  desc: string;
}

export const BAIT_SHOP: BaitShopItem[] = [
  { id: 'bait_worm', name: 'Mồi Giun Đào Đất Đỏ', emoji: '🪱', qty: 10, price: 150, desc: 'Hộp 10 con giun đào tươi rói' },
  { id: 'bait_dough', name: 'Mồi Cám Thơm Ngũ Cốc', emoji: '🌾', qty: 10, price: 320, desc: 'Túi 10 viên cám ngũ cốc ủ mật' },
  { id: 'bait_cricket', name: 'Mồi Dế Cơm Béo Ngậy', emoji: '🦗', qty: 10, price: 650, desc: 'Lồng 10 con dế cơm đồng quê' },
  { id: 'bait_shrimp', name: 'Mồi Tôm Bạc Tươi Sống', emoji: '🦐', qty: 10, price: 1350, desc: 'Giỏ 10 con tôm bạc búng khỏe' },
  { id: 'bait_squid', name: 'Mồi Mực Ống Cắt Khứa', emoji: '🦑', qty: 10, price: 2600, desc: 'Khay 10 miếng mực biển khứa vảy' },
  { id: 'bait_glow', name: 'Mồi Sứa Dạ Quang Vực Thẳm', emoji: '🪼', qty: 10, price: 4200, desc: 'Lọ 10 mồi sứa phát sáng đáy vực' },
  { id: 'bait_lure_silver', name: 'Mồi Cá Giả Bạc Cơ Khí', emoji: '🐟', qty: 10, price: 6800, desc: 'Hộp 10 mồi cá giả Minnow 3D' },
  { id: 'bait_gold', name: 'Mồi Kim Thiền Hoàng Kim', emoji: '🐝', qty: 10, price: 11500, desc: 'Tráp 10 nhộng vàng 24K tẩm xạ hương' },
  { id: 'bait_dragon_blood', name: 'Mồi Huyết Tinh Hải Vương', emoji: '🩸', qty: 10, price: 0, gems: 12, desc: '10 viên huyết tinh triệu hồi Thủy Quái' },
  { id: 'bait_abyss', name: 'Mồi Long Châu Thần Thoại', emoji: '🔮', qty: 10, price: 0, gems: 20, desc: '10 viên Long Châu đánh thức Thần Ngư!' },
];

/** Hộp mồi may mắn: ra ngẫu nhiên đầy đủ 10 loại mồi */
export const BAIT_BOX = {
  price: 650,
  min: 5,
  max: 11,
  odds: {
    bait_worm: 0.36,
    bait_dough: 0.25,
    bait_cricket: 0.17,
    bait_shrimp: 0.1,
    bait_squid: 0.055,
    bait_glow: 0.032,
    bait_lure_silver: 0.018,
    bait_gold: 0.01,
    bait_dragon_blood: 0.0035,
    bait_abyss: 0.0015,
  } as Record<string, number>,
};

export type KiteShape = 'diamond' | 'delta' | 'box' | 'star' | 'fish' | 'butterfly' | 'bird' | 'dragon' | 'cloud';
export type KiteTail = 'ribbon' | 'bows' | 'flame' | 'sparkle' | 'none';

export interface KiteDef {
  id: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  /** bán thẳng ở tiệm (không có giá = chỉ ra từ hộp diều) */
  price?: number;
  gems?: number;
  /** Gió lành: nhân vàng từ quái trong `minutes` phút */
  mult: number;
  minutes: number;
  /** [màu chính, màu phụ, màu điểm nhấn] */
  colors: [string, string, string?];
  shape: KiteShape;
  tail: KiteTail;
  desc: string;
}

// Hình vẽ: art/kiteArt.ts · Độ bền, tốc độ & kỹ năng khi bay: config/kitegame.ts (KITE_PLAY)
export const KITES: KiteDef[] = [
  { id: 'kite_paper', name: 'Diều giấy', emoji: '🪁', rarity: 'N', price: 600, mult: 1.15, minutes: 4, colors: ['#f4f0e8', '#3d6fd1'], shape: 'diamond', tail: 'bows', desc: 'Chiếc diều đầu tiên của mọi đứa trẻ' },
  { id: 'kite_fish', name: 'Diều cá chép', emoji: '🎏', rarity: 'N', mult: 1.15, minutes: 4, colors: ['#f06030', '#f4f0e8', '#1a1208'], shape: 'fish', tail: 'none', desc: 'Cá chép vượt vũ môn — hút xu quanh mình' },
  { id: 'kite_star', name: 'Diều ngôi sao', emoji: '⭐', rarity: 'N', mult: 1.15, minutes: 5, colors: ['#f2c230', '#fff6c8'], shape: 'star', tail: 'ribbon', desc: 'Sao may mắn — trời rơi nhiều túi quà hơn' },
  { id: 'kite_butterfly', name: 'Diều cánh bướm', emoji: '🦋', rarity: 'R', price: 7500, mult: 1.2, minutes: 6, colors: ['#f06090', '#9a5ad8', '#ffe680'], shape: 'butterfly', tail: 'ribbon', desc: 'Lượn uyển chuyển, đón gió lâu hơn' },
  { id: 'kite_owl', name: 'Diều cú mèo', emoji: '🦉', rarity: 'R', mult: 1.2, minutes: 6, colors: ['#8a6a4a', '#f2d8a8', '#f2c230'], shape: 'bird', tail: 'bows', desc: 'Cú canh đêm — có khiên đỡ 1 cú va' },
  { id: 'kite_box', name: 'Diều hộp', emoji: '📦', rarity: 'R', mult: 1.2, minutes: 6, colors: ['#e8402a', '#f4f0e8'], shape: 'box', tail: 'none', desc: 'Khung hộp chắc chắn — xu nhặt được giá trị hơn' },
  { id: 'kite_eagle', name: 'Diều đại bàng', emoji: '🦅', rarity: 'SR', price: 28000, mult: 1.25, minutes: 8, colors: ['#8a5a2e', '#f4f0e8', '#f2c230'], shape: 'bird', tail: 'none', desc: 'Chúa tể bầu trời — chim nhỏ tránh xa' },
  { id: 'kite_flute', name: 'Diều sáo', emoji: '🎶', rarity: 'SR', mult: 1.25, minutes: 8, colors: ['#3a8a5a', '#f2e8c8', '#c8402f'], shape: 'delta', tail: 'ribbon', desc: 'Diều sáo đồng quê — gió đẩy mạnh và lâu' },
  { id: 'kite_cloud', name: 'Diều mây trắng', emoji: '☁️', rarity: 'SR', mult: 1.25, minutes: 8, colors: ['#ffffff', '#9fd3f0', '#5a8ac8'], shape: 'cloud', tail: 'ribbon', desc: 'Hòa vào mây giông — sét đánh không trúng' },
  { id: 'kite_phoenix', name: 'Diều phượng hoàng', emoji: '🔥', rarity: 'SSR', mult: 1.3, minutes: 10, colors: ['#e8402a', '#f2c230', '#fff2b0'], shape: 'bird', tail: 'flame', desc: 'Lửa thiêng hộ thân — 2 lớp khiên, xu sáng hơn' },
  { id: 'kite_rainbow', name: 'Diều cầu vồng', emoji: '🌈', rarity: 'SSR', mult: 1.3, minutes: 10, colors: ['#e8402a', '#3d8fe0', '#f2c230'], shape: 'delta', tail: 'sparkle', desc: 'Cuối cầu vồng là kho báu — quà ×2, hút xu xa' },
  { id: 'kite_dragon', name: 'Diều rồng VIP', emoji: '🐉', rarity: 'UR', price: 0, gems: 60, mult: 1.35, minutes: 12, colors: ['#e8402a', '#f2c230', '#2f9a5a'], shape: 'dragon', tail: 'none', desc: 'Rồng cưỡi mây — miễn sét, có khiên, hút xu' },
  { id: 'kite_galaxy', name: 'Diều ngân hà', emoji: '🌌', rarity: 'UR', mult: 1.4, minutes: 12, colors: ['#2a1a5a', '#b070ff', '#7fe8ff'], shape: 'star', tail: 'sparkle', desc: 'Huyền thoại sao trời — mọi chỉ số đều đỉnh' },
];

export const KITE_BY_ID = Object.fromEntries(KITES.map((k) => [k.id, k]));

export interface KiteBox {
  id: string;
  name: string;
  emoji: string;
  tier: 1 | 2 | 3;
  price: number;
  gems?: number;
  odds: Partial<Record<RodRarity, number>>;
}

/** Hộp diều thuần ngẫu nhiên — diều càng VIP tỉ lệ càng hiếm, không bảo hiểm */
export const KITE_BOXES: KiteBox[] = [
  { id: 'kbox_1', name: 'Túi Diều May Mắn', emoji: '🎐', tier: 1, price: 3500, odds: ODDS_1 },
  { id: 'kbox_2', name: 'Hộp Diều Bạc', emoji: '🎁', tier: 2, price: 22000, odds: ODDS_2 },
  { id: 'kbox_3', name: 'Rương Diều Rồng VIP', emoji: '🏮', tier: 3, price: 0, gems: 50, odds: ODDS_3 },
];
/** trùng diều đã có → đổi vàng */
export const KITE_DUP_GOLD: Record<RodRarity, number> = { N: 400, R: 1500, SR: 5000, SSR: 16000, UR: 48000, MYTHIC: 150000 };

/** Chuyển đổi chỉ số câu cá sang phẩm chất RPG tinh tế, loại bỏ hoàn toàn số % */
export function getRareTier(rare: number): string {
  if (rare >= 3.8) return 'Thần Cấp';
  if (rare >= 2.6) return 'Cực Phẩm';
  if (rare >= 1.8) return 'Cao Cấp';
  if (rare >= 1.3) return 'Nhạy Bén';
  return 'Cơ Bản';
}

export function getSizeTier(size: number): string {
  if (size >= 0.75) return 'Khổng Lồ';
  if (size >= 0.45) return 'Rất Lớn';
  if (size >= 0.2) return 'To Lớn';
  return 'Vừa Phải';
}

export function getBiteTier(bite: number): string {
  if (bite <= 0.55) return 'Thần Tốc';
  if (bite <= 0.7) return 'Rất Nhanh';
  if (bite <= 0.85) return 'Nhanh';
  return 'Tiêu Chuẩn';
}

export function getMissTier(miss: number): string {
  if (miss <= 0.35) return 'Bất Hoại';
  if (miss <= 0.55) return 'Siêu Cường';
  if (miss <= 0.75) return 'Kiên Cố';
  return 'Chắc Chắn';
}
