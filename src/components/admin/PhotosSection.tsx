import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  ChipGroup,
  EmptyState,
  FileTrigger,
  Heading,
  Icon,
  IconButton,
  ProgressCircle,
  Skeleton,
  Text,
  VisuallyHidden,
} from '@var-ui/react';
import type { Collection, Image } from '../../context/WebSocketContext';
import { photosGlyph, plusGlyph } from '../../icons';
import {
  emptyTitle,
  fab,
  filterChips,
  filterRow,
  grid,
  newChip,
  page,
  tile,
  upload,
} from './admin.styles';
import { CollectionForm } from './SlideshowCards';
import { failureTitle, groupFailures } from './uploadFailures';
import { pendingUploads, type UploadItem } from './useUploader';

/** Filter value for photos hidden from the slideshow (collection ids are UUIDs, so no clash). */
export const HIDDEN_FILTER = '__hidden';

export const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp';

interface AddPhotosButtonProps {
  onFiles: (files: File[]) => void;
  busy: boolean;
  className?: string;
  size?: 'md' | 'lg' | 'xl';
  pill?: boolean;
}

export function AddPhotosButton({
  onFiles,
  busy,
  className,
  size = 'md',
  pill,
}: AddPhotosButtonProps) {
  return (
    <FileTrigger accept={ACCEPT} multiple onSelect={onFiles}>
      <Button tone="accent" appearance="solid" size={size} pill={pill} className={className}>
        <Icon>{plusGlyph}</Icon>
        {busy ? 'Add more photos' : 'Add photos'}
      </Button>
    </FileTrigger>
  );
}

interface UploadProblemsProps {
  items: UploadItem[];
  busy: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}

/**
 * After a batch: one line per reason anything failed, what to do about it, and the file names
 * folded away. Progress itself shows as placeholder tiles in the grid.
 */
function UploadProblems({ items, busy, onRetry, onDismiss }: UploadProblemsProps) {
  const failed = items.filter((i) => i.status === 'failed');
  if (busy || failed.length === 0) return null;
  const done = items.filter((i) => i.status === 'done').length;
  const groups = groupFailures(failed);
  const retryable = failed.filter((i) => i.retryable).length;
  return (
    <Alert tone="danger" role="alert" title={failureTitle(groups, done)}>
      <div className={upload.body}>
        {groups.map((g) => (
          <Text key={g.summary} as="p" size="sm">
            {groups.length > 1 && <strong>{g.summary}. </strong>}
            {g.advice}
          </Text>
        ))}
        <details className={upload.details}>
          <summary>
            <Icon name="chevronRight" size="sm" />
            {failed.length === 1 ? 'Show the file' : `Show ${failed.length} files`}
          </summary>
          <ul className={upload.list}>
            {failed.map((item) => (
              <li key={item.key} className={upload.itemName}>
                <Text as="span" size="sm">
                  {item.file.name}
                </Text>
              </li>
            ))}
          </ul>
        </details>
        <div className={upload.actions}>
          {retryable > 0 && (
            // Only failures worth retrying go again; the count says how many.
            <Button size="md" appearance="outline" onClick={onRetry}>
              Try again ({retryable})
            </Button>
          )}
          <Button size="md" appearance="ghost" onClick={onDismiss}>
            Dismiss
          </Button>
        </div>
      </div>
    </Alert>
  );
}

/** A local preview of a picked file, released when the tile goes away. */
function useObjectUrl(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => {
      URL.revokeObjectURL(next);
      setUrl(null);
    };
  }, [file]);
  return url;
}

/**
 * One file on its way up, the size of a photo. Sending: the photo itself, dimmed, under a
 * progress ring. Queued: a still clock, so only one tile looks busy.
 */
function UploadTile({ item }: { item: UploadItem }) {
  const sending = item.status === 'uploading';
  const preview = useObjectUrl(sending ? item.file : null);
  const percent = Math.round(item.progress * 100);
  return (
    <li aria-hidden="true">
      <span className={tile.uploading} data-waiting={!sending || undefined}>
        {sending && preview && (
          <img src={preview} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />
        )}
        {sending ? (
          <ProgressCircle size="lg" value={percent} label="" />
        ) : (
          <Icon name="clock" size="lg" />
        )}
        <Text as="span" size="sm" tone="secondary">
          {sending ? `${percent}%` : 'Waiting'}
        </Text>
      </span>
    </li>
  );
}

interface PhotosSectionProps {
  hasData: boolean;
  images: Image[];
  totalCount: number;
  /** Hidden photos in the whole library, whatever the filter. */
  hiddenTotal: number;
  collections: Collection[];
  filter: string;
  onFilterChange: (value: string) => void;
  currentImageId: string | null;
  newIds: ReadonlySet<string>;
  pendingIds: ReadonlySet<string>;
  onOpen: (image: Image) => void;
  /** Phone-only glance at what the frame is showing. */
  nowPlaying?: ReactNode;
  uploads: {
    items: UploadItem[];
    busy: boolean;
    start: (files: File[]) => void;
    retryFailed: () => void;
    clear: () => void;
  };
}

/** Whether a horizontal scroller has more content past its start or end edge (for fade cues). */
function useScrollEdges(el: HTMLElement | null) {
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    if (!el) return;
    const check = () => {
      // Wide screens wrap the row instead of scrolling it: nothing is past an edge to fade.
      const max =
        getComputedStyle(el).overflowX === 'visible' ? 0 : el.scrollWidth - el.clientWidth;
      const next = { start: el.scrollLeft > 1, end: max - el.scrollLeft > 1 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    const observer = new ResizeObserver(check);
    observer.observe(el);
    // Chips come and go as collections change without the row itself resizing.
    const mutations = new MutationObserver(check);
    mutations.observe(el, { childList: true, subtree: true, characterData: true });
    return () => {
      el.removeEventListener('scroll', check);
      observer.disconnect();
      mutations.disconnect();
    };
  }, [el]);
  return edges;
}

/** Whether `el` is on screen; false when there's no element (so the floating button shows). */
function useInView(el: HTMLElement | null) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!el) {
      setInView(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);
  return inView;
}

function tileLabel(image: Image, current: boolean) {
  const parts = [image.originalName];
  if (current) parts.push('on the frame now');
  if (!image.active) parts.push('hidden from the slideshow');
  return parts.join(', ');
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
  const [addTile, setAddTile] = useState<HTMLElement | null>(null);
  const addTileInView = useInView(addTile);
  const filterName = collections.find((c) => c.id === filter)?.name;
  const hiddenCount = images.filter((i) => !i.active).length;
  const showChips = totalCount > 0;
  const [creating, setCreating] = useState(false);
  const pending = pendingUploads(uploads.items);
  const sendingNow = uploads.items.filter((i) => !i.skipped && i.status !== 'failed');
  const sentCount = sendingNow.filter((i) => i.status === 'done').length;
  const [chipRow, setChipRow] = useState<HTMLElement | null>(null);
  const chipOverflow = useScrollEdges(chipRow);

  let body;
  if (!hasData) {
    body = (
      <ul className={grid} aria-busy="true" aria-label="Loading photos">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton shape="rect" className={tile.skeleton} />
          </li>
        ))}
      </ul>
    );
  } else if (totalCount === 0 && pending.length === 0) {
    body = (
      <Card>
        <EmptyState
          icon={<Icon size="lg">{photosGlyph}</Icon>}
          className={emptyTitle}
          title="No photos yet"
          description="Add photos from your phone and they’ll start playing on the frame straight away."
          action={<AddPhotosButton onFiles={uploads.start} busy={uploads.busy} size="lg" />}
        />
      </Card>
    );
  } else if (images.length === 0 && pending.length === 0) {
    body = (
      <Card>
        <EmptyState
          icon={<Icon size="lg">{photosGlyph}</Icon>}
          className={emptyTitle}
          title={
            filter === HIDDEN_FILTER
              ? 'No hidden photos'
              : `No photos in “${filterName ?? 'this collection'}” yet`
          }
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
    );
  } else {
    body = (
      <ul className={grid} aria-label="Photos">
        <li ref={setAddTile}>
          <FileTrigger accept={ACCEPT} multiple onSelect={uploads.start}>
            <Button appearance="ghost" className={tile.add}>
              <Icon size="lg">{plusGlyph}</Icon>
              {uploads.busy ? 'Add more' : 'Add photos'}
            </Button>
          </FileTrigger>
        </li>
        {pending.map((item) => (
          <UploadTile key={item.key} item={item} />
        ))}
        {images.map((image) => {
          const current = image.id === currentImageId;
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
                    const img = e.currentTarget;
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = '1';
                      img.src = image.path;
                    }
                  }}
                />
                <span className={tile.badges}>
                  {current && (
                    <Badge tone="success" appearance="solid">
                      Showing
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
          );
        })}
      </ul>
    );
  }

  const summary = !hasData
    ? 'Loading…'
    : totalCount === 0
      ? '' // the empty state below says it
      : filter
        ? // Filtered: "0 of 12 · Garden", so an empty filter doesn't look like an empty library.
          `${images.length} of ${totalCount} · ${filter === HIDDEN_FILTER ? 'Hidden' : (filterName ?? 'Collection')}`
        : [
            `${images.length} ${images.length === 1 ? 'photo' : 'photos'}`,
            hiddenCount > 0 ? `${hiddenCount} hidden` : null,
          ]
            .filter(Boolean)
            .join(' · ');

  return (
    <>
      <div className={page.sectionHeader}>
        <div>
          <Heading level={2} size="lg" id="photos-heading">
            Photos
          </Heading>
          {summary && (
            <Text size="sm" tone="secondary">
              {summary}
            </Text>
          )}
        </div>
      </div>

      {nowPlaying}

      {showChips && (
        <div
          className={filterRow}
          ref={setChipRow}
          data-more-start={chipOverflow.start || undefined}
          data-more-end={chipOverflow.end || undefined}
        >
          <ChipGroup
            aria-label="Filter photos"
            className={filterChips}
            value={filter}
            onValueChange={(value) => onFilterChange(value ?? '')}
            options={[
              { value: '', label: 'All' },
              ...collections.map((c) => ({ value: c.id, label: c.name })),
              ...(hiddenTotal > 0 || filter === HIDDEN_FILTER
                ? [{ value: HIDDEN_FILTER, label: `Hidden (${hiddenTotal})` }]
                : []),
            ]}
          />
          <Button
            size="sm"
            appearance="ghost"
            className={newChip}
            onClick={() => setCreating(true)}
          >
            <Icon>{plusGlyph}</Icon>
            New collection
          </Button>
        </div>
      )}
      <CollectionForm open={creating} onOpenChange={setCreating} editing={null} />

      {/* Screen readers hear upload progress here; sighted people see it on the placeholder tiles. */}
      <VisuallyHidden role="status">
        {uploads.busy
          ? `Uploading photo ${Math.min(sentCount + 1, sendingNow.length)} of ${sendingNow.length}`
          : ''}
      </VisuallyHidden>
      <UploadProblems
        items={uploads.items}
        busy={uploads.busy}
        onRetry={uploads.retryFailed}
        onDismiss={uploads.clear}
      />

      {body}

      {hasData && (images.length > 0 || pending.length > 0) && !addTileInView && (
        // Phones: once the "Add photos" tile scrolls away, a round "+" keeps adding in thumb reach.
        <FileTrigger accept={ACCEPT} multiple onSelect={uploads.start}>
          <IconButton
            icon={plusGlyph}
            aria-label="Add photos"
            tone="accent"
            appearance="solid"
            size="xl"
            pill
            className={fab}
          />
        </FileTrigger>
      )}
    </>
  );
}
