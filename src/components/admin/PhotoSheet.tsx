import { useState } from 'react'
import { AlertDialog, Button, Icon, Stack, Text, ToggleGroup } from '@var-ui/react'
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
      <Sheet open={open} onOpenChange={onOpenChange} title={image.originalName}>
        <img
          src={image.path}
          alt={image.originalName}
          className={cx(sheet.preview, !image.active && sheet.previewHidden)}
        />
        <div className={sheet.meta}>
          <Text size="sm" tone="secondary">
            {[added, isCurrent ? 'On the TV now' : !image.active ? 'Hidden from the slideshow' : null]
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
            <ToggleGroup
              multiple
              orientation="vertical"
              appearance="outline"
              size="lg"
              aria-labelledby="photo-collections-label"
              value={image.collectionIds ?? []}
              onValueChange={(ids) => onSetCollections(image, ids)}
              className={sheet.collections}
            >
              {collections.map((c) => {
                const inIt = image.collectionIds?.includes(c.id) ?? false
                return (
                  <ToggleGroup.Item key={c.id} value={c.id} className={sheet.collectionItem}>
                    <span className={sheet.collectionCheck} data-checked={inIt || undefined} aria-hidden="true">
                      {inIt && <Icon name="check" size="sm" />}
                    </span>
                    {c.name}
                  </ToggleGroup.Item>
                )
              })}
            </ToggleGroup>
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

        <Button size="lg" tone="danger" appearance="outline" className={fullWidth} onClick={() => setConfirmOpen(true)}>
          <Icon>{trashGlyph}</Icon>
          Delete photo
        </Button>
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
