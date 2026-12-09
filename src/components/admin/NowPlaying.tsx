import { Button, Icon, Text } from '@var-ui/react';
import { useDisplay } from '../../context/DisplayContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { playGlyph, screenGlyph } from '../../icons';
import { nowPlaying, textAction } from './admin.styles';
import { shortDuration } from './duration';

/** What the frame shows right now, in words: "Holidays · 2 min each". */
export function useNowPlaying() {
  const { images, collections, slideshowState } = useWebSocket();
  const { isOn } = useDisplay();
  const current = images.find((img) => img.id === slideshowState.currentImageId) ?? null;
  const collection = collections.find((c) => c.id === slideshowState.activeCollectionId);
  const source = collection?.name ?? 'All photos';
  const detail = `${source} · ${shortDuration(slideshowState.duration)} each`;
  const empty = images.length === 0;
  const title =
    isOn === false ? 'Screen is off' : current ? 'On the frame now' : 'Nothing on the frame yet';
  return {
    current,
    title,
    detail: empty ? 'Add photos to start' : detail,
    off: isOn === false,
    empty,
  };
}

function Thumb({ src, off }: { src: string | null; off: boolean }) {
  return (
    <span className={nowPlaying.thumb} data-off={off || undefined} aria-hidden="true">
      {src ? <img src={src} alt="" /> : <Icon>{screenGlyph}</Icon>}
    </span>
  );
}

const thumbSrc = (id: string) => `/api/images/${encodeURIComponent(id)}/thumb?v=sq600`;

/** Phone strip at the top of Photos: a glance at the frame, tapping it opens the Display page. */
export function NowPlayingStrip({ onOpen }: { onOpen: () => void }) {
  const { current, title, detail, off, empty } = useNowPlaying();
  if (empty) {
    // No photos: nothing to manage yet, so a plain status row rather than a link.
    return (
      <div className={nowPlaying.strip} role="status">
        <Thumb src={null} off={off} />
        <span className={nowPlaying.text}>
          <Text as="span" size="sm" tone="secondary">
            {title}
          </Text>
          <Text as="span" weight="medium" lineClamp={1}>
            {detail}
          </Text>
        </span>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={nowPlaying.strip}
      onClick={onOpen}
      aria-label={`${title}: ${detail}. Display settings`}
    >
      <Thumb src={current ? thumbSrc(current.id) : null} off={off} />
      <span className={nowPlaying.text}>
        <Text as="span" size="sm" tone="secondary">
          {title}
        </Text>
        <Text as="span" weight="medium" lineClamp={1}>
          {detail}
        </Text>
      </span>
      <Icon name="chevronRight" />
    </button>
  );
}

/** Opens the slideshow on this phone or laptop. */
export function WatchHereButton() {
  return (
    <Button href="/slideshow" size="md" appearance="ghost" className={textAction} data-start="">
      <Icon>{playGlyph}</Icon>
      Watch on this device
    </Button>
  );
}
