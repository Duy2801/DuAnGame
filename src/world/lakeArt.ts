import type Phaser from 'phaser';
import { fillRoundRect, hdCanvas, linGrad, softCircle, softEllipse, type Ctx } from './textures';

// Nghệ thuật mặt hồ HD 2× phong cách Studio Ghibli pastel nắng ấm (viền nâu hạt dẻ ấm, đồng bộ 100% với asset studio!)

const INK = '#5c3922';
const INK_SOFT = '#7a4f32';

/** Thân thuyền gỗ mật ong cong mềm mại (mũi hướng phải, đồng bộ boat_wooden.png) */
function drawHull(
  c: Ctx,
  x0: number,
  y0: number,
  w: number,
  h: number,
  topCol: string,
  midCol: string,
  darkCol: string,
  stripeCol?: string,
) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x0 + w, y0);
  c.quadraticCurveTo(x0 + w - 2, y0 + h, x0 + w - h * 1.1, y0 + h);
  c.lineTo(x0 + h * 0.7, y0 + h);
  c.quadraticCurveTo(x0 + 1, y0 + h, x0, y0);
  c.closePath();
  c.fillStyle = linGrad(c, x0, y0, x0, y0 + h, [
    [0, topCol],
    [0.52, midCol],
    [1, darkCol],
  ]);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 0.85;
  c.stroke();

  if (stripeCol) {
    c.strokeStyle = stripeCol;
    c.lineWidth = 1.15;
    c.beginPath();
    c.moveTo(x0 + 2.2, y0 + h * 0.56);
    c.lineTo(x0 + w - 2.6, y0 + h * 0.56);
    c.stroke();
  }

  // Viền mạn nắng kem dịu
  c.strokeStyle = 'rgba(255,244,218,0.58)';
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(x0 + 1.5, y0 + 1.0);
  c.lineTo(x0 + w - 2.0, y0 + 1.0);
  c.stroke();
}

function rowBoat(c: Ctx) {
  softEllipse(c, 16, 15.8, 13.5, 2.2, 'rgba(34,92,118,0.22)');
  // Lão ngư đội nón lá ngồi giữa thuyền
  fillRoundRect(c, 11.5, 5.5, 5.2, 5.2, 1.5, '#6cb2d8', '#3c6e8f', 0.7);
  softCircle(c, 14, 3.8, 2.1, '#f9d4b4', INK_SOFT, 0.6);
  // Nón lá kem vàng ấm
  c.beginPath();
  c.moveTo(9.8, 3.2);
  c.lineTo(14, 0.5);
  c.lineTo(18.2, 3.2);
  c.closePath();
  c.fillStyle = '#f5de92';
  c.fill();
  c.strokeStyle = '#926a36';
  c.lineWidth = 0.65;
  c.stroke();
  // Cần câu tre vươn ra mũi
  c.strokeStyle = '#a8703b';
  c.lineWidth = 1.05;
  c.beginPath();
  c.moveTo(16.5, 7.5);
  c.quadraticCurveTo(23, 3.8, 29.5, 1.8);
  c.stroke();
  drawHull(c, 2, 10, 27, 5.8, '#efc084', '#d49557', '#a66b38', '#8cc7b8');
  // Gợn bọt sóng trắng dịu lướt theo mạn thuyền nan
  c.strokeStyle = 'rgba(240,253,255,0.68)';
  c.lineWidth = 0.85;
  c.beginPath();
  c.moveTo(4.5, 16.0);
  c.quadraticCurveTo(15.5, 17.1, 27.5, 15.8);
  c.stroke();
}

function sailBoat(c: Ctx) {
  softEllipse(c, 16, 37.5, 13.5, 2.4, 'rgba(34,92,118,0.22)');
  fillRoundRect(c, 14.5, 4, 1.8, 28, 0.6, '#9c6638', INK, 0.55);
  // Cờ đuôi nheo san hô pastel
  c.beginPath();
  c.moveTo(16.3, 4.2);
  c.lineTo(22.5, 5.8);
  c.lineTo(16.3, 7.5);
  c.closePath();
  c.fillStyle = '#f07c6b';
  c.fill();
  // Cánh buồm kem phồng gió
  c.beginPath();
  c.moveTo(16.2, 8);
  c.quadraticCurveTo(27.5, 18, 25.5, 29.5);
  c.lineTo(16.2, 29.5);
  c.closePath();
  c.fillStyle = linGrad(c, 16, 8, 26, 29, [[0, '#fffdf6'], [1, '#f0e4cc']]);
  c.fill();
  c.strokeStyle = '#9c7e62';
  c.lineWidth = 0.7;
  c.stroke();
  c.strokeStyle = '#f28b7d';
  c.lineWidth = 2.0;
  c.beginPath();
  c.moveTo(16.6, 20);
  c.lineTo(25.2, 20);
  c.stroke();
  // Buồm phụ phía trước
  c.beginPath();
  c.moveTo(14.5, 12.5);
  c.quadraticCurveTo(7.5, 21, 7.5, 29.5);
  c.lineTo(14.5, 29.5);
  c.closePath();
  c.fillStyle = '#e8f6fb';
  c.fill();
  c.strokeStyle = '#8b7b6c';
  c.lineWidth = 0.65;
  c.stroke();
  drawHull(c, 2, 30.5, 28, 6.5, '#76bed8', '#4f9bb8', '#357490', '#fffaf0');
}

function mooredBoat(c: Ctx) {
  softEllipse(c, 14, 10.2, 12.5, 2.0, 'rgba(34,92,118,0.22)');
  drawHull(c, 2, 3.2, 24, 6.4, '#f2c68c', '#d7985a', '#aa6d3a', '#8cc7b8');
  fillRoundRect(c, 8, 4.2, 2.4, 4.4, 0.5, '#f6d4a2', INK_SOFT, 0.55);
  fillRoundRect(c, 16.5, 4.2, 2.4, 4.4, 0.5, '#f6d4a2', INK_SOFT, 0.55);
  c.strokeStyle = '#f7ebd0';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(1, 2);
  c.quadraticCurveTo(3, 5, 4.5, 4.5);
  c.stroke();
}

function playerBoat(c: Ctx) {
  softEllipse(c, 17, 15.8, 15, 2.3, 'rgba(30,86,114,0.24)');
  drawHull(c, 2, 8.2, 30, 7, '#f2c488', '#d49456', '#a46836', '#8cc7b8');
  fillRoundRect(c, 5.5, 9.2, 22, 2.4, 0.8, '#9f6534');
  fillRoundRect(c, 9.5, 9, 3, 4.6, 0.6, '#f3ca94', INK_SOFT, 0.6);
  fillRoundRect(c, 22, 9, 3, 4.6, 0.6, '#f3ca94', INK_SOFT, 0.6);
  // Hộp đồ câu pastel xanh biển ở đuôi
  fillRoundRect(c, 4.5, 7.2, 4.6, 3.4, 0.8, '#5ea8d4', '#386e8f', 0.65);
  fillRoundRect(c, 5.8, 8.2, 2, 1, 0.3, '#fde078');
  // Đèn bão đồng treo mũi thuyền tỏa sáng ấm kèm quầng sáng nhẹ
  const lampGlow = c.createRadialGradient(30.4, 7.2, 0.4, 30.4, 7.2, 5.2);
  lampGlow.addColorStop(0, 'rgba(255,244,180,0.62)');
  lampGlow.addColorStop(1, 'rgba(255,244,180,0)');
  c.fillStyle = lampGlow;
  c.beginPath();
  c.arc(30.4, 7.2, 5.2, 0, Math.PI * 2);
  c.fill();
  fillRoundRect(c, 29.2, 5.5, 2.4, 3.6, 0.7, '#e2a854', INK, 0.6);
  softCircle(c, 30.4, 7.2, 1.1, '#fff8cc');
  // Mái chèo gỗ mật ong gác mạn
  c.strokeStyle = '#e2a664';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(13, 6);
  c.lineTo(14.5, 14.5);
  c.moveTo(19, 6);
  c.lineTo(20.5, 14.5);
  c.stroke();
}

function shipGalleon(c: Ctx) {
  softEllipse(c, 34, 59, 28, 4.5, 'rgba(26,64,96,0.26)');
  fillRoundRect(c, 35, 5, 2.4, 38, 0.8, '#8a552e', INK, 0.6);
  fillRoundRect(c, 49, 12, 2, 31, 0.8, '#8a552e', INK, 0.6);
  fillRoundRect(c, 19, 15, 2, 27, 0.8, '#8a552e', INK, 0.6);

  const sail = (x: number, y: number, w: number, h: number, stripe?: string) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.quadraticCurveTo(x + w + 3.5, y + h * 0.5, x + w - 1, y + h);
    c.lineTo(x - 1, y + h);
    c.quadraticCurveTo(x + 2.5, y + h * 0.5, x, y);
    c.closePath();
    c.fillStyle = linGrad(c, x, y, x + w, y + h, [[0, '#fffdf6'], [1, '#eee2cb']]);
    c.fill();
    c.strokeStyle = '#9a7e64';
    c.lineWidth = 0.75;
    c.stroke();
    if (stripe) {
      c.strokeStyle = stripe;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x + 1, y + h * 0.5);
      c.lineTo(x + w + 1, y + h * 0.5);
      c.stroke();
    }
  };
  sail(26, 12, 20, 11, '#ec7b68');
  sail(24, 25, 24, 13, '#ec7b68');
  sail(42, 19, 16, 15);
  sail(12, 20, 14, 12);

  c.beginPath();
  c.moveTo(37.4, 5);
  c.lineTo(46, 7);
  c.lineTo(37.4, 9);
  c.closePath();
  c.fillStyle = '#ee7468';
  c.fill();

  fillRoundRect(c, 5, 29, 17, 13, 1.5, '#b67944', INK, 0.85);
  for (const wx of [8, 13, 18]) fillRoundRect(c, wx, 33, 3, 3.6, 0.7, '#ffe888', INK_SOFT, 0.5);

  drawHull(c, 4, 40, 57, 17, '#e8b578', '#bd8046', '#8a5228', '#f8cf68');
  c.strokeStyle = '#9c6334';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(57, 41);
  c.lineTo(66, 36.5);
  c.stroke();
}

function duck(c: Ctx) {
  // Gợn sóng nhẹ dưới bụng vịt
  softEllipse(c, 7, 10.3, 5.8, 1.6, 'rgba(218,248,255,0.38)');
  softEllipse(c, 6.2, 7.6, 4.6, 2.8, '#fffcf2', INK_SOFT, 0.7);
  softEllipse(c, 5.2, 8.0, 2.9, 1.35, '#e8dec8');
  // Cổ & đầu xanh cổ vịt pastel Ghibli
  softCircle(c, 10, 4.2, 2.25, '#4b9e6c', '#356648', 0.7);
  softEllipse(c, 9.6, 3.6, 0.9, 0.6, 'rgba(174,238,196,0.45)');
  // Mỏ vàng mật ong & mắt tròn xinh
  softEllipse(c, 12.2, 4.6, 1.45, 0.8, '#f5ad42', '#9c6222', 0.55);
  softCircle(c, 10.6, 3.8, 0.58, '#4a2e1b');
  softCircle(c, 10.75, 3.6, 0.22, '#ffffff');
}

function duckling(c: Ctx) {
  softEllipse(c, 5, 6.8, 3.8, 1.2, 'rgba(218,248,255,0.34)');
  softEllipse(c, 4.4, 4.8, 2.8, 1.8, '#ffe67a', '#9c6c2c', 0.6);
  softCircle(c, 6.8, 2.8, 1.55, '#ffe67a', '#9c6c2c', 0.6);
  softEllipse(c, 8.4, 3.0, 0.9, 0.55, '#f59842');
  softCircle(c, 7.2, 2.5, 0.42, '#4a2e1b');
}

function lilyPad(c: Ctx, flower: boolean) {
  // Đồng bộ prop_lotus.png — lá súng xanh nắng ấm + sen hồng kem phấn
  softEllipse(c, 9, 11.4, 7.4, 3.8, 'rgba(22,92,78,0.22)');
  c.beginPath();
  c.ellipse(9, 10, 7.2, 4.0, 0, 0.28, Math.PI * 2 - 0.18);
  c.lineTo(9, 10);
  c.closePath();
  c.fillStyle = linGrad(c, 2, 6, 16, 14, [
    [0, '#a6de78'],
    [0.52, '#6ec262'],
    [1, '#4b9852'],
  ]);
  c.fill();
  c.strokeStyle = '#4e6b34';
  c.lineWidth = 0.72;
  c.stroke();

  // Gân lá sáng dịu
  c.strokeStyle = 'rgba(222,250,178,0.45)';
  c.lineWidth = 0.55;
  c.beginPath();
  c.moveTo(9, 10);
  c.lineTo(4.2, 9.2);
  c.moveTo(9, 10);
  c.lineTo(7.4, 12.8);
  c.moveTo(9, 10);
  c.lineTo(13.2, 7.8);
  c.stroke();

  if (flower) {
    for (const [dx, dy, rot, col] of [
      [-3.0, 0.5, -0.6, '#f6a4bd'],
      [3.0, 0.5, 0.6, '#f6a4bd'],
      [-1.7, -0.4, -0.3, '#ffc8d9'],
      [1.7, -0.4, 0.3, '#ffc8d9'],
      [0, -1.0, 0, '#fff2f6'],
    ] as const) {
      c.save();
      c.translate(9 + dx, 7.8 + dy);
      c.rotate(rot);
      softEllipse(c, 0, 0, 1.85, 3.3, col, '#9e5464', 0.52);
      c.restore();
    }
    softCircle(c, 9, 8.2, 1.45, '#f9d464', '#b57b28', 0.45);
  }
}

function jumpFish(c: Ctx) {
  softEllipse(c, 5.2, 4, 3.8, 2, linGrad(c, 1, 2, 9, 6, [[0, '#ffc48a'], [0.55, '#f68a62'], [1, '#fff4cc']]), INK_SOFT, 0.62);
  c.beginPath();
  c.moveTo(8.5, 4);
  c.lineTo(11.4, 1.4);
  c.lineTo(11.4, 6.6);
  c.closePath();
  c.fillStyle = '#f2825a';
  c.fill();
  softCircle(c, 3, 3.5, 0.58, INK);
}

/** Chòi Trà Sen Cổ Kính giữa Đầm Sen (đồng bộ b_teahouse.png — gỗ mật ong & ngói xanh ngọc celadon) */
function pavilion(c: Ctx) {
  softEllipse(c, 20, 39.5, 18, 3.2, 'rgba(34,76,66,0.24)');
  // Sàn gỗ mật ong ấm
  fillRoundRect(c, 3, 33, 34, 5.5, 1.8, '#d99e62', INK, 0.85);
  fillRoundRect(c, 3, 33, 34, 1.6, 0.8, '#f4cf9a');
  // 4 cột gỗ mật ong chạm khắc
  for (const x of [6, 14, 24, 32]) {
    fillRoundRect(c, x, 17, 2.4, 16.5, 0.6, '#d69758', INK, 0.65);
  }
  // Bàn trà nhỏ & ấm trà gốm kem
  fillRoundRect(c, 14, 26, 12, 2.4, 0.8, '#c68a50', INK, 0.65);
  softCircle(c, 20, 24.8, 1.5, '#fffcf2', '#9c856b', 0.5);
  // Đèn lồng giấy vàng ấm treo dưới mái
  for (const lx of [10.5, 29.5]) {
    softEllipse(c, lx, 21.5, 2.1, 2.7, '#f8b956', '#9e6224', 0.6);
    softCircle(c, lx, 21.5, 1.15, '#fff7c2');
  }
  // Mái ngói cong ngọc bích celadon + viền gỗ mật ong
  c.beginPath();
  c.moveTo(1, 18.5);
  c.quadraticCurveTo(10, 12, 20, 5);
  c.quadraticCurveTo(30, 12, 39, 18.5);
  c.quadraticCurveTo(20, 20.5, 1, 18.5);
  c.closePath();
  c.fillStyle = linGrad(c, 0, 5, 0, 19, [[0, '#c8e0b6'], [0.55, '#8ebc9a'], [1, '#61927a']]);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 0.95;
  c.stroke();
  // Chóp hoa sen gỗ điêu khắc trên đỉnh
  softCircle(c, 20, 3.8, 2.2, '#f2c17e', INK, 0.65);
}

function netRack(c: Ctx) {
  softEllipse(c, 13, 24, 11, 2, 'rgba(78,52,28,0.22)');
  fillRoundRect(c, 3, 3, 2.4, 21, 0.8, '#ba804c', INK, 0.75);
  fillRoundRect(c, 20.6, 3, 2.4, 21, 0.8, '#ba804c', INK, 0.75);
  fillRoundRect(c, 1.5, 2.8, 23, 2.4, 0.8, '#dfa76e', INK, 0.75);
  c.strokeStyle = '#f6eedb';
  c.lineWidth = 0.85;
  for (let x = 6; x <= 20; x += 2.8) {
    c.beginPath();
    c.moveTo(x, 5.2);
    c.quadraticCurveTo(x + 0.8, 12, x, 18.5 + (x % 3));
    c.stroke();
  }
  for (let y = 7; y <= 17; y += 2.8) {
    c.beginPath();
    c.moveTo(5.5, y);
    c.quadraticCurveTo(13, y + 1.8, 20.5, y);
    c.stroke();
  }
  for (const x of [7, 13, 19]) softCircle(c, x, 19.2, 1.35, '#f07c6b', '#9e463a', 0.5);
}

/** Cầu Đá Sa Thạch Kem Vòm Cổ Tích Bắc-Nam (48×96 logic = 3×6 ô) */
function bridgeStoneV(c: Ctx) {
  const W = 48;
  const H = 96;
  // Mặt cầu đá sa thạch kem-mật ong nắng ấm
  fillRoundRect(
    c,
    5,
    1,
    W - 10,
    H - 2,
    3.5,
    linGrad(c, 0, 0, 0, H, [
      [0, '#dfcfb4'],
      [0.5, '#f6edd9'],
      [1, '#dfcfb4'],
    ]),
    '#856648',
    1.0,
  );
  // Bậc đá chạm tròn hai đầu cầu
  c.strokeStyle = '#b49876';
  c.lineWidth = 1.15;
  for (const sy of [6, 13, 20, 76, 83, 90]) {
    c.beginPath();
    c.moveTo(9, sy);
    c.lineTo(W - 9, sy);
    c.stroke();
  }
  // Phù điêu hoa sen vàng ở đỉnh vòm giữa cầu
  softCircle(c, W / 2, H / 2, 8.5, '#ede0c6', '#a88c6a', 0.85);
  softCircle(c, W / 2, H / 2, 4.2, '#f5c452', '#a87226', 0.65);
  softCircle(c, W / 2, H / 2, 1.9, '#fff7cc');
  // Lan can đá sa thạch kem hai bên
  fillRoundRect(c, 2.5, 1, 5.5, H - 2, 2.2, '#f4ead6', '#856648', 0.9);
  fillRoundRect(c, W - 8, 1, 5.5, H - 2, 2.2, '#f4ead6', '#856648', 0.9);
  // Khóm rêu cỏ mềm & hoa li ti ven 4 chân cầu hòa vào bờ hữu cơ
  for (const [mx, my] of [[7.5, 4], [W - 7.5, 4], [7.5, H - 4], [W - 7.5, H - 4]]) {
    softEllipse(c, mx, my, 3.0, 1.6, 'rgba(116,196,98,0.78)');
    softCircle(c, mx - 0.8, my - 0.3, 0.8, '#fff7cc');
  }
  // Trụ đèn búp sen vàng ấm dọc lan can
  for (const py of [3, 25, 46, 68, 88]) {
    for (const px of [1.5, W - 8.5]) {
      fillRoundRect(c, px, py, 7, 6.5, 1.8, '#faf2e2', '#856648', 0.85);
      softCircle(c, px + 3.5, py + 1.5, 2.2, '#f8cc58', '#a67224', 0.55);
      softCircle(c, px + 3.1, py + 1.1, 0.85, '#fffbe0');
    }
  }
}

/** Cầu Đá Sa Thạch Kem Vòm Cổ Tích Đông-Tây (112×48 logic = 7×3 ô) */
function bridgeStoneH(c: Ctx) {
  const W = 112;
  // Gầm vòm cuốn mềm ấm phía dưới
  c.beginPath();
  c.moveTo(4, 34);
  c.lineTo(W - 4, 34);
  c.lineTo(W - 4, 46);
  c.lineTo(86, 46);
  c.quadraticCurveTo(W / 2, 28, 26, 46);
  c.lineTo(4, 46);
  c.closePath();
  c.fillStyle = '#9d8265';
  c.fill();
  c.strokeStyle = '#73573d';
  c.lineWidth = 1.2;
  c.stroke();
  // Gợn phản chiếu sáng dịu dưới vòm cầu đá qua mặt nước
  c.strokeStyle = 'rgba(232,250,255,0.52)';
  c.lineWidth = 1.0;
  c.beginPath();
  c.moveTo(32, 45.2);
  c.quadraticCurveTo(W / 2, 43.2, 80, 45.2);
  c.stroke();

  // Mặt cầu cong sa thạch kem nắng
  c.beginPath();
  c.moveTo(2, 12);
  c.quadraticCurveTo(W / 2, 1, W - 2, 12);
  c.lineTo(W - 2, 37);
  c.quadraticCurveTo(W / 2, 28, 2, 37);
  c.closePath();
  c.fillStyle = linGrad(c, 0, 4, W, 38, [
    [0, '#dfcfb4'],
    [0.5, '#f7eedc'],
    [1, '#dfcfb4'],
  ]);
  c.fill();
  c.strokeStyle = '#856648';
  c.lineWidth = 1.0;
  c.stroke();

  // Lan can trên & dưới uốn cong đá kem
  c.strokeStyle = '#f8f0e0';
  c.lineWidth = 4.0;
  c.beginPath();
  c.moveTo(3, 12);
  c.quadraticCurveTo(W / 2, 1.5, W - 3, 12);
  c.moveTo(3, 36);
  c.quadraticCurveTo(W / 2, 27, W - 3, 36);
  c.stroke();
  c.strokeStyle = '#947455';
  c.lineWidth = 0.95;
  c.beginPath();
  c.moveTo(3, 10);
  c.quadraticCurveTo(W / 2, -0.5, W - 3, 10);
  c.moveTo(3, 38);
  c.quadraticCurveTo(W / 2, 29, W - 3, 38);
  c.stroke();

  // Hoa sen giữa cầu, dây leo rêu nhỏ & trụ búp sen vàng ấm
  softEllipse(c, W / 2, 20, 8.2, 5.2, '#faf3e4', '#a88c6a', 0.8);
  softEllipse(c, W / 2, 20, 3.8, 2.4, '#f5c452');
  for (const [ivx, ivy] of [[20, 39], [92, 39], [36, 35], [76, 35]] as const) {
    softEllipse(c, ivx, ivy, 3.2, 1.6, 'rgba(116,196,102,0.72)');
  }
  for (const px of [5, 30, 56, 82, 107]) {
    const lift = Math.sin((px / W) * Math.PI) * 7.5;
    for (const py of [11 - lift, 35 - lift * 0.72]) {
      fillRoundRect(c, px - 3, py - 3, 6, 6, 1.8, '#faf2e2', '#856648', 0.8);
      softCircle(c, px, py - 2.2, 2.0, '#f8cc58', '#a67224', 0.55);
      softCircle(c, px - 0.3, py - 2.5, 0.75, '#fffbe0');
    }
  }
}

/** Hải Đăng San Hô (đồng bộ b_lighthouse.png — móng đá kem, sọc san hô & kem, mái vòm san hô) */
function lighthouse(c: Ctx) {
  softEllipse(c, 20, 68.5, 17, 4, 'rgba(96,72,42,0.24)');
  softEllipse(c, 20, 64, 15.5, 6.5, '#e8d9bc', '#8c6d4e', 0.95);
  softEllipse(c, 16, 62.5, 8, 3.5, '#f7eed9');
  const bands: [number, number, string][] = [
    [52, 62, '#ee7864'],
    [42, 52, '#fdf6e4'],
    [32, 42, '#ee7864'],
    [22, 32, '#fdf6e4'],
  ];
  for (const [y0, y1, col] of bands) {
    const w0 = 9 + ((y0 - 20) / 42) * 8;
    const w1 = 9 + ((y1 - 20) / 42) * 8;
    c.beginPath();
    c.moveTo(20 - w0 / 2, y0);
    c.lineTo(20 + w0 / 2, y0);
    c.lineTo(20 + w1 / 2, y1);
    c.lineTo(20 - w1 / 2, y1);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.8;
    c.stroke();
  }
  fillRoundRect(c, 17, 54, 6, 8, 1.5, '#c48a54', INK, 0.75);
  softCircle(c, 20, 46.5, 2.2, '#7bcce8', INK_SOFT, 0.75);
  softCircle(c, 20, 36.5, 2.0, '#ffe888', INK_SOFT, 0.7);
  fillRoundRect(c, 11.5, 20, 17, 3, 1, '#9c6638', INK, 0.8);
  fillRoundRect(c, 14.5, 11, 11, 9.5, 1.5, '#fff09c', INK, 0.85);
  softCircle(c, 20, 15.8, 3.6, '#fffef2');
  c.beginPath();
  c.moveTo(12.5, 11.5);
  c.quadraticCurveTo(20, 3, 27.5, 11.5);
  c.closePath();
  c.fillStyle = '#eb725d';
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 0.85;
  c.stroke();
  c.strokeStyle = '#f2c158';
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(20, 6.2);
  c.lineTo(20, 2);
  c.stroke();
  softCircle(c, 20, 2, 1.4, '#ffe888', INK_SOFT, 0.5);
}

/** Tảng đá rêu cổ tích nhô lên giữa hồ (rock_lake) */
function rockLake(c: Ctx) {
  // Vầng sóng nước ngọc dịu quanh chân đá
  softEllipse(c, 14, 19.2, 12.2, 3.6, 'rgba(220,250,255,0.44)');
  softEllipse(c, 14, 18.6, 10.6, 2.8, 'rgba(42,126,154,0.22)');
  // Khối đá cuội bo tròn ấm áp
  softEllipse(
    c,
    13.5,
    13.5,
    9.8,
    6.4,
    linGrad(c, 5, 7, 22, 19, [
      [0, '#e6dfd0'],
      [0.55, '#c8c0b0'],
      [1, '#9f988b'],
    ]),
    '#746759',
    0.85,
  );
  // Mảng nắng kem & chỏm rêu mềm trên đỉnh đá
  softEllipse(c, 10.5, 10.2, 4.2, 2.0, 'rgba(255,253,245,0.52)');
  softEllipse(c, 16.2, 11.2, 4.4, 2.1, '#76c668', '#528d48', 0.55);
  softEllipse(c, 15.6, 10.6, 2.3, 1.0, '#aee586');
  // Vệt bọt nước lấp lánh ôm sát đáy đá
  c.strokeStyle = 'rgba(244,254,255,0.78)';
  c.lineWidth = 1.0;
  c.beginPath();
  c.arc(14, 18.0, 9.2, 0.15, Math.PI - 0.15);
  c.stroke();
}

/** Cọc neo thuyền gỗ tuyết tùng quấn dây thừng (dock_post) */
function dockPost(c: Ctx) {
  softEllipse(c, 8, 17.6, 5.6, 1.8, 'rgba(224,250,255,0.45)');
  const postG = linGrad(c, 4.5, 4, 11.5, 18, [
    [0, '#efc48d'],
    [0.55, '#cf9458'],
    [1, '#9e6536'],
  ]);
  fillRoundRect(c, 4.8, 3.8, 6.4, 14.2, 2.0, postG, INK, 0.8);
  softEllipse(c, 8, 4.4, 3.1, 1.35, '#f6d6a6', INK_SOFT, 0.65);
  // 2 vòng dây thừng kem quấn quanh cọc
  for (const ry of [9.0, 11.2]) {
    fillRoundRect(c, 4.2, ry, 7.6, 1.7, 0.8, '#f5e7c8', '#9c7c52', 0.55);
  }
}

/** Thác Băng Cực Phong động 4 khung phong cách Ghibli pastel trong veo (mỗi khung 64×80 logic HD 2×) */
function waterfallSheet(c: Ctx) {
  const FW = 64;
  const FH = 80;
  for (let f = 0; f < 4; f++) {
    const ox = f * FW;
    // Vách đá tuyết pastel mềm 2 bên sườn thác
    c.beginPath();
    c.moveTo(ox + 2, FH - 6);
    c.lineTo(ox + 6, 12);
    c.lineTo(ox + 22, 6);
    c.lineTo(ox + 42, 6);
    c.lineTo(ox + 58, 12);
    c.lineTo(ox + 62, FH - 6);
    c.closePath();
    c.fillStyle = linGrad(c, ox, 6, ox, FH, [
      [0, '#c0cddb'],
      [0.48, '#95a7bc'],
      [1, '#6f8299'],
    ]);
    c.fill();
    c.strokeStyle = '#53657c';
    c.lineWidth = 1.0;
    c.stroke();

    // Đỉnh tuyết trắng kem dày bồng bềnh
    c.beginPath();
    c.moveTo(ox + 4, 15);
    c.quadraticCurveTo(ox + 15, 3, ox + 32, 5);
    c.quadraticCurveTo(ox + 49, 3, ox + 60, 15);
    c.quadraticCurveTo(ox + 52, 22, ox + 45, 17);
    c.lineTo(ox + 19, 17);
    c.quadraticCurveTo(ox + 12, 22, ox + 4, 15);
    c.closePath();
    c.fillStyle = '#f8fcff';
    c.fill();
    c.strokeStyle = '#b4d2e8';
    c.lineWidth = 0.7;
    c.stroke();

    // Dòng thác pha lê xanh băng trong veo tuôn trào
    const streamG = linGrad(c, ox + 17, 10, ox + 47, FH - 8, [
      [0, '#effaff'],
      [0.32, '#78d0f4'],
      [0.72, '#4fb8e6'],
      [1, '#eaf8ff'],
    ]);
    fillRoundRect(c, ox + 18, 10, 28, FH - 18, 4.5, streamG);

    // Dải bọt nắng chảy dọc dịch chuyển mượt theo 4 khung hình
    const shift = f * 12;
    for (const [sx, w, alpha] of [
      [21, 3.0, 0.82],
      [27, 4.0, 0.9],
      [34, 3.4, 0.85],
      [40, 2.6, 0.76],
    ] as const) {
      for (let k = -1; k < 4; k++) {
        const yy = 12 + ((k * 18 + shift + (sx % 7) * 3) % (FH - 24));
        if (yy >= 10 && yy <= FH - 16) {
          fillRoundRect(c, ox + sx, yy, w, 10, 1.6, `rgba(255,255,255,${alpha})`);
        }
      }
    }

    // Nhũ băng pha lê sáng dịu rủ 2 bên mép thác
    for (const [ix, ih] of [[15, 10], [17.5, 13], [46.5, 12], [49, 9]] as const) {
      c.beginPath();
      c.moveTo(ox + ix - 1.5, 15);
      c.lineTo(ox + ix + 1.5, 15);
      c.lineTo(ox + ix, 15 + ih);
      c.closePath();
      c.fillStyle = '#d4f2ff';
      c.fill();
      c.strokeStyle = '#7ebee0';
      c.lineWidth = 0.45;
      c.stroke();
    }

    // Đám mây bọt sương tung trắng xóa & vòng sóng pha lê nơi chân thác đổ xuống hồ băng
    const foamPulse = f % 2 === 0 ? 1 : 0.93;
    softEllipse(c, ox + 32, FH - 6.5, 27.0 * foamPulse, 7.2, 'rgba(182,238,255,0.46)');
    softEllipse(c, ox + 32, FH - 8, 23.0 * foamPulse, 6.2, 'rgba(232,248,255,0.90)');
    for (const [fx, fy, fr] of [
      [19, FH - 9, 5.2],
      [27.5, FH - 10, 6.8],
      [36.5, FH - 10, 6.8],
      [45, FH - 9, 5.2],
    ] as const) {
      softCircle(c, ox + fx + (f % 2 ? 1 : -1), fy, fr * (f % 2 ? 0.94 : 1.05), 'rgba(255,255,255,0.95)');
    }
  }
}

/** Cổng Mặt Trời Chìm bằng đá ngà & vàng hồng (sun_gate_arch — V20 sunset_mirage) */
function sunGateArch(c: Ctx) {
  // Vầng phản chiếu nắng vàng hồng trên mặt biển gương dưới chân cổng
  const reflG = c.createRadialGradient(36, 56, 4, 36, 56, 32);
  reflG.addColorStop(0, 'rgba(255, 224, 150, 0.62)');
  reflG.addColorStop(0.55, 'rgba(251, 146, 120, 0.28)');
  reflG.addColorStop(1, 'rgba(251, 146, 120, 0)');
  c.fillStyle = reflG;
  c.beginPath();
  c.ellipse(36, 56, 32, 11, 0, 0, Math.PI * 2);
  c.fill();

  // Bóng nước mềm của hai trụ cổng
  softEllipse(c, 18, 60, 9.5, 3.0, 'rgba(136, 62, 54, 0.28)');
  softEllipse(c, 54, 60, 9.5, 3.0, 'rgba(136, 62, 54, 0.28)');

  // Hai trụ đá ngà viền vàng hồng chìm nửa chân xuống nước
  for (const px of [14.5, 50.5]) {
    // Bệ đá ngầm ánh đồng
    fillRoundRect(
      c,
      px - 2.2,
      51.5,
      11.4,
      8.5,
      2.6,
      linGrad(c, px - 2, 51, px + 9, 60, [
        [0, '#f6d5aa'],
        [0.55, '#d99872'],
        [1, '#9d5b4a'],
      ]),
      '#6b3830',
      0.85,
    );
    // Thân trụ torii vàng hồng-ngà
    fillRoundRect(
      c,
      px,
      19,
      7.0,
      34.5,
      1.6,
      linGrad(c, px, 19, px + 7, 19, [
        [0, '#fff5e4'],
        [0.45, '#f6c39c'],
        [1, '#c97864'],
      ]),
      '#6b3830',
      0.85,
    );
    // Đai đồng chạm khắc giữa trụ
    fillRoundRect(c, px - 0.8, 35.5, 8.6, 2.8, 0.9, '#fcd374', '#8f5228', 0.65);
    // Vòng sóng ngọc trai vỗ quanh chân trụ
    c.strokeStyle = 'rgba(255, 248, 232, 0.82)';
    c.lineWidth = 1.15;
    c.beginPath();
    c.ellipse(px + 3.5, 59.8, 10.2, 3.1, 0, 0.08, Math.PI - 0.08);
    c.stroke();
    c.strokeStyle = 'rgba(254, 215, 170, 0.45)';
    c.lineWidth = 0.85;
    c.beginPath();
    c.ellipse(px + 3.5, 61.2, 13.4, 3.9, 0, 0.15, Math.PI - 0.15);
    c.stroke();
  }

  // Thanh ngang phụ (nuki) bằng vàng hồng & đầu nạm ngọc
  fillRoundRect(
    c,
    7.5,
    24.5,
    57,
    4.6,
    1.8,
    linGrad(c, 7.5, 24.5, 7.5, 29.1, [
      [0, '#ffe8c8'],
      [0.5, '#ee9f82'],
      [1, '#bc6756'],
    ]),
    '#6b3830',
    0.85,
  );
  softCircle(c, 9.5, 26.8, 1.3, '#fde68a');
  softCircle(c, 62.5, 26.8, 1.3, '#fde68a');

  // Đôi dải lụa hoàng hôn bay mềm rủ từ xà ngang
  for (const [rx, dir] of [
    [24.5, -1],
    [47.5, 1],
  ] as const) {
    c.beginPath();
    c.moveTo(rx, 29);
    c.quadraticCurveTo(rx + dir * 2.4, 36, rx + dir * 0.8, 42.5);
    c.quadraticCurveTo(rx + dir * 3.4, 36.5, rx + 2.4, 29);
    c.closePath();
    c.fillStyle = 'rgba(253, 186, 116, 0.86)';
    c.fill();
    c.strokeStyle = 'rgba(180, 83, 60, 0.52)';
    c.lineWidth = 0.45;
    c.stroke();
  }

  // Mái vòm lớn (kasagi) uốn cong kiểu Ghibli hoàng hôn
  c.beginPath();
  c.moveTo(2.5, 14.5);
  c.quadraticCurveTo(36, 21.8, 69.5, 14.5);
  c.lineTo(66.5, 21.5);
  c.quadraticCurveTo(36, 26.8, 5.5, 21.5);
  c.closePath();
  c.fillStyle = linGrad(c, 0, 14, 0, 26, [
    [0, '#fff4dc'],
    [0.42, '#f5a97f'],
    [1, '#b85a50'],
  ]);
  c.fill();
  c.strokeStyle = '#62312a';
  c.lineWidth = 0.95;
  c.stroke();

  // Viền nóc vàng ròng rực nắng
  c.strokeStyle = '#fef08a';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(4.0, 14.8);
  c.quadraticCurveTo(36, 21.6, 68.0, 14.8);
  c.stroke();

  // Đĩa Mặt Trời Hoàng Kim phát sáng lơ lửng ngay giữa đỉnh cổng!
  const sunGlow = c.createRadialGradient(36, 13.5, 1.5, 36, 13.5, 14.5);
  sunGlow.addColorStop(0, 'rgba(255, 252, 224, 0.95)');
  sunGlow.addColorStop(0.45, 'rgba(253, 186, 116, 0.62)');
  sunGlow.addColorStop(1, 'rgba(244, 114, 182, 0)');
  c.fillStyle = sunGlow;
  c.beginPath();
  c.arc(36, 13.5, 14.5, 0, Math.PI * 2);
  c.fill();

  // Vòng nhật thực mỏng quanh đĩa mặt trời
  c.strokeStyle = 'rgba(254, 240, 138, 0.88)';
  c.lineWidth = 1.05;
  c.beginPath();
  c.arc(36, 13.5, 8.6, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.beginPath();
    c.moveTo(36 + Math.cos(a) * 9.3, 13.5 + Math.sin(a) * 9.3);
    c.lineTo(36 + Math.cos(a) * 12.2, 13.5 + Math.sin(a) * 12.2);
    c.stroke();
  }
  softCircle(c, 36, 13.5, 6.2, '#fde078', '#b4532a', 0.7);
  softCircle(c, 34.4, 11.9, 2.5, '#fffef2');

  // Ấn phù mặt trời giữa thanh ngang
  fillRoundRect(c, 32.5, 22.8, 7.0, 7.6, 2.0, '#fff4dc', '#7d4034', 0.75);
  softCircle(c, 36, 26.6, 2.0, '#f59e0b');
}

/** Cụm tinh thể hổ phách hoàng hôn (sunset_crystal — sunset_mirage) */
function sunsetCrystal(c: Ctx) {
  softEllipse(c, 10, 24.5, 7.8, 2.6, 'rgba(180, 83, 60, 0.28)');
  const glow = c.createRadialGradient(10, 16, 1, 10, 16, 10.5);
  glow.addColorStop(0, 'rgba(254, 215, 170, 0.56)');
  glow.addColorStop(0.6, 'rgba(244, 114, 182, 0.22)');
  glow.addColorStop(1, 'rgba(244, 114, 182, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, 20, 28);

  const shard = (bx: number, by: number, tx: number, ty: number, hw: number, c0: string, c1: string) => {
    c.beginPath();
    c.moveTo(tx, ty);
    c.lineTo(bx + hw, by - 4);
    c.lineTo(bx + hw * 0.7, by);
    c.lineTo(bx - hw * 0.7, by);
    c.lineTo(bx - hw, by - 4);
    c.closePath();
    c.fillStyle = linGrad(c, tx, ty, bx, by, [
      [0, c0],
      [1, c1],
    ]);
    c.fill();
    c.strokeStyle = '#8b4340';
    c.lineWidth = 0.65;
    c.stroke();
    c.fillStyle = 'rgba(255, 252, 240, 0.62)';
    c.beginPath();
    c.moveTo(tx, ty + 1.2);
    c.lineTo(bx - hw * 0.12, by - 3);
    c.lineTo(bx - hw * 0.58, by - 4);
    c.closePath();
    c.fill();
  };
  shard(6.5, 24, 3.6, 12.2, 2.7, '#fde68a', '#f472b6');
  shard(13.8, 24, 16.5, 13.6, 2.6, '#fed7aa', '#ec4899');
  shard(10.0, 24.5, 10.0, 5.2, 3.6, '#fffbeb', '#f97316');
  softCircle(c, 10.0, 6.4, 0.9, '#ffffff');
}

/** Tháp đá thiên thạch pha lê tinh vân (astral_spire — starfall_abyss V21/V22) */
function astralSpire(c: Ctx) {
  // Vầng tinh vân tím-lam dưới chân tháp
  const halo = c.createRadialGradient(18, 28, 2, 18, 28, 17.5);
  halo.addColorStop(0, 'rgba(103, 232, 249, 0.48)');
  halo.addColorStop(0.5, 'rgba(168, 85, 247, 0.28)');
  halo.addColorStop(1, 'rgba(79, 70, 229, 0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(18, 28, 17.5, 0, Math.PI * 2);
  c.fill();

  softEllipse(c, 18, 50.5, 12.5, 3.6, 'rgba(15, 10, 46, 0.45)');
  c.strokeStyle = 'rgba(103, 232, 249, 0.68)';
  c.lineWidth = 1.05;
  c.beginPath();
  c.ellipse(18, 49.6, 11.8, 3.2, 0, 0, Math.PI * 2);
  c.stroke();

  // Chân đế đá obsidian lục giác
  c.beginPath();
  c.moveTo(9.5, 48.5);
  c.lineTo(12.2, 41.5);
  c.lineTo(23.8, 41.5);
  c.lineTo(26.5, 48.5);
  c.lineTo(18, 51.2);
  c.closePath();
  c.fillStyle = linGrad(c, 10, 41, 26, 51, [
    [0, '#475569'],
    [0.5, '#26234d'],
    [1, '#11102a'],
  ]);
  c.fill();
  c.strokeStyle = '#67e8f9';
  c.lineWidth = 0.65;
  c.stroke();

  // Thân tháp pha lê thiên thạch lơ lửng tách nhẹ khỏi đế
  c.beginPath();
  c.moveTo(18, 5.0);
  c.lineTo(25.2, 20.5);
  c.lineTo(22.4, 38.5);
  c.lineTo(18, 42.5);
  c.lineTo(13.6, 38.5);
  c.lineTo(10.8, 20.5);
  c.closePath();
  c.fillStyle = linGrad(c, 11, 5, 25, 42, [
    [0, '#e0f2fe'],
    [0.32, '#38bdf8'],
    [0.68, '#7c3aed'],
    [1, '#1e1b4b'],
  ]);
  c.fill();
  c.strokeStyle = '#c4b5fd';
  c.lineWidth = 0.85;
  c.stroke();

  // Mảng cắt pha lê sáng mặt trái
  c.beginPath();
  c.moveTo(18, 6.2);
  c.lineTo(17.8, 40.5);
  c.lineTo(13.8, 37.8);
  c.lineTo(11.4, 20.8);
  c.closePath();
  c.fillStyle = 'rgba(207, 250, 254, 0.34)';
  c.fill();

  // Lõi sao băng cổ ngữ phát sáng giữa tháp
  c.fillStyle = '#fef9c3';
  c.beginPath();
  c.moveTo(18, 17.5);
  c.lineTo(20.6, 23.0);
  c.lineTo(18, 28.5);
  c.lineTo(15.4, 23.0);
  c.closePath();
  c.fill();
  softCircle(c, 18, 23.0, 1.5, '#ffffff');

  // Vòng quỹ đạo tinh tú nghiêng ôm quanh tháp
  c.save();
  c.translate(18, 23.5);
  c.rotate(-0.28);
  c.strokeStyle = 'rgba(232, 121, 249, 0.78)';
  c.lineWidth = 1.15;
  c.beginPath();
  c.ellipse(0, 0, 14.2, 3.8, 0, 0, Math.PI * 2);
  c.stroke();
  softCircle(c, -13.6, 0.4, 1.4, '#67e8f9');
  softCircle(c, 13.6, -0.4, 1.25, '#f0abfc');
  c.restore();

  // Ngôi sao 4 cánh trên đỉnh tháp
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(18, 1.2);
  c.quadraticCurveTo(18, 4.8, 21.6, 4.8);
  c.quadraticCurveTo(18, 4.8, 18, 8.4);
  c.quadraticCurveTo(18, 4.8, 14.4, 4.8);
  c.quadraticCurveTo(18, 4.8, 18, 1.2);
  c.fill();
}

/** Cụm tinh thể thạch anh tinh vân lam-tím (star_crystal — starfall_abyss) */
function starCrystal(c: Ctx) {
  softEllipse(c, 10, 24.5, 7.6, 2.5, 'rgba(15, 10, 46, 0.40)');
  const glow = c.createRadialGradient(10, 16, 1, 10, 16, 10.5);
  glow.addColorStop(0, 'rgba(103, 232, 249, 0.56)');
  glow.addColorStop(0.6, 'rgba(192, 132, 252, 0.26)');
  glow.addColorStop(1, 'rgba(192, 132, 252, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, 20, 28);

  const shard = (bx: number, by: number, tx: number, ty: number, hw: number, c0: string, c1: string) => {
    c.beginPath();
    c.moveTo(tx, ty);
    c.lineTo(bx + hw, by - 4);
    c.lineTo(bx + hw * 0.7, by);
    c.lineTo(bx - hw * 0.7, by);
    c.lineTo(bx - hw, by - 4);
    c.closePath();
    c.fillStyle = linGrad(c, tx, ty, bx, by, [
      [0, c0],
      [1, c1],
    ]);
    c.fill();
    c.strokeStyle = '#312e81';
    c.lineWidth = 0.65;
    c.stroke();
    c.fillStyle = 'rgba(236, 254, 255, 0.62)';
    c.beginPath();
    c.moveTo(tx, ty + 1.2);
    c.lineTo(bx - hw * 0.1, by - 3);
    c.lineTo(bx - hw * 0.58, by - 4);
    c.closePath();
    c.fill();
  };
  shard(6.5, 24, 3.8, 12.6, 2.7, '#f0abfc', '#7e22ce');
  shard(13.8, 24, 16.4, 13.8, 2.6, '#a5f3fc', '#4f46e5');
  shard(10.0, 24.5, 10.0, 5.2, 3.6, '#ecfeff', '#22d3ee');
  softCircle(c, 10.0, 6.2, 0.95, '#ffffff');
}

// =========================================================================
// 🐟 8 LOÀI CÁ NHẢY MẶT NƯỚC HD 2× (ĐA DẠNG THEO 6 BẢN ĐỒ)
// =========================================================================

function drawLeapingFishBase(
  c: Ctx,
  opts: {
    top: string;
    mid: string;
    belly: string;
    fin: string;
    outline: string;
    stripe?: string;
    spots?: string[];
    spear?: boolean;
    tallDorsal?: boolean;
    ribbonTail?: boolean;
    glow?: string;
  },
) {
  if (opts.glow) {
    const g = c.createRadialGradient(13, 7, 1, 13, 7, 11.5);
    g.addColorStop(0, opts.glow);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(13, 7, 11.5, 0, Math.PI * 2);
    c.fill();
  }

  // Đuôi cá xòe mượt (mũi cá hướng PHẢI để khớp với atan2(vy, vx)!)
  c.beginPath();
  if (opts.ribbonTail) {
    c.moveTo(8.2, 7.0);
    c.quadraticCurveTo(3.2, 2.2, 0.8, 2.6);
    c.quadraticCurveTo(3.4, 6.2, 4.4, 7.0);
    c.quadraticCurveTo(3.2, 8.2, 0.8, 11.6);
    c.quadraticCurveTo(4.0, 11.4, 8.2, 7.6);
  } else {
    c.moveTo(7.8, 7.0);
    c.lineTo(1.6, 2.5);
    c.quadraticCurveTo(4.4, 7.0, 1.6, 11.5);
    c.lineTo(7.8, 7.5);
  }
  c.closePath();
  c.fillStyle = opts.fin;
  c.fill();
  c.strokeStyle = opts.outline;
  c.lineWidth = 0.65;
  c.stroke();

  // Vây lưng uốn cong
  c.beginPath();
  if (opts.tallDorsal) {
    c.moveTo(9.0, 5.0);
    c.quadraticCurveTo(13.5, 0.5, 17.8, 3.8);
    c.lineTo(15.2, 5.4);
  } else {
    c.moveTo(9.2, 5.1);
    c.quadraticCurveTo(13.2, 1.8, 16.4, 4.7);
    c.lineTo(13.8, 5.5);
  }
  c.closePath();
  c.fillStyle = opts.fin;
  c.fill();
  c.strokeStyle = opts.outline;
  c.lineWidth = 0.55;
  c.stroke();

  // Vây bụng nhỏ
  c.beginPath();
  c.moveTo(11.6, 9.2);
  c.quadraticCurveTo(13.4, 12.6, 15.2, 9.6);
  c.closePath();
  c.fillStyle = opts.fin;
  c.fill();

  // Mũi kiếm (dành cho Cá Kiếm / Cá Ngừ Đại Dương)
  if (opts.spear) {
    c.beginPath();
    c.moveTo(19.6, 6.2);
    c.lineTo(23.7, 6.8);
    c.lineTo(19.6, 7.8);
    c.closePath();
    c.fillStyle = opts.top;
    c.fill();
    c.strokeStyle = opts.outline;
    c.lineWidth = 0.5;
    c.stroke();
  }

  // Thân cá thuôn cong khỏe khoắn
  c.beginPath();
  c.moveTo(7.2, 7.2);
  c.quadraticCurveTo(13.8, 2.8, 20.6, 6.7);
  c.quadraticCurveTo(21.4, 7.3, 20.4, 8.1);
  c.quadraticCurveTo(13.8, 11.4, 7.2, 7.2);
  c.closePath();
  c.fillStyle = linGrad(c, 14, 3.2, 14, 10.6, [
    [0, opts.top],
    [0.52, opts.mid],
    [1, opts.belly],
  ]);
  c.fill();
  c.strokeStyle = opts.outline;
  c.lineWidth = 0.72;
  c.stroke();

  // Sọc hoặc họa tiết đốm màu đặc trưng
  if (opts.stripe) {
    c.strokeStyle = opts.stripe;
    c.lineWidth = 1.15;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(9.4, 7.1);
    c.quadraticCurveTo(14.0, 5.5, 18.2, 6.9);
    c.stroke();
  }
  if (opts.spots) {
    const coords: [number, number, number][] = [
      [11.4, 6.2, 1.35],
      [14.6, 5.9, 1.45],
      [16.8, 7.2, 1.0],
      [12.8, 7.8, 0.9],
    ];
    coords.forEach(([sx, sy, sr], idx) => {
      const col = opts.spots![idx % opts.spots!.length];
      softCircle(c, sx, sy, sr, col);
    });
  }

  // Ánh sáng lấp lánh dọc sống lưng
  c.strokeStyle = 'rgba(255,255,255,0.62)';
  c.lineWidth = 0.75;
  c.beginPath();
  c.moveTo(10.6, 5.1);
  c.quadraticCurveTo(14.5, 4.1, 18.0, 5.4);
  c.stroke();

  // Mắt cá sáng trong
  softCircle(c, 18.2, 6.5, 1.05, '#ffffff', opts.outline, 0.4);
  softCircle(c, 18.5, 6.4, 0.55, '#0f172a');
}

export function drawLake(scene: Phaser.Scene) {
  hdCanvas(scene, 'boat_row', 32, 18, 2, rowBoat);
  hdCanvas(scene, 'boat_sail', 32, 40, 2, sailBoat);
  hdCanvas(scene, 'boat_moored', 28, 12, 2, mooredBoat);
  hdCanvas(scene, 'boat_player', 34, 18, 2, playerBoat);
  hdCanvas(scene, 'ship_galleon', 68, 64, 2, shipGalleon);
  hdCanvas(scene, 'duck', 14, 12, 2, duck);
  hdCanvas(scene, 'duckling', 10, 8, 2, duckling);
  hdCanvas(scene, 'lilypad', 18, 16, 2, (c) => lilyPad(c, false));
  hdCanvas(scene, 'lotus', 18, 16, 2, (c) => lilyPad(c, true));
  hdCanvas(scene, 'jumpfish', 12, 8, 2, jumpFish);
  // 8 loài cá nhảy HD chi tiết cho từng bản đồ
  hdCanvas(scene, 'jumpfish_carp', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#f59e0b',
      mid: '#fbbf24',
      belly: '#fef9c3',
      fin: '#fb923c',
      outline: '#78350f',
      stripe: '#fde68a',
    }),
  );
  hdCanvas(scene, 'jumpfish_koi', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#fffaf0',
      mid: '#fef3c7',
      belly: '#ffffff',
      fin: '#fca5a5',
      outline: '#7c2d12',
      spots: ['#ef4444', '#1e293b', '#f97316'],
      ribbonTail: true,
    }),
  );
  hdCanvas(scene, 'jumpfish_marlin', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#1d4ed8',
      mid: '#38bdf8',
      belly: '#e0f2fe',
      fin: '#0ea5e9',
      outline: '#0c4a6e',
      stripe: '#bae6fd',
      spear: true,
      tallDorsal: true,
    }),
  );
  hdCanvas(scene, 'jumpfish_reef', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#fb923c',
      mid: '#facc15',
      belly: '#fef08a',
      fin: '#2dd4bf',
      outline: '#7c2d12',
      spots: ['#ffffff', '#f43f5e'],
    }),
  );
  hdCanvas(scene, 'jumpfish_lava', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#7f1d1d',
      mid: '#ef4444',
      belly: '#fde047',
      fin: '#fb923c',
      outline: '#450a0a',
      stripe: '#fef08a',
      glow: 'rgba(251, 146, 60, 0.45)',
    }),
  );
  hdCanvas(scene, 'jumpfish_frost', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#0284c7',
      mid: '#67e8f9',
      belly: '#ecfeff',
      fin: '#34d399',
      outline: '#083344',
      stripe: '#a7f3d0',
      glow: 'rgba(103, 232, 249, 0.42)',
    }),
  );
  hdCanvas(scene, 'jumpfish_sunset', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#f43f5e',
      mid: '#fb923c',
      belly: '#fef3c7',
      fin: '#fde047',
      outline: '#881337',
      ribbonTail: true,
      glow: 'rgba(253, 186, 116, 0.45)',
    }),
  );
  hdCanvas(scene, 'jumpfish_starfall', 24, 14, 2, (c) =>
    drawLeapingFishBase(c, {
      top: '#312e81',
      mid: '#a855f7',
      belly: '#a5f3fc',
      fin: '#22d3ee',
      outline: '#1e1b4b',
      spots: ['#fef08a', '#67e8f9', '#f0abfc'],
      ribbonTail: true,
      glow: 'rgba(168, 85, 247, 0.5)',
    }),
  );
  hdCanvas(scene, 'pavilion', 40, 42, 2, pavilion);
  hdCanvas(scene, 'net_rack', 26, 26, 2, netRack);
  hdCanvas(scene, 'bridge_stone_v', 48, 96, 2, bridgeStoneV);
  hdCanvas(scene, 'bridge_stone_h', 112, 48, 2, bridgeStoneH);
  hdCanvas(scene, 'lighthouse', 40, 72, 2, lighthouse);
  hdCanvas(scene, 'rock_lake', 28, 22, 2, rockLake);
  hdCanvas(scene, 'dock_post', 16, 20, 2, dockPost);
  hdCanvas(scene, 'sun_gate_arch', 72, 68, 2, sunGateArch);
  hdCanvas(scene, 'sunset_crystal', 20, 28, 2, sunsetCrystal);
  hdCanvas(scene, 'astral_spire', 36, 56, 2, astralSpire);
  hdCanvas(scene, 'star_crystal', 20, 28, 2, starCrystal);
  hdCanvas(scene, 'waterfall', 256, 80, 2, waterfallSheet, [
    { name: '0', x: 0, y: 0, w: 64, h: 80 },
    { name: '1', x: 64, y: 0, w: 64, h: 80 },
    { name: '2', x: 128, y: 0, w: 64, h: 80 },
    { name: '3', x: 192, y: 0, w: 64, h: 80 },
  ]);
}
