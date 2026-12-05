// Hiệu ứng tạm thời từ món ăn — ăn món có buff để mạnh hơn / câu cá may hơn trong vài phút

export type BuffId = 'atk' | 'speed' | 'luck' | 'gold' | 'xp' | 'def' | 'bite' | 'mutation' | 'size';

export const BUFF_INFO: Record<BuffId, { name: string; emoji: string; desc: (v: number) => string }> = {
  atk: { name: 'Cuồng lực', emoji: '💪', desc: (v) => `+${Math.round(v * 100)}% tấn công` },
  def: { name: 'Da đồng', emoji: '🛡️', desc: (v) => `+${Math.round(v * 100)}% phòng thủ` },
  speed: { name: 'Lanh lẹ', emoji: '👟', desc: (v) => `+${Math.round(v * 100)}% tốc chạy` },
  luck: { name: 'May mắn', emoji: '🍀', desc: (v) => `+${Math.round(v * 100)}% cá hiếm & cá to` },
  gold: { name: 'Phát tài', emoji: '💰', desc: (v) => `+${Math.round(v * 100)}% vàng câu cá & thưởng` },
  xp: { name: 'Minh mẫn', emoji: '📘', desc: (v) => `+${Math.round(v * 100)}% kinh nghiệm` },
  bite: { name: 'Nhạy phao', emoji: '⚡', desc: (v) => `-${Math.round(v * 100)}% thời gian chờ cá cắn` },
  mutation: { name: 'Huyền biến', emoji: '🧬', desc: (v) => `+${Math.round(v * 100)}% tỉ lệ cá Đột Biến` },
  size: { name: 'Cự ngư', emoji: '📏', desc: (v) => `+${Math.round(v * 100)}% kích thước cá` },
};
