import { Button, Icon, Text } from '@var-ui/react'
import { useDisplay } from '../../context/DisplayContext'
import { useWebSocket } from '../../context/WebSocketContext'
import { playGlyph, tvGlyph } from '../../icons'
import { nowPlaying } from './admin.styles'
import { shortDuration } from './duration'

/** What the TV shows right now, in words: "Holidays · 2 min each". */
function useNowPlaying() {
  const { images, collections, slideshowState } = useWebSocket()
  const { isOn } = useDisplay()
  const current = images.find((img) => img.id === slideshowState.currentImageId) ?? null
  const collection = collections.find((c) => c.id === slideshowState.activeCollectionId)
  const source = collection?.name ?? 'All photos'
  const detail = `${source} · ${shortDuration(slideshowState.duration)} each`
  const title = isOn === false ? 'TV screen is off' : current ? 'On the TV now' : 'Nothing on the TV yet'
  return { current, title, detail, off: isOn === false }
}

function Thumb({ src, off }: { src: string | null; off: boolean }) {
  return (
    <span className={nowPlaying.thumb} data-off={off || undefined} aria-hidden="true">
      {src ? <img src={src} alt="" /> : <Icon>{tvGlyph}</Icon>}
    </span>
  )
}

const thumbSrc = (id: string) => `/api/images/${encodeURIComponent(id)}/thumb?v=sq600`

/** Phone strip at the top of Photos: a glance at the TV, tapping it opens the Slideshow tab. */
export function NowPlayingStrip({ onOpen }: { onOpen: () => void }) {
  const { current, title, detail, off } = useNowPlaying()
  return (
    <button type="button" className={nowPlaying.strip} onClick={onOpen} aria-label={`${title}: ${detail}. Slideshow settings`}>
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
  )
}

/** Opens the slideshow on this phone or laptop. */
export function WatchHereButton() {
  return (
    <Button href="/slideshow" size="md" appearance="ghost">
      <Icon>{playGlyph}</Icon>
      Watch here
    </Button>
  )
}

/** Head of the "What's playing" card: the photo on the TV right now. */
export function NowPlayingSummary() {
  const { current, title, detail, off } = useNowPlaying()
  return (
    <div className={nowPlaying.summary}>
      <Thumb src={current ? thumbSrc(current.id) : null} off={off} />
      <span className={nowPlaying.text}>
        <Text as="span" weight="medium">
          {title}
        </Text>
        <Text as="span" size="sm" tone="secondary" lineClamp={1}>
          {detail}
        </Text>
      </span>
    </div>
  )
}
