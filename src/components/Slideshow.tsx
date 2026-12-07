import { useState, useEffect, useRef } from 'react'
import { useWebSocket } from '../context/WebSocketContext'
import { slideFit } from './slideFit'
import './Slideshow.css'

const screenAspect = () => window.innerWidth / window.innerHeight

interface SlideshowProps {
  onShowNav?: () => void
}

function Slideshow({ onShowNav }: SlideshowProps) {
  const { activeImages, slideshowState, connected, setCurrentImage } = useWebSocket()
  const [currentIndex, setCurrentIndex] = useState(0)
  // Screen shape (changes when the frame is rotated) and each photo's shape,
  // learned when it loads, decide between filling the screen and showing it whole.
  const [screenRatio, setScreenRatio] = useState(screenAspect)
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({})

  useEffect(() => {
    const onResize = () => setScreenRatio(screenAspect())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Track the last image ID we synced from server to avoid re-sending
  const lastServerImageIdRef = useRef<string | null>(null)

  const { duration, currentImageId: serverCurrentImageId } = slideshowState

  // Sync with server's current image when it changes (e.g., from admin "Show Now")
  useEffect(() => {
    if (serverCurrentImageId && serverCurrentImageId !== lastServerImageIdRef.current) {
      lastServerImageIdRef.current = serverCurrentImageId
      const idx = activeImages.findIndex(img => img.id === serverCurrentImageId)
      if (idx !== -1 && idx !== currentIndex) {
        setCurrentIndex(idx)
      }
    }
  }, [serverCurrentImageId, activeImages, currentIndex])

  // Handle image list changes - adjust index if current image was removed
  useEffect(() => {
    if (activeImages.length === 0) {
      setCurrentIndex(0)
      return
    }

    // Check if current index is out of bounds
    if (currentIndex >= activeImages.length) {
      setCurrentIndex(activeImages.length - 1)
    }
  }, [activeImages.length, currentIndex])

  // Auto-advance slideshow
  useEffect(() => {
    if (activeImages.length <= 1) return

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        const nextIndex = (prev + 1) % activeImages.length
        // Notify server of auto-advance
        const nextImageId = activeImages[nextIndex]?.id
        if (nextImageId) {
          setCurrentImage(nextImageId)
          lastServerImageIdRef.current = nextImageId
        }
        return nextIndex
      })
    }, duration)

    return () => clearInterval(interval)
  }, [activeImages, duration, setCurrentImage])

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeImages.length === 0) return
      
      switch(e.key) {
        case 'ArrowLeft':
          if (activeImages.length > 1) {
            setCurrentIndex((prev) => {
              const nextIndex = (prev - 1 + activeImages.length) % activeImages.length
              // Notify server of manual navigation
              const nextImageId = activeImages[nextIndex]?.id
              if (nextImageId) {
                setCurrentImage(nextImageId)
                lastServerImageIdRef.current = nextImageId
              }
              return nextIndex
            })
          }
          break
        case 'ArrowRight':
          if (activeImages.length > 1) {
            setCurrentIndex((prev) => {
              const nextIndex = (prev + 1) % activeImages.length
              // Notify server of manual navigation
              const nextImageId = activeImages[nextIndex]?.id
              if (nextImageId) {
                setCurrentImage(nextImageId)
                lastServerImageIdRef.current = nextImageId
              }
              return nextIndex
            })
          }
          break
        case 'Escape':
          if (onShowNav) onShowNav()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeImages, onShowNav, setCurrentImage])

  if (!connected) {
    return (
      <div className="slideshow-container">
        <div className="slideshow-message">Connecting...</div>
      </div>
    )
  }

  if (activeImages.length === 0) {
    return (
      <div className="slideshow-container">
        <div className="slideshow-message">
          No active images to display
          <p className="slideshow-hint">
            Switch to "Manage Photos" to upload images
          </p>
        </div>
      </div>
    )
  }

  // Ensure index is valid
  const safeIndex = Math.min(currentIndex, activeImages.length - 1)

  // Only keep the previous (fading out), current, and next (preloaded) images
  // in the DOM. Rendering every photo keeps all of them decoded in memory,
  // which adds up fast with a large library.
  const count = activeImages.length
  const visibleIndexes = new Set([
    (safeIndex - 1 + count) % count,
    safeIndex,
    (safeIndex + 1) % count,
  ])

  return (
    <div className="slideshow-container">
      {activeImages.map((image, index) => {
        if (!visibleIndexes.has(index)) return null
        const fit = slideFit(imageRatios[image.id] ?? 0, screenRatio)
        return (
          <div
            key={image.id}
            className={`slideshow-image ${index === safeIndex ? 'active' : ''}`}
          >
            <img
              className={fit === 'contain' ? 'fit-contain' : undefined}
              src={image.path}
              alt={image.originalName}
              onLoad={(e) => {
                const { naturalWidth: w, naturalHeight: h } = e.currentTarget
                if (w > 0 && h > 0 && imageRatios[image.id] !== w / h) {
                  setImageRatios((prev) => ({ ...prev, [image.id]: w / h }))
                }
              }}
            />
            {/* After the photo, so the photo's element is never re-created when the fit changes. */}
            {fit === 'contain' && (
              <img className="slideshow-backdrop" src={image.path} alt="" aria-hidden="true" />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default Slideshow
