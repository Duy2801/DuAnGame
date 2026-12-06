// ============================================================
// THUẬT TOÁN TÌM ĐƯỜNG NGẮN NHẤT (A* 8 HƯỚNG TRÊN LƯỚI ĐỈNH MỊN 8PX + LOS CHÍNH XÁC TỪNG PIXEL)
// Dùng chung nguồn vật cản pixel thống nhất (PROP_FOOTPRINTS + solid/boatSolid + lửa trại động + thuyền neo)
// cho cả đi bộ trên bờ/cầu gỗ và chèo thuyền trên mặt nước across toàn bộ 6 bản đồ 72×52 ô.
// ============================================================

import type { MapData } from './map';
import { T, isWaterTile } from './textures';

export interface Point2D {
  x: number;
  y: number;
}

export interface TileCoord {
  tx: number;
  ty: number;
}

export interface ObstacleRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  tag?: string;
}

export interface PropFootprintDef {
  /** Bề rộng hộp va chạm sát mặt đất (px) */
  w: number;
  /** Bề cao hộp va chạm sát mặt đất (px) */
  h: number;
  /** Độ lệch cạnh dưới y1 so với gốc p.y (mặc định -1px để mép dưới vừa khít chân vật thể) */
  bottomOffsetY?: number;
}

export interface DynamicCampfireObstacle {
  /** Tâm ngang lửa trại (px) */
  x: number;
  /** Tọa độ y của bản ghi playerCampfires (= baseY - 6) */
  y: number;
}

/** Kích thước bước lưới điều hướng mịn (8px = 1/2 ô 16px, căn đỉnh nodeOffset = 0 để tâm mọi ô 16px luôn có nút mở) */
export const NAV_SUB_CELL = 8;
/** Đệm nở nửa hitbox nhân vật cho lưới đi bộ 8px (lớn hơn nhẹ nửa hitbox Chibi 4.53×2.77 và Classic 5.0×3.0) */
export const LAND_NAV_PAD_X = 5.0;
export const LAND_NAV_PAD_Y = 3.6;
/** Đệm nở nửa thân thuyền cho lưới chèo thuyền 8px và kiểm tra va chạm 4 góc thân thuyền */
export const BOAT_NAV_PAD_X = 10.0;
export const BOAT_NAV_PAD_Y = 9.0;
export const BOAT_HULL_PAD_X = 9.5;
export const BOAT_HULL_PAD_Y = 8.5;

/**
 * Bảng kích thước hộp va chạm sát mặt đất chuẩn xác cho toàn bộ đạo cụ rộng / chưa có ô solid đầy đủ.
 * Dùng làm NGUỒN CHÂN LÝ DUY NHẤT cho cả Arcade Physics StaticGroup (`propColliders`) và lưới A* 8px (`landNavGrid`).
 */
export const PROP_FOOTPRINTS: Readonly<Record<string, PropFootprintDef>> = {
  bench: { w: 30, h: 10, bottomOffsetY: -1 },
  picnic_table: { w: 32, h: 13, bottomOffsetY: -1 },
  flower_trellis: { w: 26, h: 10, bottomOffsetY: -1 },
  flowerbed: { w: 20, h: 10, bottomOffsetY: -1 },
  flower_bed: { w: 20, h: 10, bottomOffsetY: -1 },
  lamp: { w: 8, h: 8, bottomOffsetY: -1 },
  silk_lantern: { w: 8, h: 8, bottomOffsetY: -1 },
  aurora_lantern: { w: 8, h: 8, bottomOffsetY: -1 },
  shrine_lantern: { w: 8, h: 8, bottomOffsetY: -1 },
  wisp_lantern: { w: 8, h: 8, bottomOffsetY: -1 },
  tiki_totem: { w: 10, h: 8, bottomOffsetY: -1 },
  signpost: { w: 10, h: 8, bottomOffsetY: -1 },
  campfire_spot: { w: 14, h: 10, bottomOffsetY: -1 },
  lighthouse: { w: 34, h: 16, bottomOffsetY: -2 },
  pavilion: { w: 54, h: 18, bottomOffsetY: -4 },
  teahouse: { w: 54, h: 18, bottomOffsetY: -4 },
  onsen_pavilion: { w: 54, h: 18, bottomOffsetY: -4 },
  pagoda_shrine: { w: 54, h: 18, bottomOffsetY: -4 },
  pearl_shrine: { w: 46, h: 16, bottomOffsetY: -3 },
};

export interface PathfindGrid {
  width: number;
  height: number;
  tileSize: number;
  /**
   * Độ lệch tọa độ tâm nút (px) so với `idx * tileSize`.
   * - Mặc định `tileSize * 0.5` (tâm ô lưới cổ điển).
   * - Đặt `0` cho lưới đỉnh mịn 8px (`(gx * 8, gy * 8)`) để tâm mọi hành lang 1 ô (16px) nằm đúng tại nút lẻ `(2*tx+1, 2*ty+1)`.
   */
  nodeOffset?: number;
  isWalkable: (tx: number, ty: number) => boolean;
  /** Phụ phí nhỏ (tuỳ chọn) để ưu tiên đi giữa lối đi/lòng hồ thoáng thay vì sát mép tường */
  extraCost?: (tx: number, ty: number) => number;
  /**
   * Kiểm tra trực tiếp bằng pixel xem hộp va chạm nhân vật/thuyền đặt tại tâm `(px, py)` có hoàn toàn thông thoáng không.
   * Khi có hàm này, LOS string-pulling & kẹp điểm đích kiểm tra chính xác trên hình hộp vật cản thật (không sai số lưới).
   */
  isPointClear?: (px: number, py: number) => boolean;
  /**
   * Kiểm tra đoạn thẳng liên tục `(ax, ay) -> (bx, by)` bằng giao cắt hình học chính xác (Liang-Barsky slab)
   * với toàn bộ ô tường và hộp vật cản đã nở đệm hitbox — loại bỏ 100% lỗi cạ góc 0.1px và nhanh hơn lấy mẫu dày!
   */
  isSegmentClear?: (ax: number, ay: number, bx: number, by: number) => boolean;
}

export interface PathfindOptions {
  /** Nửa bề rộng hitbox (px) dùng cho kiểm tra tia nhìn dày & ép điểm đích tránh cạ tường */
  padX?: number;
  /** Nửa bề cao hitbox (px) dùng cho kiểm tra tia nhìn dày & ép điểm đích tránh cạ tường */
  padY?: number;
  /** Bán kính (số ô lưới) tìm nút đi được gần nhất khi click trúng ô vật cản/nước */
  snapRadius?: number;
  /** Có rút gọn chuỗi điểm bằng Line-of-Sight string-pulling hay giữ nút lưới gốc */
  smooth?: boolean;
  /** Giới hạn số nút mở rộng tối đa */
  maxExpansions?: number;
}

export interface PathfindResult {
  /** Danh sách điểm đích tọa độ thế giới (px) đã làm mượt, không gồm vị trí xuất phát */
  points: Point2D[];
  /** Chuỗi nút lưới gốc từ nút xuất phát đến nút đích */
  tiles: TileCoord[];
  /** true nếu người chơi click đúng điểm đi được và tới được chính xác điểm đó */
  reachedExact: boolean;
  /** Điểm dừng cuối cùng (px) */
  destination: Point2D;
  /** Tổng chiều dài đường đi (px) */
  distancePx: number;
  /** Số nút đã duyệt trong A* */
  expanded: number;
}

/** Chỉ mục băm không gian 32px giúp tra cứu va chạm hộp vật cản trong O(1) */
export class SpatialObstacleIndex {
  private readonly cellSize = 32;
  private readonly cols: number;
  private readonly rows: number;
  private readonly buckets: (ObstacleRect[] | undefined)[];
  readonly rects: readonly ObstacleRect[];

  constructor(worldW: number, worldH: number, rects: readonly ObstacleRect[]) {
    this.cols = Math.max(1, Math.ceil(worldW / this.cellSize));
    this.rows = Math.max(1, Math.ceil(worldH / this.cellSize));
    this.buckets = new Array(this.cols * this.rows);
    this.rects = rects;

    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const cx0 = Math.max(0, Math.min(this.cols - 1, Math.floor(r.x0 / this.cellSize)));
      const cy0 = Math.max(0, Math.min(this.rows - 1, Math.floor(r.y0 / this.cellSize)));
      const cx1 = Math.max(0, Math.min(this.cols - 1, Math.floor(r.x1 / this.cellSize)));
      const cy1 = Math.max(0, Math.min(this.rows - 1, Math.floor(r.y1 / this.cellSize)));
      for (let cy = cy0; cy <= cy1; cy++) {
        const rowOff = cy * this.cols;
        for (let cx = cx0; cx <= cx1; cx++) {
          const idx = rowOff + cx;
          let bucket = this.buckets[idx];
          if (!bucket) {
            bucket = [];
            this.buckets[idx] = bucket;
          }
          bucket.push(r);
        }
      }
    }
  }

  /** Trả về true nếu hình chữ nhật mở (x0, y0, x1, y1) giao cắt bất kỳ vật cản nào */
  intersects(x0: number, y0: number, x1: number, y1: number): boolean {
    if (this.rects.length === 0) return false;
    const cx0 = Math.max(0, Math.min(this.cols - 1, Math.floor(x0 / this.cellSize)));
    const cy0 = Math.max(0, Math.min(this.rows - 1, Math.floor(y0 / this.cellSize)));
    const cx1 = Math.max(0, Math.min(this.cols - 1, Math.floor(x1 / this.cellSize)));
    const cy1 = Math.max(0, Math.min(this.rows - 1, Math.floor(y1 / this.cellSize)));
    for (let cy = cy0; cy <= cy1; cy++) {
      const rowOff = cy * this.cols;
      for (let cx = cx0; cx <= cx1; cx++) {
        const bucket = this.buckets[rowOff + cx];
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const r = bucket[i];
          if (x1 > r.x0 && x0 < r.x1 && y1 > r.y0 && y0 < r.y1) {
            return true;
          }
        }
      }
    }
    return false;
  }

  /** Kiểm tra 1 điểm pixel đơn có nằm trong hộp vật cản nào không */
  containsPoint(px: number, py: number): boolean {
    return this.intersects(px - 0.1, py - 0.1, px + 0.1, py + 0.1);
  }

  /** Kiểm tra đoạn thẳng liên tục (ax, ay) -> (bx, by) có chạm bất kỳ hộp vật cản nở đệm [±padX, ±padY] nào không */
  intersectsSegment(ax: number, ay: number, bx: number, by: number, padX: number, padY: number): boolean {
    if (this.rects.length === 0) return false;
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 16));
    const marginX = padX + 8;
    const marginY = padY + 8;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = ax + dx * t;
      const sy = ay + dy * t;
      const cx0 = Math.max(0, Math.min(this.cols - 1, Math.floor((sx - marginX) / this.cellSize)));
      const cy0 = Math.max(0, Math.min(this.rows - 1, Math.floor((sy - marginY) / this.cellSize)));
      const cx1 = Math.max(0, Math.min(this.cols - 1, Math.floor((sx + marginX) / this.cellSize)));
      const cy1 = Math.max(0, Math.min(this.rows - 1, Math.floor((sy + marginY) / this.cellSize)));
      for (let cy = cy0; cy <= cy1; cy++) {
        const rowOff = cy * this.cols;
        for (let cx = cx0; cx <= cx1; cx++) {
          const bucket = this.buckets[rowOff + cx];
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const r = bucket[i];
            if (segmentIntersectsOpenBox(ax, ay, dx, dy, r.x0 - padX, r.y0 - padY, r.x1 + padX, r.y1 + padY)) {
              return true;
            }
          }
        }
      }
    }
    return false;
  }
}

/** Giao cắt hình học chính xác giữa đoạn thẳng (ax, ay) + t*(dx, dy) (t ∈ [0,1]) với hình hộp mở (x0, y0, x1, y1) */
export function segmentIntersectsOpenBox(
  ax: number,
  ay: number,
  dx: number,
  dy: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): boolean {
  let tMin = 0;
  let tMax = 1;
  if (Math.abs(dx) < 1e-9) {
    if (ax <= x0 || ax >= x1) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (x0 - ax) * inv;
    let t2 = (x1 - ax) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return false;
  }
  if (Math.abs(dy) < 1e-9) {
    if (ay <= y0 || ay >= y1) return false;
  } else {
    const inv = 1 / dy;
    let t1 = (y0 - ay) * inv;
    let t2 = (y1 - ay) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin >= tMax) return false;
  }
  return tMin < tMax;
}

export function rectsOverlap(a: ObstacleRect, b: ObstacleRect): boolean {
  return a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;
}

export function makeFootprintRect(x: number, y: number, def: PropFootprintDef, tag?: string): ObstacleRect {
  const y1 = y + (def.bottomOffsetY ?? -1);
  const y0 = y1 - def.h;
  const hw = def.w * 0.5;
  return { x0: x - hw, y0, x1: x + hw, y1, tag };
}

/**
 * Thu thập toàn bộ hình hộp vật cản mặt đất chính xác theo pixel từ dữ liệu bản đồ + lửa trại động.
 * Đảm bảo KHÔNG che cửa tiệm (`structures.door`), điểm spawn, waypoint, bến phà hay ô thoại NPC cố định.
 */
export function collectMapLandObstacles(
  map: MapData,
  dynamicCampfires?: readonly DynamicCampfireObstacle[],
  skipDynamicOverlap?: ObstacleRect | null,
): ObstacleRect[] {
  const rects: ObstacleRect[] = [];

  // Danh sách các điểm bắt buộc thông thoáng (cửa tiệm, spawn, bến phà, điểm dịch chuyển) để không bao giờ bị hộp đạo cụ rộng lấn trúng
  const protectedPts: Point2D[] = [
    { x: map.info.spawn[0] * T, y: map.info.spawn[1] * T },
  ];
  for (const s of map.structures) {
    protectedPts.push({ x: s.door[0] * T, y: s.door[1] * T });
  }
  if (map.ferry) {
    protectedPts.push({ x: map.ferry.x * T, y: map.ferry.y * T });
  }
  for (const wp of map.waypoints) {
    protectedPts.push({ x: wp.x * T, y: wp.y * T });
  }
  for (const n of map.npcs) {
    if (n.talk) {
      protectedPts.push({ x: n.talk[0] * T, y: n.talk[1] * T });
    }
  }

  const hitsProtectedPad = (r: ObstacleRect): boolean => {
    for (let i = 0; i < protectedPts.length; i++) {
      const pt = protectedPts[i];
      if (pt.x + 5.2 > r.x0 && pt.x - 5.2 < r.x1 && pt.y + 4.0 > r.y0 && pt.y - 4.0 < r.y1) {
        return true;
      }
    }
    return false;
  };

  // 1. Đạo cụ mặt đất (ghế băng, bàn picnic, giàn hoa, luống hoa, cột đèn, lửa trại cố định, hải đăng, chòi nghỉ...)
  for (const p of map.props) {
    const def = PROP_FOOTPRINTS[p.tex];
    if (!def) continue;
    const rect = makeFootprintRect(p.x, p.y, def, p.tex);
    // Nếu đạo cụ trang trí lớn vô tình chồng sát điểm dịch chuyển/cửa tiệm, co nhẹ hộp về lõi 12×8 an toàn thay vì chắn cửa
    if (hitsProtectedPad(rect)) {
      const shrunk = makeFootprintRect(p.x, p.y, { w: Math.min(def.w, 12), h: Math.min(def.h, 8), bottomOffsetY: -1 }, p.tex);
      if (!hitsProtectedPad(shrunk)) {
        rects.push(shrunk);
      }
      continue;
    }
    rects.push(rect);
  }

  // 2. Biển chỉ dẫn từng vùng (`signpost`, 10×8px tại chân cột biển)
  const signDef = PROP_FOOTPRINTS.signpost;
  for (const sg of map.signs) {
    const rect = makeFootprintRect(sg.x * T, sg.y * T, signDef, 'signpost');
    if (!hitsProtectedPad(rect)) {
      rects.push(rect);
    }
  }

  // 3. NPC cố định có `talk` riêng (không tạo tường ảo ở vị trí cũ của NPC tản bộ!)
  for (const n of map.npcs) {
    if (!n.talk) continue;
    const rect = makeFootprintRect(n.x * T, n.y * T, { w: 10, h: 8, bottomOffsetY: -1 }, `npc_${n.id}`);
    if (!hitsProtectedPad(rect)) {
      rects.push(rect);
    }
  }

  // 4. Lửa trại do người chơi / bạn bè nhóm trực tiếp trên bản đồ (`14×10px`, bỏ qua nếu đang đè đúng chân người chơi)
  if (dynamicCampfires) {
    const cfDef = PROP_FOOTPRINTS.campfire_spot;
    for (const cf of dynamicCampfires) {
      const rect = makeFootprintRect(cf.x, cf.y + 6, cfDef, 'player_campfire');
      if (skipDynamicOverlap && rectsOverlap(rect, skipDynamicOverlap)) continue;
      rects.push(rect);
    }
  }

  return rects;
}

/**
 * Thu thập vật cản mặt nước dạng hình hộp (thuyền neo `36×14px` quanh mép bến),
 * bỏ qua chiếc thuyền neo mà người chơi vừa leo lên (`excludeMooredIndex`) để không tự nhốt mình.
 */
export function collectMapBoatObstacles(map: MapData, excludeMooredIndex = -1): ObstacleRect[] {
  const rects: ObstacleRect[] = [];
  const moored = map.lakeLife.moored;
  for (let i = 0; i < moored.length; i++) {
    if (i === excludeMooredIndex) continue;
    const b = moored[i];
    const bx = b.x * T;
    const by = b.y * T;
    rects.push({
      x0: bx - 18,
      y0: by - 9,
      x1: bx + 18,
      y1: by + 5,
      tag: `moored_boat_${i}`,
    });
  }
  return rects;
}

/** Tạo hàm kiểm tra nhanh pixel-exact cho hộp va chạm đi bộ [px ± padX, py ± padY] với cả `solid[][]` và `SpatialObstacleIndex` */
export function createLandClearChecker(
  map: MapData,
  obstacleIndex: SpatialObstacleIndex,
  padX = LAND_NAV_PAD_X,
  padY = LAND_NAV_PAD_Y,
): (px: number, py: number) => boolean {
  const W = map.info.w;
  const H = map.info.h;
  const solid = map.solid;
  const minX = T + padX;
  const maxX = (W - 1) * T - padX;
  const minY = T + padY;
  const maxY = (H - 1) * T - padY;

  return (px: number, py: number): boolean => {
    if (px < minX || px > maxX || py < minY || py > maxY) return false;
    const x0 = px - padX;
    const x1 = px + padX;
    const y0 = py - padY;
    const y1 = py + padY;

    const tx0 = Math.floor(x0 / T);
    const tx1 = Math.floor((x1 - 0.001) / T);
    const ty0 = Math.floor(y0 / T);
    const ty1 = Math.floor((y1 - 0.001) / T);
    if (tx0 < 1 || ty0 < 1 || tx1 >= W - 1 || ty1 >= H - 1) return false;

    for (let ty = ty0; ty <= ty1; ty++) {
      const row = solid[ty];
      if (!row) return false;
      for (let tx = tx0; tx <= tx1; tx++) {
        if (row[tx]) return false;
      }
    }

    return !obstacleIndex.intersects(x0, y0, x1, y1);
  };
}

/** Tạo hàm kiểm tra đoạn thẳng liên tục chính xác trên địa hình bộ (`solid[][]` + `SpatialObstacleIndex`) */
export function createLandSegmentChecker(
  map: MapData,
  obstacleIndex: SpatialObstacleIndex,
  padX = LAND_NAV_PAD_X,
  padY = LAND_NAV_PAD_Y,
): (ax: number, ay: number, bx: number, by: number) => boolean {
  const W = map.info.w;
  const H = map.info.h;
  const solid = map.solid;
  const minX = T + padX;
  const maxX = (W - 1) * T - padX;
  const minY = T + padY;
  const maxY = (H - 1) * T - padY;

  return (ax: number, ay: number, bx: number, by: number): boolean => {
    if (
      ax < minX || ax > maxX || ay < minY || ay > maxY ||
      bx < minX || bx > maxX || by < minY || by > maxY
    ) {
      return false;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 8));
    const spanX = padX + 4;
    const spanY = padY + 4;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = ax + dx * t;
      const sy = ay + dy * t;
      const tx0 = Math.max(0, Math.floor((sx - spanX) / T));
      const tx1 = Math.min(W - 1, Math.floor((sx + spanX) / T));
      const ty0 = Math.max(0, Math.floor((sy - spanY) / T));
      const ty1 = Math.min(H - 1, Math.floor((sy + spanY) / T));
      for (let ty = ty0; ty <= ty1; ty++) {
        const row = solid[ty];
        for (let tx = tx0; tx <= tx1; tx++) {
          if (!row || row[tx]) {
            if (segmentIntersectsOpenBox(ax, ay, dx, dy, tx * T - padX, ty * T - padY, (tx + 1) * T + padX, (ty + 1) * T + padY)) {
              return false;
            }
          }
        }
      }
    }

    return !obstacleIndex.intersectsSegment(ax, ay, bx, by, padX, padY);
  };
}

/** Tạo hàm kiểm tra nhanh pixel-exact cho hộp thân thuyền [px ± padX, py ± padY] với nước mở `boatSolid` và thuyền neo */
export function createBoatClearChecker(
  map: MapData,
  waterSet: ReadonlySet<number> | null,
  obstacleIndex: SpatialObstacleIndex,
  padX = BOAT_NAV_PAD_X,
  padY = BOAT_NAV_PAD_Y,
): (px: number, py: number) => boolean {
  const W = map.info.w;
  const H = map.info.h;
  const ground = map.ground;
  const boatSolid = map.boatSolid;
  const minX = T + padX;
  const maxX = (W - 1) * T - padX;
  const minY = T + padY;
  const maxY = (H - 1) * T - padY;

  const isOpen = waterSet
    ? (tx: number, ty: number) => waterSet.has(ty * W + tx) && !boatSolid[ty]?.[tx]
    : (tx: number, ty: number) => isWaterTile(ground[ty]?.[tx]) && !boatSolid[ty]?.[tx];

  return (px: number, py: number): boolean => {
    if (px < minX || px > maxX || py < minY || py > maxY) return false;
    const x0 = px - padX;
    const x1 = px + padX;
    const y0 = py - padY;
    const y1 = py + padY;

    const tx0 = Math.floor(x0 / T);
    const tx1 = Math.floor((x1 - 0.001) / T);
    const ty0 = Math.floor(y0 / T);
    const ty1 = Math.floor((y1 - 0.001) / T);
    if (tx0 < 1 || ty0 < 1 || tx1 >= W - 1 || ty1 >= H - 1) return false;

    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (!isOpen(tx, ty)) return false;
      }
    }

    return !obstacleIndex.intersects(x0, y0, x1, y1);
  };
}

/** Tạo hàm kiểm tra đoạn thẳng liên tục chính xác trên mặt nước (`isOpenBoatWater` + thuyền neo) */
export function createBoatSegmentChecker(
  map: MapData,
  waterSet: ReadonlySet<number> | null,
  obstacleIndex: SpatialObstacleIndex,
  padX = BOAT_NAV_PAD_X,
  padY = BOAT_NAV_PAD_Y,
): (ax: number, ay: number, bx: number, by: number) => boolean {
  const W = map.info.w;
  const H = map.info.h;
  const ground = map.ground;
  const boatSolid = map.boatSolid;
  const minX = T + padX;
  const maxX = (W - 1) * T - padX;
  const minY = T + padY;
  const maxY = (H - 1) * T - padY;

  const isOpen = waterSet
    ? (tx: number, ty: number) => waterSet.has(ty * W + tx) && !boatSolid[ty]?.[tx]
    : (tx: number, ty: number) => isWaterTile(ground[ty]?.[tx]) && !boatSolid[ty]?.[tx];

  return (ax: number, ay: number, bx: number, by: number): boolean => {
    if (
      ax < minX || ax > maxX || ay < minY || ay > maxY ||
      bx < minX || bx > maxX || by < minY || by > maxY
    ) {
      return false;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 8));
    const spanX = padX + 4;
    const spanY = padY + 4;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = ax + dx * t;
      const sy = ay + dy * t;
      const tx0 = Math.max(0, Math.floor((sx - spanX) / T));
      const tx1 = Math.min(W - 1, Math.floor((sx + spanX) / T));
      const ty0 = Math.max(0, Math.floor((sy - spanY) / T));
      const ty1 = Math.min(H - 1, Math.floor((sy + spanY) / T));
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          if (!isOpen(tx, ty)) {
            if (segmentIntersectsOpenBox(ax, ay, dx, dy, tx * T - padX, ty * T - padY, (tx + 1) * T + padX, (ty + 1) * T + padY)) {
              return false;
            }
          }
        }
      }
    }

    return !obstacleIndex.intersectsSegment(ax, ay, bx, by, padX, padY);
  };
}

/**
 * Dựng lưới điều hướng mịn `8px` căn đỉnh (`nodeOffset = 0`, kích thước `(W*2+1) × (H*2+1) = 145 × 105`)
 * đã nở sẵn đệm hitbox & gán phụ phí nhẹ cạnh tường giúp nhân vật/thuyền lượn êm giữa lối đi!
 */
export function buildFineNavGrid(
  mapW: number,
  mapH: number,
  isPointClear: (px: number, py: number) => boolean,
  wallHugPenalty: number,
  isSegmentClear?: (ax: number, ay: number, bx: number, by: number) => boolean,
): PathfindGrid {
  const subStep = NAV_SUB_CELL;
  const gw = Math.round((mapW * T) / subStep) + 1;
  const gh = Math.round((mapH * T) / subStep) + 1;
  const total = gw * gh;

  const walkable = new Uint8Array(total);
  for (let gy = 2; gy < gh - 2; gy++) {
    const py = gy * subStep;
    const rowOff = gy * gw;
    for (let gx = 2; gx < gw - 2; gx++) {
      if (isPointClear(gx * subStep, py)) {
        walkable[rowOff + gx] = 1;
      }
    }
  }

  const extra = new Float32Array(total);
  if (wallHugPenalty > 0) {
    for (let gy = 2; gy < gh - 2; gy++) {
      const rowOff = gy * gw;
      for (let gx = 2; gx < gw - 2; gx++) {
        const idx = rowOff + gx;
        if (!walkable[idx]) continue;
        if (
          !walkable[idx - 1] ||
          !walkable[idx + 1] ||
          !walkable[idx - gw] ||
          !walkable[idx + gw]
        ) {
          extra[idx] = wallHugPenalty;
        }
      }
    }
  }

  return {
    width: gw,
    height: gh,
    tileSize: subStep,
    nodeOffset: 0,
    isWalkable: (tx, ty) => tx >= 2 && ty >= 2 && tx < gw - 2 && ty < gh - 2 && walkable[ty * gw + tx] === 1,
    extraCost: (tx, ty) => extra[ty * gw + tx] ?? 0,
    isPointClear,
    isSegmentClear,
  };
}

const SQRT2 = Math.SQRT2;
const OCTILE_D2_MINUS_2 = SQRT2 - 2;
/** 8 hướng lân cận: 4 hướng chính trước, 4 hướng chéo sau */
const DIRS: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQRT2],
  [1, -1, SQRT2],
  [-1, 1, SQRT2],
  [-1, -1, SQRT2],
];

/** Bộ đệm tái sử dụng không cấp phát lại bộ nhớ trên mỗi cú click (chỉ reset theo visitStamp) */
class AStarScratch {
  capacity = 0;
  stamp = 0;
  seen = new Uint32Array(0);
  closed = new Uint32Array(0);
  gScore = new Float32Array(0);
  cameFrom = new Int32Array(0);
  heapNode = new Int32Array(0);
  heapF = new Float32Array(0);

  ensure(size: number) {
    if (size > this.capacity) {
      this.capacity = size;
      this.seen = new Uint32Array(size);
      this.closed = new Uint32Array(size);
      this.gScore = new Float32Array(size);
      this.cameFrom = new Int32Array(size);
      // Heap có thể nhận nhiều push của cùng 1 nút khi giảm gScore (lazy deletion)
      const heapCap = Math.max(512, size * 4);
      this.heapNode = new Int32Array(heapCap);
      this.heapF = new Float32Array(heapCap);
      this.stamp = 0;
    }
    this.stamp += 1;
    if (this.stamp >= 0xfffffff0) {
      this.seen.fill(0);
      this.closed.fill(0);
      this.stamp = 1;
    }
  }
}

const sharedScratch = new AStarScratch();

function gridOffset(grid: PathfindGrid): number {
  return grid.nodeOffset ?? grid.tileSize * 0.5;
}

function nodeToWorld(grid: PathfindGrid, coord: number): number {
  return coord * grid.tileSize + gridOffset(grid);
}

function worldToNode(grid: PathfindGrid, px: number, maxDim: number): number {
  const off = gridOffset(grid);
  const raw =
    off === 0
      ? Math.round(px / grid.tileSize)
      : Math.floor((px - off + grid.tileSize * 0.5) / grid.tileSize);
  return Math.max(0, Math.min(maxDim - 1, raw));
}

function isTileInBounds(grid: PathfindGrid, tx: number, ty: number): boolean {
  return tx >= 0 && ty >= 0 && tx < grid.width && ty < grid.height;
}

function isPixelWalkable(grid: PathfindGrid, px: number, py: number): boolean {
  if (grid.isPointClear) return grid.isPointClear(px, py);
  const tx = Math.floor(px / grid.tileSize);
  const ty = Math.floor(py / grid.tileSize);
  return isTileInBounds(grid, tx, ty) && grid.isWalkable(tx, ty);
}

/**
 * Ép tọa độ (px, py) nằm gọn trong vùng an toàn của nút đi được (tx, ty)
 * sao cho hộp va chạm [x ± padX, y ± padY] không cạ vào vật cản/bờ nước.
 */
export function clampPointInWalkableTile(
  px: number,
  py: number,
  tx: number,
  ty: number,
  grid: PathfindGrid,
  padX: number,
  padY: number,
): Point2D {
  if (grid.isPointClear) {
    const nx = nodeToWorld(grid, tx);
    const ny = nodeToWorld(grid, ty);
    if (
      grid.isPointClear(px, py) &&
      Math.hypot(px - nx, py - ny) <= grid.tileSize * 1.4 &&
      hasThickLineOfSight(grid, nx, ny, px, py, padX, padY)
    ) {
      return { x: px, y: py };
    }
    return { x: nx, y: ny };
  }

  const Tsz = grid.tileSize;
  const x0 = tx * Tsz;
  const y0 = ty * Tsz;
  const x1 = x0 + Tsz;
  const y1 = y0 + Tsz;

  let minX = x0 + 0.5;
  let maxX = x1 - 0.5;
  let minY = y0 + 0.5;
  let maxY = y1 - 0.5;

  if (!grid.isWalkable(tx - 1, ty)) minX = Math.max(minX, x0 + padX);
  if (!grid.isWalkable(tx + 1, ty)) maxX = Math.min(maxX, x1 - padX);
  if (!grid.isWalkable(tx, ty - 1)) minY = Math.max(minY, y0 + padY);
  if (!grid.isWalkable(tx, ty + 1)) maxY = Math.min(maxY, y1 - padY);

  let cx = minX <= maxX ? Math.max(minX, Math.min(maxX, px)) : x0 + Tsz * 0.5;
  let cy = minY <= maxY ? Math.max(minY, Math.min(maxY, py)) : y0 + Tsz * 0.5;

  // Chống cạ 4 góc chéo nếu ô chéo là vật cản còn 2 cạnh mở
  const safePadX = Math.min(padX, Tsz * 0.48);
  const safePadY = Math.min(padY, Tsz * 0.48);
  const corners: readonly [number, number, number, number][] = [
    [-1, -1, x0 + safePadX, y0 + safePadY],
    [1, -1, x1 - safePadX, y0 + safePadY],
    [-1, 1, x0 + safePadX, y1 - safePadY],
    [1, 1, x1 - safePadX, y1 - safePadY],
  ];
  for (const [dx, dy, limX, limY] of corners) {
    if (grid.isWalkable(tx + dx, ty + dy)) continue;
    const hitX = dx < 0 ? cx < limX : cx > limX;
    const hitY = dy < 0 ? cy < limY : cy > limY;
    if (hitX && hitY) {
      if (Math.abs(cx - limX) <= Math.abs(cy - limY)) cx = limX;
      else cy = limY;
    }
  }

  return { x: cx, y: cy };
}

/**
 * Tìm nút đi được gần vị trí (refX, refY) nhất trong bán kính `maxRadius`.
 * Nếu truyền `biasFrom`, ưu tiên nhẹ phía gần vị trí xuất phát khi khoảng cách tới điểm click gần bằng nhau.
 */
export function findNearestWalkableTile(
  grid: PathfindGrid,
  centerTx: number,
  centerTy: number,
  refX: number,
  refY: number,
  maxRadius: number,
  biasFrom?: Point2D,
): TileCoord | null {
  const Tsz = grid.tileSize;
  const off = gridOffset(grid);
  if (isTileInBounds(grid, centerTx, centerTy) && grid.isWalkable(centerTx, centerTy)) {
    return { tx: centerTx, ty: centerTy };
  }

  let best: TileCoord | null = null;
  let bestScore = Infinity;

  for (let r = 1; r <= maxRadius; r++) {
    let foundAtR = false;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = centerTx + dx;
        const ny = centerTy + dy;
        if (!isTileInBounds(grid, nx, ny) || !grid.isWalkable(nx, ny)) continue;
        const cx = nx * Tsz + off;
        const cy = ny * Tsz + off;
        let score = Math.hypot(cx - refX, cy - refY);
        if (biasFrom) {
          score += Math.hypot(cx - biasFrom.x, cy - biasFrom.y) * 0.06;
        }
        if (score < bestScore) {
          bestScore = score;
          best = { tx: nx, ty: ny };
          foundAtR = true;
        }
      }
    }
    // Khi đã tìm thấy ứng viên ở vòng r, chỉ kiểm tra thêm tối đa 1 vòng để không bỏ sót góc tròn gần hơn theo Euclid
    if (foundAtR && bestScore <= (r + 0.65) * Tsz) {
      break;
    }
  }

  return best;
}

/**
 * Kiểm tra đoạn thẳng (ax, ay) -> (bx, by) có hoàn toàn thông thoáng cho hộp va chạm [±padX, ±padY] hay không.
 * - Khi `grid.isPointClear` tồn tại: lấy mẫu từng `2.5px` kiểm tra trực tiếp hình hộp vật cản thật (0 sai số góc/lưới).
 * - Khi không có `grid.isPointClear`: dùng lưới 9 điểm (-pad, 0, +pad) trên ô lưới chuẩn.
 */
export function hasThickLineOfSight(
  grid: PathfindGrid,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  padX: number,
  padY: number,
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.5) return true;

  if (grid.isSegmentClear) {
    return grid.isSegmentClear(ax, ay, bx, by);
  }

  if (grid.isPointClear) {
    const check = grid.isPointClear;
    const stepPx = 1.5;
    const steps = Math.max(1, Math.ceil(dist / stepPx));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!check(ax + dx * t, ay + dy * t)) return false;
    }
    return true;
  }

  const stepPx = Math.max(2, Math.min(3, grid.tileSize * 0.2));
  const steps = Math.max(1, Math.ceil(dist / stepPx));

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = ax + dx * t;
    const y = ay + dy * t;
    if (
      !isPixelWalkable(grid, x, y) ||
      !isPixelWalkable(grid, x - padX, y - padY) ||
      !isPixelWalkable(grid, x + padX, y - padY) ||
      !isPixelWalkable(grid, x - padX, y + padY) ||
      !isPixelWalkable(grid, x + padX, y + padY) ||
      !isPixelWalkable(grid, x - padX, y) ||
      !isPixelWalkable(grid, x + padX, y) ||
      !isPixelWalkable(grid, x, y - padY) ||
      !isPixelWalkable(grid, x, y + padY)
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Rút gọn đường đi bằng thuật toán String-Pulling (Theta*-style LOS smoothing):
 * nối thẳng tới điểm xa nhất nhìn thông suốt theo hộp va chạm, loại bỏ đường zíc-zắc 45°/90°.
 */
function smoothWorldPath(
  grid: PathfindGrid,
  rawPoints: Point2D[],
  padX: number,
  padY: number,
  startUnstuckRequired: boolean,
): Point2D[] {
  if (rawPoints.length <= 2) return rawPoints.slice(1);

  const out: Point2D[] = [];
  let anchor = 0;
  const last = rawPoints.length - 1;

  while (anchor < last) {
    let next = anchor + 1;
    const a = rawPoints[anchor];
    // Nếu điểm xuất phát đang kẹt sát mép vật cản, luôn bước ra nút an toàn đầu tiên trước khi kéo thẳng LOS
    if (!(anchor === 0 && startUnstuckRequired)) {
      for (let j = last; j > anchor + 1; j--) {
        const b = rawPoints[j];
        if (hasThickLineOfSight(grid, a.x, a.y, b.x, b.y, padX, padY)) {
          next = j;
          break;
        }
      }
    }
    const chosen = rawPoints[next];
    const prev = out.length > 0 ? out[out.length - 1] : rawPoints[0];
    if (Math.hypot(chosen.x - prev.x, chosen.y - prev.y) > 1.5 || next === last) {
      out.push(chosen);
    }
    anchor = next;
  }

  return out;
}

/**
 * Tìm đường đi ngắn nhất bằng A* 8 hướng (Octile heuristic + Binary Min-Heap + không cắt góc vật cản)
 * kết hợp làm mượt đường thẳng LOS chính xác theo pixel.
 *
 * - Nếu điểm đích bị chặn (ghế, bàn, đèn, sông, nóc nhà) hoặc ở đảo tách biệt:
 *   tự động tìm đường ngắn nhất tới nút khả dụng gần điểm click nhất trên cùng vùng liên thông (`reachedExact: false`).
 * - Nếu điểm xuất phát lỡ cạ sát mép vật cản: tự thoát ra nút thoáng gần nhất trong 2–5 bước lưới trước khi chạy A*.
 */
export function findShortestPath(
  grid: PathfindGrid,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  options: PathfindOptions = {},
): PathfindResult {
  const Tsz = grid.tileSize;
  const W = grid.width;
  const H = grid.height;
  const totalCells = W * H;
  const isFine = Tsz <= 8;

  const padX = options.padX ?? LAND_NAV_PAD_X;
  const padY = options.padY ?? LAND_NAV_PAD_Y;
  const snapRadius = options.snapRadius ?? (isFine ? 15 : 6);
  const startSearchRadius = isFine ? 5 : 3;
  const doSmooth = options.smooth !== false;
  const maxExpansions = options.maxExpansions ?? totalCells;

  const rawStartTx = worldToNode(grid, startX, W);
  const rawStartTy = worldToNode(grid, startY, H);
  const startTile = findNearestWalkableTile(grid, rawStartTx, rawStartTy, startX, startY, startSearchRadius);
  if (!startTile) {
    return {
      points: [],
      tiles: [],
      reachedExact: false,
      destination: { x: startX, y: startY },
      distancePx: 0,
      expanded: 0,
    };
  }

  const startClear = grid.isPointClear ? grid.isPointClear(startX, startY) : true;

  const rawGoalTx = worldToNode(grid, goalX, W);
  const rawGoalTy = worldToNode(grid, goalY, H);
  const exactGoalClear = grid.isPointClear ? grid.isPointClear(goalX, goalY) : true;

  let directGoalTile: TileCoord | null = null;
  if (isTileInBounds(grid, rawGoalTx, rawGoalTy) && grid.isWalkable(rawGoalTx, rawGoalTy)) {
    if (!grid.isPointClear || exactGoalClear) {
      directGoalTile = { tx: rawGoalTx, ty: rawGoalTy };
    }
  } else if (grid.isPointClear && exactGoalClear) {
    const adj = findNearestWalkableTile(grid, rawGoalTx, rawGoalTy, goalX, goalY, 1, { x: startX, y: startY });
    if (
      adj &&
      hasThickLineOfSight(grid, nodeToWorld(grid, adj.tx), nodeToWorld(grid, adj.ty), goalX, goalY, padX, padY)
    ) {
      directGoalTile = adj;
    }
  }

  const clickedDirectlyWalkable = directGoalTile !== null;
  let targetTx = directGoalTile ? directGoalTile.tx : rawGoalTx;
  let targetTy = directGoalTile ? directGoalTile.ty : rawGoalTy;
  let snappedGoal = false;

  if (!clickedDirectlyWalkable) {
    const near = findNearestWalkableTile(grid, rawGoalTx, rawGoalTy, goalX, goalY, snapRadius, {
      x: startX,
      y: startY,
    });
    if (near) {
      targetTx = near.tx;
      targetTy = near.ty;
      snappedGoal = true;
    }
  }

  const startIdx = startTile.ty * W + startTile.tx;
  const targetIdx = targetTy * W + targetTx;

  // Trường hợp nhanh: xuất phát và đích cùng 1 nút (và đích đi được)
  if (startIdx === targetIdx && (clickedDirectlyWalkable || snappedGoal)) {
    const clampedEnd = clampPointInWalkableTile(goalX, goalY, targetTx, targetTy, grid, padX, padY);
    const dist = Math.hypot(clampedEnd.x - startX, clampedEnd.y - startY);
    return {
      points: dist > 1.8 ? [clampedEnd] : [],
      tiles: [startTile],
      reachedExact: clickedDirectlyWalkable,
      destination: clampedEnd,
      distancePx: dist,
      expanded: 1,
    };
  }

  // Trường hợp siêu nhanh: xuất phát thoáng + đích đi được & có tia nhìn dày thông suốt thẳng tới đích → 1 đoạn thẳng Euclid tối ưu tuyệt đối!
  if (startClear && clickedDirectlyWalkable && doSmooth) {
    const clampedEnd = clampPointInWalkableTile(goalX, goalY, targetTx, targetTy, grid, padX, padY);
    if (hasThickLineOfSight(grid, startX, startY, clampedEnd.x, clampedEnd.y, padX, padY)) {
      const dist = Math.hypot(clampedEnd.x - startX, clampedEnd.y - startY);
      return {
        points: dist > 1.8 ? [clampedEnd] : [],
        tiles: [startTile, { tx: targetTx, ty: targetTy }],
        reachedExact: true,
        destination: clampedEnd,
        distancePx: dist,
        expanded: 0,
      };
    }
  }

  // Chuẩn bị bộ đệm A* không cấp phát lại
  const sc = sharedScratch;
  sc.ensure(totalCells);
  const stamp = sc.stamp;
  const seen = sc.seen;
  const closed = sc.closed;
  const gScore = sc.gScore;
  const cameFrom = sc.cameFrom;

  let heapSize = 0;
  const heapPush = (node: number, f: number) => {
    if (heapSize >= sc.heapNode.length) {
      const nextNode = new Int32Array(sc.heapNode.length * 2);
      const nextF = new Float32Array(sc.heapF.length * 2);
      nextNode.set(sc.heapNode);
      nextF.set(sc.heapF);
      sc.heapNode = nextNode;
      sc.heapF = nextF;
    }
    let idx = heapSize++;
    const hN = sc.heapNode;
    const hF = sc.heapF;
    hN[idx] = node;
    hF[idx] = f;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (hF[idx] >= hF[parent]) break;
      const tmpN = hN[parent];
      const tmpF = hF[parent];
      hN[parent] = hN[idx];
      hF[parent] = hF[idx];
      hN[idx] = tmpN;
      hF[idx] = tmpF;
      idx = parent;
    }
  };

  const heapPop = (): number => {
    const hN = sc.heapNode;
    const hF = sc.heapF;
    const top = hN[0];
    heapSize -= 1;
    if (heapSize > 0) {
      hN[0] = hN[heapSize];
      hF[0] = hF[heapSize];
      let idx = 0;
      while (true) {
        const left = (idx << 1) + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < heapSize && hF[left] < hF[smallest]) smallest = left;
        if (right < heapSize && hF[right] < hF[smallest]) smallest = right;
        if (smallest === idx) break;
        const tmpN = hN[idx];
        const tmpF = hF[idx];
        hN[idx] = hN[smallest];
        hF[idx] = hF[smallest];
        hN[smallest] = tmpN;
        hF[smallest] = tmpF;
        idx = smallest;
      }
    }
    return top;
  };

  const heuristic = (x: number, y: number): number => {
    const dx = Math.abs(x - targetTx);
    const dy = Math.abs(y - targetTy);
    // Octile admissible + tie-break cực nhỏ 0.05% giúp mở rộng ít nút trên mặt thoáng nhưng vẫn tối ưu tuyệt đối
    return (dx + dy + OCTILE_D2_MINUS_2 * Math.min(dx, dy)) * 1.0005;
  };

  seen[startIdx] = stamp;
  gScore[startIdx] = 0;
  cameFrom[startIdx] = -1;
  heapPush(startIdx, heuristic(startTile.tx, startTile.ty));

  let foundTarget = false;
  let expanded = 0;

  const off = gridOffset(grid);

  // Luôn lưu nút khả dụng trong CÙNG vùng liên thông gần tọa độ click gốc nhất (tránh trả về bờ bên kia sông không tới được!)
  let bestFallbackIdx = startIdx;
  let bestFallbackDistSq =
    (startTile.tx * Tsz + off - goalX) ** 2 + (startTile.ty * Tsz + off - goalY) ** 2;
  let bestFallbackG = 0;

  const extraCostFn = grid.extraCost;

  while (heapSize > 0 && expanded < maxExpansions) {
    const cur = heapPop();
    if (closed[cur] === stamp) continue;
    closed[cur] = stamp;
    expanded += 1;

    const cx = cur % W;
    const cy = (cur - cx) / W;
    const curG = gScore[cur];

    if (cur === targetIdx && (clickedDirectlyWalkable || snappedGoal)) {
      foundTarget = true;
      break;
    }

    const px = cx * Tsz + off;
    const py = cy * Tsz + off;
    const dSq = (px - goalX) ** 2 + (py - goalY) ** 2;
    if (dSq < bestFallbackDistSq - 0.01 || (Math.abs(dSq - bestFallbackDistSq) <= 0.01 && curG < bestFallbackG)) {
      bestFallbackDistSq = dSq;
      bestFallbackIdx = cur;
      bestFallbackG = curG;
    }

    for (let d = 0; d < 8; d++) {
      const [dx, dy, stepCost] = DIRS[d];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nIdx = ny * W + nx;
      if (closed[nIdx] === stamp) continue;
      if (!grid.isWalkable(nx, ny)) continue;

      // Chống cắt góc tuyệt đối khi đi chéo: cả 2 nút kề trực giao đều phải đi được!
      if (dx !== 0 && dy !== 0) {
        if (!grid.isWalkable(cx + dx, cy) || !grid.isWalkable(cx, cy + dy)) continue;
      }

      const penalty = extraCostFn ? extraCostFn(nx, ny) : 0;
      const tentativeG = curG + stepCost + penalty;
      if (seen[nIdx] !== stamp || tentativeG < gScore[nIdx]) {
        seen[nIdx] = stamp;
        gScore[nIdx] = tentativeG;
        cameFrom[nIdx] = cur;
        heapPush(nIdx, tentativeG + heuristic(nx, ny));
      }
    }
  }

  const endIdx = foundTarget ? targetIdx : bestFallbackIdx;
  const reachedExact = foundTarget && clickedDirectlyWalkable;

  // Truy ngược chuỗi nút ngắn nhất
  const tilesRev: TileCoord[] = [];
  let trace = endIdx;
  while (trace !== -1) {
    const tx = trace % W;
    const ty = (trace - tx) / W;
    tilesRev.push({ tx, ty });
    if (trace === startIdx) break;
    trace = cameFrom[trace];
  }
  tilesRev.reverse();

  const endTile = tilesRev[tilesRev.length - 1] ?? startTile;
  const endPixel: Point2D = clampPointInWalkableTile(goalX, goalY, endTile.tx, endTile.ty, grid, padX, padY);

  // Xây chuỗi tọa độ pixel thô: [vị trí hiện tại, (nút thoát kẹt nếu có), tâm các nút trung gian..., điểm đích cuối]
  const rawPoints: Point2D[] = [{ x: startX, y: startY }];
  const startNodePt = { x: startTile.tx * Tsz + off, y: startTile.ty * Tsz + off };
  const startUnstuckRequired = !startClear && Math.hypot(startNodePt.x - startX, startNodePt.y - startY) > 1.0;
  if (startUnstuckRequired && tilesRev.length > 1) {
    rawPoints.push(startNodePt);
  }
  for (let i = 1; i < tilesRev.length - 1; i++) {
    rawPoints.push({
      x: tilesRev[i].tx * Tsz + off,
      y: tilesRev[i].ty * Tsz + off,
    });
  }
  if (tilesRev.length > 1 || Math.hypot(endPixel.x - startX, endPixel.y - startY) > 1.8) {
    rawPoints.push(endPixel);
  }

  const points = doSmooth
    ? smoothWorldPath(grid, rawPoints, padX, padY, startUnstuckRequired)
    : rawPoints.slice(1);

  let distancePx = 0;
  let prevX = startX;
  let prevY = startY;
  for (const pt of points) {
    distancePx += Math.hypot(pt.x - prevX, pt.y - prevY);
    prevX = pt.x;
    prevY = pt.y;
  }

  return {
    points,
    tiles: tilesRev,
    reachedExact,
    destination: points.length > 0 ? points[points.length - 1] : { x: startX, y: startY },
    distancePx,
    expanded,
  };
}
