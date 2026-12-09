/**
 * The screen's four xrandr rotations (server/display/rotation.ts), split into the two things a
 * person decides: the frame's shape on the wall, and whether the picture needs flipping.
 */
export type Rotation = 'normal' | 'left' | 'right' | 'inverted';
export type Shape = 'landscape' | 'portrait';

export function splitRotation(rotation: string): { shape: Shape; flipped: boolean } {
  switch (rotation) {
    case 'left':
      return { shape: 'portrait', flipped: false };
    case 'right':
      return { shape: 'portrait', flipped: true };
    case 'inverted':
      return { shape: 'landscape', flipped: true };
    default:
      return { shape: 'landscape', flipped: false };
  }
}

export function joinRotation(shape: Shape, flipped: boolean): Rotation {
  if (shape === 'portrait') return flipped ? 'right' : 'left';
  return flipped ? 'inverted' : 'normal';
}
