import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Alert,
  AlertDialog,
  Button,
  Card,
  Icon,
  Select,
  Text,
  TextAreaField,
  TextField,
  Skeleton,
  ToggleGroup,
  VisuallyHidden,
} from '@var-ui/react';
import { useWebSocket, type Collection, type Image } from '../../context/WebSocketContext';
import { folderGlyph, plusGlyph, trashGlyph } from '../../icons';
import { fullWidth, optionRow, page, settings, sheet } from './admin.styles';
import { api, errorMessage, jsonInit } from './api';
import {
  DURATION_PRESETS,
  describeDuration,
  fromMs,
  toMs,
  validateDuration,
  type TimeUnit,
} from './duration';
import { Sheet } from './Sheet';
import { dismissTopic, notify, NOT_CONNECTED } from './notify';

function countIn(images: Image[], collectionId: string) {
  return images.filter((img) => img.collectionIds?.includes(collectionId)).length;
}

function plural(n: number, word: string) {
  return `${n} ${n === 1 ? word : `${word}s`}`;
}

// ── What's playing ────────────────────────────────────────────────────────────

export function PlayingCard() {
  const { images, activeImages, collections, slideshowState, setActiveCollection } = useWebSocket();
  const activeId = slideshowState.activeCollectionId ?? '';
  const activeCollection = collections.find((c) => c.id === activeId);

  const choose = (value: string) => {
    if (value === activeId) return;
    if (!setActiveCollection(value || null)) {
      notify('playing', NOT_CONNECTED);
      return;
    }
    const name = collections.find((c) => c.id === value)?.name;
    notify('playing', {
      tone: 'success',
      title: name ? `Now showing “${name}”` : 'Now showing all photos',
    });
  };

  return (
    <Card title="What’s playing">
      <div className={settings.fieldRow}>
        <Select
          renderOption={(option) => <span className={optionRow}>{option.label}</span>}
          size="lg"
          label="Show on the frame"
          value={activeId}
          onValueChange={(value) => choose(typeof value === 'string' ? value : '')}
          options={[
            { value: '', label: `All photos (${images.filter((i) => i.active).length})` },
            ...collections.map((c) => ({
              value: c.id,
              label: `${c.name} (${countIn(images, c.id)})`,
            })),
          ]}
        />
        <Text size="sm" tone="secondary">
          The frame switches straight away.
        </Text>
        {activeCollection && activeImages.length === 0 && (
          <Alert tone="warning" title="Nothing to show">
            “{activeCollection.name}” has no visible photos, so the frame is blank. Add photos to it
            or pick another collection.
          </Alert>
        )}
      </div>
    </Card>
  );
}

// ── Time per photo ────────────────────────────────────────────────────────────

const UNIT_OPTIONS = [
  { value: 'seconds', label: 'seconds' },
  { value: 'minutes', label: 'minutes' },
  { value: 'hours', label: 'hours' },
];

export function DurationCard() {
  const { slideshowState, setDuration } = useWebSocket();
  const current = slideshowState.duration;
  const isPreset = DURATION_PRESETS.some((p) => Number(p.value) === current);
  const [customOpen, setCustomOpen] = useState(!isPreset);
  const [amount, setAmount] = useState(() => String(fromMs(current).value));
  const [unit, setUnit] = useState<TimeUnit>(() => fromMs(current).unit);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // Follow changes made on another phone.
  useEffect(() => {
    const next = fromMs(current);
    setAmount(String(next.value));
    setUnit(next.unit);
    setError(null);
    if (!DURATION_PRESETS.some((p) => Number(p.value) === current)) setCustomOpen(true);
  }, [current]);

  const apply = (ms: number) => {
    if (ms === current) {
      notify('duration', { tone: 'info', title: `Already set to ${describeDuration(ms)}` });
      return true;
    }
    if (!setDuration(ms)) {
      notify('duration', NOT_CONNECTED);
      return false;
    }
    notify('duration', {
      tone: 'success',
      title: `Each photo now shows for ${describeDuration(ms)}`,
    });
    return true;
  };

  const onPreset = (value: string | null) => {
    if (value === 'custom') {
      setCustomOpen(true);
      return;
    }
    if (value) {
      setCustomOpen(false);
      apply(Number(value));
    }
  };

  const saveCustom = (e: FormEvent) => {
    e.preventDefault();
    // Validate exactly what was typed: "0" or "abc" must show an error, never be clamped.
    const value = amount.trim() === '' ? Number.NaN : Number(amount);
    const problem = validateDuration(value, unit);
    setError(problem);
    if (problem) amountRef.current?.focus();
    else apply(toMs(value, unit));
  };

  const selected = customOpen ? 'custom' : String(current);

  return (
    <Card title="Time per photo">
      <div className={settings.fieldRow}>
        <ToggleGroup
          aria-label="Time per photo"
          required
          appearance="outline"
          size="lg"
          value={selected}
          onValueChange={onPreset}
          className={settings.presets}
        >
          {DURATION_PRESETS.map((p) => (
            <ToggleGroup.Item key={p.value} value={p.value} className={settings.preset}>
              {p.label}
            </ToggleGroup.Item>
          ))}
          <ToggleGroup.Item value="custom" className={settings.preset}>
            Custom
          </ToggleGroup.Item>
        </ToggleGroup>

        {customOpen && (
          <form onSubmit={saveCustom} noValidate className={settings.fieldRow}>
            {/* "Show each photo for [ 3 ] [seconds ▾]": number and unit read as one phrase. */}
            <div className={settings.amountRow}>
              <TextField
                ref={amountRef}
                size="lg"
                label="Show each photo for"
                inputMode="numeric"
                enterKeyHint="done"
                autoComplete="off"
                value={amount}
                onValueChange={(v) => {
                  setAmount(v);
                  setError(null);
                }}
                invalid={error !== null}
                aria-describedby={error ? 'custom-time-error' : undefined}
                validationBehavior="aria"
                className={settings.amountField}
              />
              <Select
                renderOption={(option) => <span className={optionRow}>{option.label}</span>}
                size="lg"
                aria-label="Unit"
                value={unit}
                onValueChange={(v) => {
                  if (typeof v === 'string') setUnit(v as TimeUnit);
                  setError(null);
                }}
                options={UNIT_OPTIONS}
              />
            </div>
            {error && (
              <Text id="custom-time-error" size="sm" tone="danger" role="alert">
                {error}
              </Text>
            )}
            <Button type="submit" size="lg" tone="accent" appearance="solid" className={fullWidth}>
              Save time
            </Button>
          </form>
        )}
        <Text size="sm" tone="secondary">
          Changes apply from the next photo.
        </Text>
      </div>
    </Card>
  );
}

// ── Collections ───────────────────────────────────────────────────────────────

interface CollectionFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Collection | null;
}

export function CollectionForm({ open, onOpenChange, editing }: CollectionFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setDescription(editing?.description ?? '');
    setError(null);
    // The drawer focuses its first control (Close) when it opens; move focus to Name after that.
    const timer = setTimeout(() => nameRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [open, editing]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the collection a name');
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api(
          `/api/collections/${editing.id}`,
          jsonInit('PATCH', { name: trimmed, description }),
          "Couldn't rename the collection",
        );
        notify('collection', { tone: 'success', title: `Renamed to “${trimmed}”` });
      } else {
        await api(
          '/api/collections',
          jsonInit('POST', { name: trimmed, description }),
          "Couldn't create the collection",
        );
        notify('collection', {
          tone: 'success',
          title: `Collection “${trimmed}” created`,
          description: 'Tap a photo to add it.',
        });
      }
      onOpenChange(false);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the collection"));
      nameRef.current?.focus();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Rename collection' : 'New collection'}
    >
      <form onSubmit={submit} noValidate className={settings.dialogBody}>
        <TextField
          ref={nameRef}
          size="lg"
          label="Name"
          placeholder="e.g. Summer 2026"
          value={name}
          onValueChange={(v) => {
            setName(v);
            setError(null);
          }}
          errorMessage={error ?? undefined}
          invalid={error !== null}
          validationBehavior="aria"
          required
          autoComplete="off"
          enterKeyHint="done"
        />
        <TextAreaField
          size="lg"
          label="Description (optional)"
          value={description}
          onValueChange={setDescription}
          rows={2}
        />
        <div className={settings.dialogActions}>
          <Button type="button" size="lg" appearance="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="lg" tone="accent" appearance="solid" loading={saving}>
            {editing ? 'Save' : 'Create collection'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function CollectionsCard() {
  const { images, collections, slideshowState, setActiveCollection } = useWebSocket();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState<Collection | null>(null);
  const [acting, setActing] = useState<Collection | null>(null);

  const showOnFrame = (collection: Collection) => {
    if (!setActiveCollection(collection.id)) {
      notify('playing', NOT_CONNECTED);
      return;
    }
    setActing(null);
    notify('playing', { tone: 'success', title: `Now showing “${collection.name}”` });
  };

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const remove = async (collection: Collection) => {
    try {
      await api(
        `/api/collections/${collection.id}`,
        { method: 'DELETE' },
        "Couldn't delete the collection",
      );
      const wasPlaying = slideshowState.activeCollectionId === collection.id;
      if (wasPlaying) {
        setActiveCollection(null);
        // "Now showing <this collection>" is no longer true.
        dismissTopic('playing');
      }
      notify('collection', {
        tone: 'success',
        title: `Deleted “${collection.name}”`,
        description: wasPlaying
          ? 'The frame is showing all photos again. The photos are still in your library.'
          : 'Its photos are still in your library.',
        durationMs: 4000,
      });
    } catch (err) {
      notify('collection', {
        tone: 'danger',
        title: `Couldn't delete “${collection.name}”`,
        description: errorMessage(err, 'Try again.'),
      });
    }
  };

  return (
    <Card
      title="Collections"
      description="Group photos so the frame can show just one set, like “Holidays”."
    >
      {collections.length > 0 && (
        <ul className={settings.collectionList}>
          {collections.map((c) => {
            const count = countIn(images, c.id);
            const playing = slideshowState.activeCollectionId === c.id;
            const cover = images
              .filter((img) => img.collectionIds?.includes(c.id))
              .sort((x, y) => y.uploadedAt.localeCompare(x.uploadedAt))[0];
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className={settings.collectionRow}
                  aria-haspopup="dialog"
                  onClick={() => setActing(c)}
                >
                  <span className={settings.collectionCover} aria-hidden="true">
                    {cover ? (
                      <img
                        src={`/api/images/${encodeURIComponent(cover.id)}/thumb?v=sq600`}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <Icon>{folderGlyph}</Icon>
                    )}
                  </span>
                  <span className={settings.collectionName}>
                    <Text as="span" weight="medium" lineClamp={1}>
                      {c.name}
                    </Text>
                    <Text as="span" size="sm" tone="secondary">
                      {plural(count, 'photo')}
                      {playing ? ' · on the frame' : ''}
                    </Text>
                  </span>
                  <Icon name="chevronRight" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Button size="lg" appearance="outline" className={fullWidth} onClick={openNew}>
        <Icon>{collections.length ? plusGlyph : folderGlyph}</Icon>
        New collection
      </Button>

      <CollectionForm open={formOpen} onOpenChange={setFormOpen} editing={editing} />

      <Sheet
        open={acting !== null}
        onOpenChange={(open) => !open && setActing(null)}
        title={acting?.name ?? 'Collection'}
      >
        {acting && (
          <>
            {acting.description && (
              <Text size="sm" tone="secondary">
                {acting.description}
              </Text>
            )}
            <Button
              size="lg"
              tone="accent"
              appearance="solid"
              className={fullWidth}
              disabled={slideshowState.activeCollectionId === acting.id}
              onClick={() => showOnFrame(acting)}
            >
              {slideshowState.activeCollectionId === acting.id
                ? 'Showing on the frame now'
                : 'Show on the frame'}
            </Button>
            <Button
              size="lg"
              appearance="outline"
              className={fullWidth}
              onClick={() => {
                setEditing(acting);
                setActing(null);
                setFormOpen(true);
              }}
            >
              Rename
            </Button>
            <div className={sheet.footer}>
              <Button
                size="lg"
                tone="danger"
                appearance="ghost"
                className={fullWidth}
                onClick={() => {
                  setDeleting(acting);
                  setActing(null);
                }}
              >
                <Icon>{trashGlyph}</Icon>
                Delete collection
              </Button>
            </div>
          </>
        )}
      </Sheet>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialog.Popup>
          <AlertDialog.Header>
            <AlertDialog.Title>Delete “{deleting?.name}”?</AlertDialog.Title>
          </AlertDialog.Header>
          <AlertDialog.Description>
            The photos in it stay in your library.
            {deleting && slideshowState.activeCollectionId === deleting.id
              ? ' The frame will go back to showing all photos.'
              : ''}
          </AlertDialog.Description>
          <AlertDialog.Actions>
            <AlertDialog.Close>
              <Button size="lg" appearance="outline" autoFocus>
                Cancel
              </Button>
            </AlertDialog.Close>
            <AlertDialog.Close>
              <Button
                size="lg"
                tone="danger"
                appearance="solid"
                onClick={() => deleting && void remove(deleting)}
              >
                Delete collection
              </Button>
            </AlertDialog.Close>
          </AlertDialog.Actions>
        </AlertDialog.Popup>
      </AlertDialog>
    </Card>
  );
}

/** Placeholder cards until the frame sends its settings, so nothing shows made-up values. */
export function LoadingCards({ titles }: { titles: string[] }) {
  return (
    <div className={page.stack} aria-busy="true">
      <VisuallyHidden role="status">Loading…</VisuallyHidden>
      {titles.map((title) => (
        <Card key={title} title={title}>
          <Skeleton shape="rect" className={settings.skeletonField} />
          <Skeleton shape="text" className={settings.skeletonLine} />
        </Card>
      ))}
    </div>
  );
}
