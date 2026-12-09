import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { cx } from 'typestyles';
import { useWebSocket, type Image } from '../../../context/WebSocketContext';
import { page } from '../admin.styles';
import { notify, NOT_CONNECTED } from '../notify';
import { api, errorMessage } from '../api';
import { NowPlayingStrip } from '../NowPlaying';
import { PhotoSheet } from '../PhotoSheet';
import { HIDDEN_FILTER, PhotosSection } from '../PhotosSection';
import { CollectionsCard } from '../SlideshowCards';
import { useUploader, type UploadSummary } from '../useUploader';

const NEW_BADGE_MS = 20_000;

function PhotosPage() {
  const navigate = useNavigate();
  const { hasData, images, collections, slideshowState, setCurrentImage } = useWebSocket();
  const [filter, setFilter] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(new Set());
  // Optimistic edits, shown until the server's next broadcast agrees (or the request fails).
  const [activeOverrides, setActiveOverrides] = useState<Record<string, boolean>>({});
  const [collectionOverrides, setCollectionOverrides] = useState<Record<string, string[]>>({});
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(new Set());

  // Drop overrides the server has caught up with.
  useEffect(() => {
    setActiveOverrides((prev) => {
      const next = { ...prev };
      for (const img of images) if (next[img.id] === img.active) delete next[img.id];
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
    setCollectionOverrides((prev) => {
      const next = { ...prev };
      for (const img of images) {
        const want = next[img.id];
        if (
          want &&
          want.length === img.collectionIds.length &&
          want.every((id) => img.collectionIds.includes(id))
        ) {
          delete next[img.id];
        }
      }
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
  }, [images]);

  // Unknown filter (collection deleted elsewhere) falls back to all photos.
  useEffect(() => {
    if (filter && filter !== HIDDEN_FILTER && !collections.some((c) => c.id === filter))
      setFilter('');
  }, [collections, filter]);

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
  );
  const shown =
    filter === HIDDEN_FILTER
      ? library.filter((img) => !img.active)
      : filter
        ? library.filter((img) => img.collectionIds.includes(filter))
        : library;
  const openImage = library.find((img) => img.id === openId) ?? null;

  const onUploadsFinished = useCallback(({ done, failed }: UploadSummary) => {
    const ids = done.map((item) => item.imageId).filter((id): id is string => Boolean(id));
    if (ids.length > 0) {
      setNewIds(new Set(ids));
      setTimeout(() => setNewIds(new Set()), NEW_BADGE_MS);
      window.scrollTo({ top: 0 });
    }
    if (failed.length === 0 && done.length > 0) {
      notify('upload', {
        tone: 'success',
        durationMs: 4000,
        title: done.length === 1 ? 'Photo added' : `${done.length} photos added`,
        description: 'They’re in the slideshow now.',
      });
    }
  }, []);
  const uploader = useUploader(onUploadsFinished);

  const startUpload = (files: File[]) => {
    setFilter('');
    uploader.start(files);
    window.scrollTo({ top: 0 });
  };

  // Desktop: drop photos anywhere on the page.
  const [dragging, setDragging] = useState(false);
  const dropHandlers = {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      setDragging(true);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      setDragging(false);
      // Every dropped file goes to the uploader: precheck turns the wrong kinds into visible
      // failures instead of dropping them silently, and files dropped mid-upload join the queue.
      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) startUpload(files);
    },
  };

  const openPhoto = (image: Image) => {
    setOpenId(image.id);
    setSheetOpen(true);
  };

  const showNow = (image: Image) => {
    if (!setCurrentImage(image.id)) {
      notify('photo', NOT_CONNECTED);
      return;
    }
    setSheetOpen(false);
    notify('photo', { tone: 'success', title: 'Showing on the frame now' });
  };

  const setActive = async (image: Image, active: boolean) => {
    setActiveOverrides((prev) => ({ ...prev, [image.id]: active }));
    try {
      // The API flips the flag, so only call it when the server's value differs.
      const server = images.find((img) => img.id === image.id);
      if (server && server.active !== active) {
        await api(
          `/api/images/${image.id}/toggle`,
          { method: 'PATCH' },
          "Couldn't update the photo",
        );
      }
      // No success toast: the open sheet's status line, button label and tile already show it,
      // and a toast would land on the sheet's own controls.
    } catch (err) {
      setActiveOverrides((prev) => {
        const { [image.id]: _drop, ...rest } = prev;
        return rest;
      });
      notify('photo', {
        tone: 'danger',
        title: active ? 'Couldn’t show the photo again' : 'Couldn’t hide the photo',
        description: errorMessage(err, 'Try again.'),
      });
    }
  };

  const setCollectionsFor = async (image: Image, ids: string[]) => {
    const before = image.collectionIds ?? [];
    const added = ids.filter((id) => !before.includes(id));
    const removed = before.filter((id) => !ids.includes(id));
    setCollectionOverrides((prev) => ({ ...prev, [image.id]: ids }));
    try {
      for (const id of added) {
        await api(
          `/api/collections/${id}/images/${image.id}`,
          { method: 'POST' },
          "Couldn't add to the collection",
        );
      }
      for (const id of removed) {
        await api(
          `/api/collections/${id}/images/${image.id}`,
          { method: 'DELETE' },
          "Couldn't remove from the collection",
        );
      }
    } catch (err) {
      setCollectionOverrides((prev) => {
        const { [image.id]: _drop, ...rest } = prev;
        return rest;
      });
      notify('photo', {
        tone: 'danger',
        title: 'Collections didn’t update',
        description: errorMessage(err, 'Try again.'),
      });
    }
  };

  const deletePhoto = async (image: Image) => {
    setSheetOpen(false);
    setPendingIds((prev) => new Set(prev).add(image.id));
    try {
      await api(`/api/images/${image.id}`, { method: 'DELETE' }, "Couldn't delete the photo");
      setDeletedIds((prev) => new Set(prev).add(image.id));
      notify('photo', { tone: 'success', title: 'Photo deleted' });
    } catch (err) {
      notify('photo', {
        tone: 'danger',
        title: 'Photo wasn’t deleted',
        description: errorMessage(err, 'Try again.'),
      });
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(image.id);
        return next;
      });
    }
  };

  return (
    <>
      <div className={page.photos}>
        <section
          aria-labelledby="photos-heading"
          {...dropHandlers}
          className={cx(page.panel, page.dropTarget)}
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
            nowPlaying={<NowPlayingStrip onOpen={() => navigate('/manage/display')} />}
            uploads={{ ...uploader, start: startUpload }}
          />
        </section>
        {hasData && (
          // Starts level with the page title: lining it up with the grid would mean guessing the
          // height of the summary line and filter chips above it, which both vary.
          <section className={page.panel} aria-label="Collections">
            <CollectionsCard />
          </section>
        )}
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
    </>
  );
}

export default PhotosPage;
