import { useEffect, useState, type ReactNode } from 'react'
import { Alert, Badge, Button, Card, ChipGroup, EmptyState, FileTrigger, Heading, Icon, IconButton, ProgressBar, Skeleton, Text } from '@var-ui/react'
import type { Collection, Image } from '../../context/WebSocketContext'
import { photosGlyph, plusGlyph } from '../../icons'
import { fab, filterChips, filterRow, grid, newChip, page, tile, upload } from './admin.styles'
import { CollectionForm } from './SlideshowSection'
import type { UploadItem } from './useUploader'

/** Filter value for photos hidden from the slideshow (collection ids are UUIDs, so no clash). */
export const HIDDEN_FILTER = '__hidden'

export const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp'

interface AddPhotosButtonProps {
  onFiles: (files: File[]) => void
  busy: boolean
  className?: string
  size?: 'md' | 'lg' | 'xl'
  pill?: boolean
}

export function AddPhotosButton({ onFiles, busy, className, size = 'md', pill }: AddPhotosButtonProps) {
  return (
    <FileTrigger accept={ACCEPT} multiple onSelect={onFiles} disabled={busy}>
      <Button tone="accent" appearance="solid" size={size} pill={pill} className={className} disabled={busy}>
        <Icon>{plusGlyph}</Icon>
        {busy ? 'Uploading…' : 'Add photos'}
      </Button>
    </FileTrigger>
  )
}

interface UploadPanelProps {
  items: UploadItem[]
  busy: boolean
  onRetry: () => void
  onDismiss: () => void
}

/** Live "2 of 5" progress while uploading, then a per-file summary of anything that failed. */
function UploadPanel({ items, busy, onRetry, onDismiss }: UploadPanelProps) {
  if (items.length === 0) return null
  const done = items.filter((i) => i.status === 'done').length
  const failed = items.filter((i) => i.status === 'failed')
  const current = items.find((i) => i.status === 'uploading')

  if (busy) {
    // Count only files actually being sent; skipped ones are reported in the summary.
    const sending = items.filter((i) => !i.skipped)
    const sent = sending.filter((i) => i.status === 'done' || i.status === 'failed').length
    const position = Math.min(sent + 1, sending.length)
    const value = ((sent + (current?.progress ?? 0)) / Math.max(sending.length, 1)) * 100
    return (
      <Card aria-live="polite">
        <ProgressBar
          label={`Uploading ${position} of ${sending.length}`}
          value={value}
          valueLabel={`${Math.round(value)}%`}
        />
        {current && (
          <Text size="sm" tone="secondary" lineClamp={1}>
            {current.file.name}
          </Text>
        )}
      </Card>
    )
  }

  if (failed.length === 0) return null
  const canRetry = failed.some((i) => i.retryable)
  return (
    <Alert
      tone="danger"
      role="alert"
      title={done > 0 ? `${done} added, ${failed.length} didn’t upload` : `${failed.length === 1 ? 'The photo' : `${failed.length} photos`} didn’t upload`}
    >
      <ul className={upload.list}>
        {failed.map((item) => (
          <li key={item.key} className={upload.item}>
            <Text as="span" size="sm" weight="medium" className={upload.itemName}>
              {item.file.name}
            </Text>
            <Text as="span" size="sm" tone="secondary">
              {item.error}
            </Text>
          </li>
        ))}
      </ul>
      <div className={upload.actions}>
        {canRetry && (
          <Button size="md" tone="danger" appearance="solid" onClick={onRetry}>
            Try again
          </Button>
        )}
        <Button size="md" appearance="outline" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </Alert>
  )
}

interface PhotosSectionProps {
  hasData: boolean
  images: Image[]
  totalCount: number
  /** Hidden photos in the whole library, whatever the filter. */
  hiddenTotal: number
  collections: Collection[]
  filter: string
  onFilterChange: (value: string) => void
  currentImageId: string | null
  newIds: ReadonlySet<string>
  pendingIds: ReadonlySet<string>
  onOpen: (image: Image) => void
  /** Phone-only glance at what the TV is showing. */
  nowPlaying?: ReactNode
  uploads: { items: UploadItem[]; busy: boolean; start: (files: File[]) => void; retryFailed: () => void; clear: () => void }
}

/** Whether `el` is on screen; false when there's no element (so the floating button shows). */
function useInView(el: HTMLElement | null) {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!el) {
      setInView(false)
      return
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [el])
  return inView
}

function tileLabel(image: Image, current: boolean) {
  const parts = [image.originalName]
  if (current) parts.push('on the TV now')
  if (!image.active) parts.push('hidden from the slideshow')
  return parts.join(', ')
}

export function PhotosSection({
  hasData,
  images,
  totalCount,
  hiddenTotal,
  collections,
  filter,
  onFilterChange,
  currentImageId,
  newIds,
  pendingIds,
  onOpen,
  nowPlaying,
  uploads,
}: PhotosSectionProps) {
  const [addTile, setAddTile] = useState<HTMLElement | null>(null)
  const addTileInView = useInView(addTile)
  const filterName = collections.find((c) => c.id === filter)?.name
  const hiddenCount = images.filter((i) => !i.active).length
  const showChips = totalCount > 0
  const [creating, setCreating] = useState(false)

  let body
  if (!hasData) {
    body = (
      <ul className={grid} aria-busy="true" aria-label="Loading photos">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton shape="rect" className={tile.skeleton} />
          </li>
        ))}
      </ul>
    )
  } else if (totalCount === 0) {
    body = (
      <Card>
        <EmptyState
          icon={<Icon size="lg">{photosGlyph}</Icon>}
          title="No photos yet"
          description="Add photos from your phone and they’ll start playing on the TV straight away."
          action={<AddPhotosButton onFiles={uploads.start} busy={uploads.busy} size="lg" />}
        />
      </Card>
    )
  } else if (images.length === 0) {
    body = (
      <Card>
        <EmptyState
          icon={<Icon size="lg">{photosGlyph}</Icon>}
          title={filter === HIDDEN_FILTER ? 'No hidden photos' : `No photos in “${filterName ?? 'this collection'}” yet`}
          description={
            filter === HIDDEN_FILTER
              ? 'Every photo is in the slideshow.'
              : 'Tap a photo, then tick this collection to add it.'
          }
          action={
            <Button size="lg" appearance="outline" onClick={() => onFilterChange('')}>
              Show all photos
            </Button>
          }
        />
      </Card>
    )
  } else {
    body = (
      <ul className={grid} aria-label="Photos">
        <li ref={setAddTile}>
          <FileTrigger accept={ACCEPT} multiple onSelect={uploads.start} disabled={uploads.busy}>
            <Button appearance="ghost" className={tile.add} disabled={uploads.busy} loading={uploads.busy}>
              <Icon size="lg">{plusGlyph}</Icon>
              {uploads.busy ? 'Uploading…' : 'Add photos'}
            </Button>
          </FileTrigger>
        </li>
        {images.map((image) => {
          const current = image.id === currentImageId
          return (
            <li key={image.id}>
              <button
                type="button"
                className={tile.button}
                data-current={current || undefined}
                data-hidden={!image.active || undefined}
                data-new={(!current && newIds.has(image.id)) || undefined}
                data-pending={pendingIds.has(image.id) || undefined}
                aria-label={tileLabel(image, current)}
                aria-haspopup="dialog"
                onClick={() => onOpen(image)}
              >
                <img
                  className={tile.image}
                  // `v` changes with the server's thumbnail recipe (THUMB_URL_VERSION) so cached copies refresh.
                  src={`/api/images/${encodeURIComponent(image.id)}/thumb?v=sq600`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    // Older servers have no thumbnail route: fall back to the full photo once.
                    const img = e.currentTarget
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = '1'
                      img.src = image.path
                    }
                  }}
                />
                <span className={tile.badges}>
                  {current && (
                    <Badge tone="success" appearance="solid">
                      On TV
                    </Badge>
                  )}
                  {!current && newIds.has(image.id) && (
                    <Badge tone="info" appearance="solid">
                      New
                    </Badge>
                  )}
                  {!image.active && (
                    <Badge appearance="solid" className={tile.badgeIcon}>
                      <Icon name="eyeOff" size="sm" />
                      Hidden
                    </Badge>
                  )}
                </span>

              </button>
            </li>
          )
        })}
      </ul>
    )
  }

  const summary = !hasData
    ? 'Loading…'
    : [
        `${images.length} ${images.length === 1 ? 'photo' : 'photos'}`,
        hiddenCount > 0 ? `${hiddenCount} hidden` : null,
      ]
        .filter(Boolean)
        .join(' · ')

  return (
    <>
      <div className={page.sectionHeader}>
        <div>
          <Heading level={2} size="lg" id="photos-heading">
            Photos
          </Heading>
          <Text size="sm" tone="secondary">
            {summary}
          </Text>
        </div>
      </div>

      {nowPlaying}

      {showChips && (
        <div className={filterRow}>
          <ChipGroup
            aria-label="Filter photos"
            className={filterChips}
            value={filter}
            onValueChange={(value) => onFilterChange(value ?? '')}
            options={[
              { value: '', label: 'All' },
              ...collections.map((c) => ({ value: c.id, label: c.name })),
              ...(hiddenTotal > 0 || filter === HIDDEN_FILTER ? [{ value: HIDDEN_FILTER, label: `Hidden (${hiddenTotal})` }] : []),
            ]}
          />
          <Button size="sm" appearance="ghost" className={newChip} onClick={() => setCreating(true)}>
            <Icon>{plusGlyph}</Icon>
            New collection
          </Button>
        </div>
      )}
      <CollectionForm open={creating} onOpenChange={setCreating} editing={null} />

      <UploadPanel items={uploads.items} busy={uploads.busy} onRetry={uploads.retryFailed} onDismiss={uploads.clear} />

      {body}

      {hasData && images.length > 0 && !addTileInView && (
        // Phones: once the "Add photos" tile scrolls away, a round "+" keeps adding in thumb reach.
        <FileTrigger accept={ACCEPT} multiple onSelect={uploads.start} disabled={uploads.busy}>
          <IconButton
            icon={plusGlyph}
            aria-label={uploads.busy ? 'Uploading photos' : 'Add photos'}
            tone="accent"
            appearance="solid"
            size="xl"
            pill
            loading={uploads.busy}
            className={fab}
          />
        </FileTrigger>
      )}
    </>
  )
}
