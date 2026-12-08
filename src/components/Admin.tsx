import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react'
import { Banner, Button, Spinner, useMediaQuery } from '@var-ui/react'
import { cx } from 'typestyles'
import { useWebSocket, type Image } from '../context/WebSocketContext'
import { photosGlyph, slidersGlyph, screenGlyph } from '../icons'
import { connection, page } from './admin/admin.styles'
import { BottomTabs } from './admin/BottomTabs'
import { notify, NOT_CONNECTED } from './admin/notify'
import { WIDE_QUERY } from './admin/Sheet'
import { api, errorMessage } from './admin/api'
import { FrameSection } from './admin/FrameSection'
import { NowPlayingStrip } from './admin/NowPlaying'
import { PhotoSheet } from './admin/PhotoSheet'
import { HIDDEN_FILTER, PhotosSection } from './admin/PhotosSection'
import { SlideshowSection } from './admin/SlideshowSection'
import { useUploader, type UploadSummary } from './admin/useUploader'

type Tab = 'photos' | 'slideshow' | 'frame'
const TABS: Tab[] = ['photos', 'slideshow', 'frame']

function readTab(): Tab {
  const hash = window.location.hash.slice(1)
  return (TABS as string[]).includes(hash) ? (hash as Tab) : 'photos'
}

/** The phone tab, kept in the URL hash so a reload (or the back button) lands in the same place. */
function useTab() {
  const [tab, setTabState] = useState<Tab>(readTab)
  useEffect(() => {
    const onHash = () => setTabState(readTab())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const setTab = useCallback((next: Tab) => {
    setTabState(next)
    window.history.replaceState(null, '', next === 'photos' ? window.location.pathname : `#${next}`)
    window.scrollTo({ top: 0 })
  }, [])
  return [tab, setTab] as const
}

/**
 * True while `el` fits in the window below the header, so a sticky column never hides its own
 * bottom (the custom time form can make the Slideshow column taller than a short window).
 */
function useFitsWindow(el: HTMLElement | null, reserve: number) {
  const [fits, setFits] = useState(false)
  useEffect(() => {
    if (!el) return
    const check = () => setFits(el.offsetHeight + reserve <= window.innerHeight)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    window.addEventListener('resize', check)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', check)
    }
  }, [el, reserve])
  return fits
}

/** Header height plus the gaps above and below the sticky column. */
const STICKY_RESERVE_PX = 128

const GIVE_UP_MS = 15_000

/** Slim, non-blocking notice while the live connection is down. The page keeps its last state. */
function ConnectionBanner() {
  const { status, hasData, disconnectedSince, reconnect } = useWebSocket()
  const [now, setNow] = useState(() => Date.now())
  const [mountedAt] = useState(() => Date.now())
  const down = status !== 'open'

  useEffect(() => {
    if (!down) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [down])

  if (!down) return null
  const since = disconnectedSince ?? mountedAt
  const stuck = now - since > GIVE_UP_MS

  if (!stuck && !hasData) return null // first load: the skeleton grid says enough

  return (
    <div className={connection.banner}>
      {stuck ? (
        <Banner
          tone="danger"
          role="alert"
          title="Can’t reach the frame"
          actions={
            <Button size="md" appearance="outline" onClick={reconnect}>
              Try again
            </Button>
          }
        >
          Check it’s switched on and your phone is on the same WiFi.
        </Banner>
      ) : (
        <Banner tone="warning" role="status" icon={<Spinner size="sm" tone="warning" label="" />}>
          Reconnecting to the frame… Changes may not reach it until it’s back.
        </Banner>
      )}
    </div>
  )
}

const NEW_BADGE_MS = 20_000

function Admin() {
  const { hasData, images, collections, slideshowState, setCurrentImage } = useWebSocket()
  const [tab, setTab] = useTab()
  const wide = useMediaQuery(WIDE_QUERY)
  const [slideshowEl, setSlideshowEl] = useState<HTMLElement | null>(null)
  const slideshowFits = useFitsWindow(wide ? slideshowEl : null, STICKY_RESERVE_PX)
  const [filter, setFilter] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(new Set())
  // Optimistic edits, shown until the server's next broadcast agrees (or the request fails).
  const [activeOverrides, setActiveOverrides] = useState<Record<string, boolean>>({})
  const [collectionOverrides, setCollectionOverrides] = useState<Record<string, string[]>>({})
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set())
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(new Set())

  // Drop overrides the server has caught up with.
  useEffect(() => {
    setActiveOverrides((prev) => {
      const next = { ...prev }
      for (const img of images) if (next[img.id] === img.active) delete next[img.id]
      return Object.keys(next).length === Object.keys(prev).length ? prev : next
    })
    setCollectionOverrides((prev) => {
      const next = { ...prev }
      for (const img of images) {
        const want = next[img.id]
        if (want && want.length === img.collectionIds.length && want.every((id) => img.collectionIds.includes(id))) {
          delete next[img.id]
        }
      }
      return Object.keys(next).length === Object.keys(prev).length ? prev : next
    })
  }, [images])

  // Unknown filter (collection deleted elsewhere) falls back to all photos.
  useEffect(() => {
    if (filter && filter !== HIDDEN_FILTER && !collections.some((c) => c.id === filter)) setFilter('')
  }, [collections, filter])

  const library = useMemo(
    () =>
      images
        .filter((img) => !deletedIds.has(img.id))
        .map((img) => ({
          ...img,
          active: activeOverrides[img.id] ?? img.active,
          collectionIds: collectionOverrides[img.id] ?? img.collectionIds ?? [],
        }))
        // Newest first, so fresh uploads land at the top.
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    [images, deletedIds, activeOverrides, collectionOverrides],
  )
  const shown =
    filter === HIDDEN_FILTER
      ? library.filter((img) => !img.active)
      : filter
        ? library.filter((img) => img.collectionIds.includes(filter))
        : library
  const openImage = library.find((img) => img.id === openId) ?? null

  const onUploadsFinished = useCallback(({ done, failed }: UploadSummary) => {
    const ids = done.map((item) => item.imageId).filter((id): id is string => Boolean(id))
    if (ids.length > 0) {
      setNewIds(new Set(ids))
      setTimeout(() => setNewIds(new Set()), NEW_BADGE_MS)
      document.getElementById('photos')?.scrollIntoView({ block: 'start' })
    }
    if (failed.length === 0 && done.length > 0) {
      notify('upload', {
        tone: 'success',
        durationMs: 4000,
        title: done.length === 1 ? 'Photo added' : `${done.length} photos added`,
        description: 'They’re in the slideshow now.',
      })
    }
  }, [])
  const uploader = useUploader(onUploadsFinished)

  const startUpload = (files: File[]) => {
    setFilter('')
    uploader.start(files)
    document.getElementById('photos')?.scrollIntoView({ block: 'start' })
  }

  // Desktop: drop photos anywhere on the Photos column.
  const [dragging, setDragging] = useState(false)
  const dropHandlers = {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      setDragging(true)
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      setDragging(false)
      // Every dropped file goes to the uploader: precheck turns the wrong kinds into visible
      // failures instead of dropping them silently, and files dropped mid-upload join the queue.
      const files = Array.from(e.dataTransfer.files)
      if (files.length > 0) startUpload(files)
    },
  }

  const openPhoto = (image: Image) => {
    setOpenId(image.id)
    setSheetOpen(true)
  }

  const showNow = (image: Image) => {
    if (!setCurrentImage(image.id)) {
      notify('photo', NOT_CONNECTED)
      return
    }
    setSheetOpen(false)
    notify('photo', { tone: 'success', title: 'Showing on the frame now' })
  }

  const setActive = async (image: Image, active: boolean) => {
    setActiveOverrides((prev) => ({ ...prev, [image.id]: active }))
    try {
      // The API flips the flag, so only call it when the server's value differs.
      const server = images.find((img) => img.id === image.id)
      if (server && server.active !== active) {
        await api(`/api/images/${image.id}/toggle`, { method: 'PATCH' }, "Couldn't update the photo")
      }
      // No success toast: the open sheet's status line, button label and tile already show it,
      // and a toast would land on the sheet's own controls.
    } catch (err) {
      setActiveOverrides((prev) => {
        const { [image.id]: _drop, ...rest } = prev
        return rest
      })
      notify('photo', {
        tone: 'danger',
        title: active ? 'Couldn’t show the photo again' : 'Couldn’t hide the photo',
        description: errorMessage(err, 'Try again.'),
      })
    }
  }

  const setCollectionsFor = async (image: Image, ids: string[]) => {
    const before = image.collectionIds ?? []
    const added = ids.filter((id) => !before.includes(id))
    const removed = before.filter((id) => !ids.includes(id))
    setCollectionOverrides((prev) => ({ ...prev, [image.id]: ids }))
    try {
      for (const id of added) {
        await api(`/api/collections/${id}/images/${image.id}`, { method: 'POST' }, "Couldn't add to the collection")
      }
      for (const id of removed) {
        await api(`/api/collections/${id}/images/${image.id}`, { method: 'DELETE' }, "Couldn't remove from the collection")
      }
    } catch (err) {
      setCollectionOverrides((prev) => {
        const { [image.id]: _drop, ...rest } = prev
        return rest
      })
      notify('photo', { tone: 'danger', title: 'Collections didn’t update', description: errorMessage(err, 'Try again.') })
    }
  }

  const deletePhoto = async (image: Image) => {
    setSheetOpen(false)
    setPendingIds((prev) => new Set(prev).add(image.id))
    try {
      await api(`/api/images/${image.id}`, { method: 'DELETE' }, "Couldn't delete the photo")
      setDeletedIds((prev) => new Set(prev).add(image.id))
      notify('photo', { tone: 'success', title: 'Photo deleted' })
    } catch (err) {
      notify('photo', { tone: 'danger', title: 'Photo wasn’t deleted', description: errorMessage(err, 'Try again.') })
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev)
        next.delete(image.id)
        return next
      })
    }
  }

  // Phones show one section at a time as tab panels; desktop shows them all as plain sections.
  const areas: Record<Tab, string> = { photos: page.photosArea, slideshow: page.slideshowArea, frame: page.frameArea }
  const panel = (name: Tab) => {
    const className = cx(page.panel, areas[name], name !== 'photos' && page.settingsPanel)
    return wide
      ? { id: name, className, 'aria-labelledby': `${name}-heading` }
      : {
          id: name,
          className,
          role: 'tabpanel',
          'aria-labelledby': `tab-${name}`,
          'data-current': tab === name || undefined,
          hidden: tab !== name,
        }
  }

  return (
    <>
      <ConnectionBanner />
      <div className={page.layout}>
        <section
          {...panel('photos')}
          {...dropHandlers}
          className={cx(panel('photos').className, page.dropTarget)}
          data-dragging={dragging || undefined}
        >
          <PhotosSection
            hasData={hasData}
            images={shown}
            totalCount={library.length}
            hiddenTotal={library.filter((img) => !img.active).length}
            collections={collections}
            filter={filter}
            onFilterChange={setFilter}
            currentImageId={slideshowState.currentImageId}
            newIds={newIds}
            pendingIds={pendingIds}
            onOpen={openPhoto}
            nowPlaying={<NowPlayingStrip onOpen={() => setTab('slideshow')} />}
            uploads={{ ...uploader, start: startUpload }}
          />
        </section>
        <section
          {...panel('slideshow')}
          ref={setSlideshowEl}
          className={cx(panel('slideshow').className, page.sticky)}
          data-fits={slideshowFits || undefined}
        >
          <SlideshowSection />
        </section>
        <section {...panel('frame')}>
          <FrameSection />
        </section>
      </div>

      <PhotoSheet
        image={openImage}
        open={sheetOpen && openImage !== null}
        onOpenChange={setSheetOpen}
        collections={collections}
        isCurrent={openImage?.id === slideshowState.currentImageId}
        onShowNow={showNow}
        onSetActive={(img, active) => void setActive(img, active)}
        onSetCollections={(img, ids) => void setCollectionsFor(img, ids)}
        onDelete={(img) => void deletePhoto(img)}
      />

      <BottomTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'photos', label: 'Photos', icon: photosGlyph },
          { value: 'slideshow', label: 'Slideshow', icon: slidersGlyph },
          { value: 'frame', label: 'Frame', icon: screenGlyph },
        ]}
      />
    </>
  )
}

export default Admin
