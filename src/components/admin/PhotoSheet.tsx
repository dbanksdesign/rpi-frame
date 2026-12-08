import { useState } from 'react'
import { AlertDialog, Button, Checkbox, Icon, Stack, Text } from '@var-ui/react'
import type { Collection, Image } from '../../context/WebSocketContext'
import { playGlyph, trashGlyph } from '../../icons'
import { cx } from 'typestyles'
import { fullWidth, settings, sheet } from './admin.styles'
import { Sheet } from './Sheet'

interface PhotoSheetProps {
  image: Image | null
  open: boolean
  onOpenChange: (open: boolean) => void
  collections: Collection[]
  isCurrent: boolean
  onShowNow: (image: Image) => void
  onSetActive: (image: Image, active: boolean) => void
  onSetCollections: (image: Image, collectionIds: string[]) => void
  onDelete: (image: Image) => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function addedOn(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : `Added ${dateFormat.format(date)}`
}

function toggle(ids: string[], id: string, on: boolean) {
  return on ? (ids.includes(id) ? ids : [...ids, id]) : ids.filter((x) => x !== id)
}

/** Everything you can do to one photo, in a sheet that opens from its tile. */
export function PhotoSheet({
  image,
  open,
  onOpenChange,
  collections,
  isCurrent,
  onShowNow,
  onSetActive,
  onSetCollections,
  onDelete,
}: PhotoSheetProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  if (!image) return null

  const added = addedOn(image.uploadedAt)

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} title={added ?? 'Photo'}>
        <div className={sheet.previewFrame}>
          <img
            src={image.path}
            alt={image.originalName}
            className={cx(sheet.preview, !image.active && sheet.previewHidden)}
          />
        </div>
        <div className={sheet.meta}>
          <Text size="sm" tone="secondary" className={sheet.name}>
            {[image.originalName, isCurrent ? 'On the TV now' : !image.active ? 'Hidden from the slideshow' : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </div>

        <Stack gap="xs">
          <Button
            size="lg"
            tone="accent"
            appearance="solid"
            className={fullWidth}
            disabled={isCurrent || !image.active}
            onClick={() => onShowNow(image)}
          >
            <Icon>{playGlyph}</Icon>
            {isCurrent ? 'Showing on the TV now' : 'Show on the TV now'}
          </Button>
          {!image.active && (
            <Text size="sm" tone="secondary">
              This photo is hidden. Show it in the slideshow again to put it on the TV.
            </Text>
          )}
        </Stack>

        <Button
          size="lg"
          appearance="outline"
          className={fullWidth}
          onClick={() => onSetActive(image, !image.active)}
        >
          <Icon name={image.active ? 'eyeOff' : 'eye'} />
          {image.active ? 'Hide from slideshow' : 'Show in slideshow again'}
        </Button>

        {collections.length > 0 ? (
          <div className={settings.fieldRow}>
            <Text size="sm" weight="medium" id="photo-collections-label">
              Collections
            </Text>
            <div role="group" aria-labelledby="photo-collections-label" className={sheet.collections}>
              {collections.map((c) => {
                const ids = image.collectionIds ?? []
                return (
                  <Checkbox
                    key={c.id}
                    size="lg"
                    className={sheet.collectionItem}
                    checked={ids.includes(c.id)}
                    onCheckedChange={(on) => onSetCollections(image, toggle(ids, c.id, on))}
                  >
                    {c.name}
                  </Checkbox>
                )
              })}
            </div>
          </div>
        ) : (
          <div className={settings.fieldRow}>
            <Text size="sm" weight="medium">
              Collections
            </Text>
            <Text size="sm" tone="secondary">
              Make a collection in the Slideshow tab to group photos, like “Holidays”.
            </Text>
          </div>
        )}

        <div className={sheet.footer}>
          <Button size="lg" tone="danger" appearance="ghost" className={fullWidth} onClick={() => setConfirmOpen(true)}>
            <Icon>{trashGlyph}</Icon>
            Delete photo
          </Button>
        </div>
      </Sheet>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialog.Popup>
          <AlertDialog.Header>
            <AlertDialog.Title>Delete this photo?</AlertDialog.Title>
          </AlertDialog.Header>
          <img src={image.path} alt="" className={sheet.confirmPreview} />
          <AlertDialog.Description>
            “{image.originalName}” will be removed from the frame for good. This can’t be undone.
          </AlertDialog.Description>
          <AlertDialog.Actions>
            <AlertDialog.Close>
              <Button size="lg" appearance="outline" autoFocus>
                Cancel
              </Button>
            </AlertDialog.Close>
            <AlertDialog.Close>
              <Button size="lg" tone="danger" appearance="solid" onClick={() => onDelete(image)}>
                Delete photo
              </Button>
            </AlertDialog.Close>
          </AlertDialog.Actions>
        </AlertDialog.Popup>
      </AlertDialog>
    </>
  )
}
