/**
 * How a photo fills the screen.
 *  - 'cover': fill the screen, cropping the edges. Right when the photo and the
 *    screen have about the same shape (a 3:2 photo on a 16:9 screen loses ~16%).
 *  - 'contain': show the whole photo over a blurred copy of itself. Used when
 *    cover would crop too much, e.g. a portrait photo on a landscape screen
 *    (~58% cut off) or a landscape photo on a portrait screen.
 */
export type SlideFit = 'cover' | 'contain';

/** Above this share of the photo cut off by 'cover', use 'contain' instead. */
export const MAX_COVER_CROP = 0.3;

export function slideFit(imageAspect: number, screenAspect: number): SlideFit {
  if (!(imageAspect > 0) || !(screenAspect > 0)) return 'cover';
  const kept = Math.min(imageAspect / screenAspect, screenAspect / imageAspect);
  return 1 - kept > MAX_COVER_CROP ? 'contain' : 'cover';
}
