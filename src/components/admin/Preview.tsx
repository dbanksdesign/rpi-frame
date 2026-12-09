import { useEffect, useState } from 'react';
import { Card, Icon, Text } from '@var-ui/react';
import { screenGlyph } from '../../icons';
import { slideFit } from '../slideFit';
import { preview } from './admin.styles';
import { api } from './api';
import { useNowPlaying, WatchHereButton } from './NowPlaying';
import { splitRotation, type Shape } from './rotation';

/** The frame's shape on the wall, so the preview has the same proportions as the screen. */
function useScreenShape(): Shape {
  const [shape, setShape] = useState<Shape>('landscape');
  useEffect(() => {
    let live = true;
    api<{ rotation?: string }>('/api/display/rotation', undefined, '')
      .then((data) => live && setShape(splitRotation(data.rotation ?? 'normal').shape))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return shape;
}

const SCREEN_ASPECT: Record<Shape, number> = { landscape: 16 / 9, portrait: 9 / 16 };

/**
 * A still of what the frame shows right now, cropped (or letterboxed over a blur) by the same
 * rule the slideshow uses. Follows the slideshow live; greys out while the screen is off.
 */
export function PreviewCard() {
  const { current, title, detail, off, empty } = useNowPlaying();
  const shape = useScreenShape();
  // The photo's shape, once loaded; with the screen's shape it decides crop or letterbox.
  const [loaded, setLoaded] = useState<{ id: string; ratio: number } | null>(null);
  const src = current?.path ?? null;
  const fit =
    current && loaded?.id === current.id ? slideFit(loaded.ratio, SCREEN_ASPECT[shape]) : 'cover';

  return (
    <Card title={title} description={detail}>
      <div className={preview.stack}>
        <div className={preview.screen} data-shape={shape} data-off={off || undefined}>
          {src && current ? (
            // One wrapper takes the screen-off filter, so it composes with the backdrop's blur.
            <div className={preview.picture} data-picture="">
              {fit === 'contain' && (
                <img className={preview.backdrop} src={src} alt="" aria-hidden="true" />
              )}
              <img
                key={current.id}
                className={preview.photo}
                src={src}
                alt={current.originalName}
                data-fit={fit}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  setLoaded({ id: current.id, ratio: img.naturalWidth / img.naturalHeight });
                }}
              />
            </div>
          ) : (
            <span className={preview.placeholder}>
              <Icon size="lg">{screenGlyph}</Icon>
              <Text size="sm" tone="secondary">
                {empty ? 'Add photos and they’ll show here.' : 'Waiting for the frame…'}
              </Text>
            </span>
          )}
          {off && (
            <span className={preview.offLabel}>
              <Text size="sm" weight="medium">
                Screen is off
              </Text>
            </span>
          )}
        </div>
        <WatchHereButton />
      </div>
    </Card>
  );
}
