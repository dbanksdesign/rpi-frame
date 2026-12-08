import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useHref, useLocation, useNavigate } from 'react-router-dom'
import { RouterProvider } from 'react-aria-components'
import { defaultIcons } from '@var-ui/icons'
import { Button, DesignSystemProvider, Icon, IconProvider, Spinner, ToastProvider, useMediaQuery } from '@var-ui/react'
import { WebSocketProvider } from './context/WebSocketContext'
import { DisplayProvider, useDisplay } from './context/DisplayContext'
import ErrorBoundary from './components/ErrorBoundary'
import { useSetupState } from './setup/useSetupState'
import { useVersionReload } from './update/useVersionReload'
import { COLOR_MODE } from './theme/colorModeConfig'
import { frameGlyph, playGlyph } from './icons'
import { header, page, toastRegion } from './components/admin/admin.styles'
import { displayBlanket, offlineBanner, slideshowExit } from './components/tv.styles'
import { COMPACT_QUERY } from './theme/typestyles'

// Route-level code splitting: the TV never downloads the admin screens (and the phone never
// downloads Setup). Both still share the React and Var UI vendor chunks and the one stylesheet.
const Slideshow = lazy(() => import('./components/Slideshow'))
const Admin = lazy(() => import('./components/Admin'))
const Setup = lazy(() => import('./components/Setup'))

function AdminHeader() {
  return (
    <header className={header.root}>
      <div className={header.inner}>
        <div className={header.brand}>
          <span className={header.mark} aria-hidden="true">
            <Icon size="md">{frameGlyph}</Icon>
          </span>
          <h1 className={header.title}>Photo Frame</h1>
        </div>
        <div className={header.actions}>
          <Button href="/slideshow" size="md" appearance="outline">
            <Icon>{playGlyph}</Icon>
            Play slideshow
          </Button>
        </div>
      </div>
    </header>
  )
}

function AdminLoading() {
  return (
    <div className={page.loading}>
      <Spinner label="Loading" />
    </div>
  )
}

const EXIT_HIDE_MS = 3000

/**
 * On a phone or laptop the slideshow has no Escape key to leave it. A tap or mouse move shows a
 * "Back" button for a few seconds; the TV has no pointer, so it never sees it.
 */
function SlideshowExit({ onExit }: { onExit: () => void }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const show = () => {
      setVisible(true)
      clearTimeout(timer)
      timer = setTimeout(() => setVisible(false), EXIT_HIDE_MS)
    }
    window.addEventListener('pointermove', show)
    window.addEventListener('pointerdown', show)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', show)
      window.removeEventListener('pointerdown', show)
    }
  }, [])
  return (
    <div className={slideshowExit} data-hidden={!visible || undefined} aria-hidden={!visible}>
      <Button size="lg" appearance="solid" onClick={onExit} tabIndex={visible ? 0 : -1}>
        <Icon name="chevronLeft" />
        Back to photos
      </Button>
    </div>
  )
}

function AppContent() {
  const location = useLocation()
  const navigate = useNavigate()
  const isSlideshow = location.pathname === '/slideshow'
  const { isOn: displayOn } = useDisplay()
  const setup = useSetupState()
  useVersionReload()

  if (isSlideshow) {
    if (setup.state && setup.screen !== 'slideshow') {
      return (
        <Suspense fallback={null}>
          <Setup state={setup.state} screen={setup.screen} onDismiss={setup.dismissReadyCard} />
        </Suspense>
      )
    }
    return (
      <>
        <ErrorBoundary>
          <Suspense fallback={null}>
            <Slideshow onShowNav={() => navigate('/manage')} />
          </Suspense>
        </ErrorBoundary>
        {setup.state?.showOfflineBanner && <div className={offlineBanner}>No WiFi — showing saved photos</div>}
        {displayOn === false && <div className={displayBlanket} />}
        <SlideshowExit onExit={() => navigate('/manage')} />
      </>
    )
  }

  return (
    <>
      <AdminHeader />
      <main className={page.root} id="main">
        <Routes>
          <Route
            path="/manage"
            element={
              <Suspense fallback={<AdminLoading />}>
                <Admin />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/manage" replace />} />
        </Routes>
      </main>
    </>
  )
}

/**
 * react-router's useHref resolves every href against the current route, which turns an
 * external link like https://login.tailscale.com/… into /manage/https://…. Leave absolute
 * URLs (any scheme, or protocol-relative) alone.
 */
function useRouterHref(href: string) {
  const resolved = useHref(href)
  return /^([a-z][a-z\d+.-]*:|\/\/)/i.test(href) ? href : resolved
}

function Providers({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const compact = useMediaQuery(COMPACT_QUERY)
  return (
    <DesignSystemProvider applyToDocument {...COLOR_MODE}>
      <RouterProvider navigate={navigate} useHref={useRouterHref}>
        <IconProvider icons={defaultIcons}>
          <ToastProvider placement={compact ? 'top-center' : 'bottom-center'} maxVisibleToasts={2} className={toastRegion}>
            {children}
          </ToastProvider>
        </IconProvider>
      </RouterProvider>
    </DesignSystemProvider>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Providers>
        <WebSocketProvider>
          <DisplayProvider>
            <AppContent />
          </DisplayProvider>
        </WebSocketProvider>
      </Providers>
    </BrowserRouter>
  )
}

export default App
