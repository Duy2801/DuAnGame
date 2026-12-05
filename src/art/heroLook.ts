import { fitsGender } from '../game/config/shops';
import { resolveProfileChibiId } from '../game/logic/player';
import type { GameState } from '../game/types';
import { lookOf, type AvatarLook, type HairStyle } from './avatar';

/** Hình nhân vật cần thủ hiện tại: danh tính Chibi cố định + toàn bộ trang phục & phụ kiện đang mặc */
export function heroLook(g: GameState): AvatarLook {
  const p = g.profile;
  const c = g.cosmetics;
  const fit = (id: string | null | undefined) => (fitsGender(id, p.gender) ? (id ?? null) : null);
  const chibiId = resolveProfileChibiId(p);
  return lookOf({
    chibiId,
    gender: p.gender,
    skin: p.skin,
    hair: p.hair,
    hairStyle: (p.hairStyle || 'short') as HairStyle,
    eyes: p.eyes,
    eyeStyle: p.eyeStyle,
    cloth: p.cloth,
    armor: null,
    cosmetics: {
      hat: fit(c.hat),
      top: fit(c.top),
      bottom: fit(c.bottom),
      shoes: fit(c.shoes),
      neck: fit(c.neck),
      ear: fit(c.ear),
      face: fit(c.face),
      back: fit(c.back ?? null),
      wings: fit(c.wings),
      pet: fit(c.pet),
    },
  });
}
