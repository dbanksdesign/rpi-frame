import { useEffect } from 'react'
import { Alert } from '@var-ui/react'
import { cx } from 'typestyles'
import { QRCodeSVG } from 'qrcode.react'
import type { SetupState } from '../setup/types'
import type { Screen } from '../setup/screenFor'
import { wifiQrPayload } from '../setup/wifiQr'
import { adminUrl } from '../setup/adminUrl'
import { setup as s } from './tv.styles'

const READY_CARD_MS = 60_000

interface SetupProps {
  state: SetupState
  screen: Exclude<Screen, 'slideshow'>
  onDismiss: () => void
}

function Qr({ value }: { value: string }) {
  return (
    <div className={s.qr}>
      <QRCodeSVG value={value} size={260} level="M" />
    </div>
  )
}

function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null
  return (
    <Alert tone="danger" appearance="solid" title="Something went wrong" icon={null}>
      <p className={s.errorText}>{message}</p>
    </Alert>
  )
}

function WifiInstructions({ state }: { state: SetupState }) {
  const { hotspot } = state
  return (
    <>
      <h1 className={s.title}>Welcome to your photo frame</h1>
      <ErrorBanner message={state.lastError} />
      <div className={s.row}>
        <div className={s.column}>
          <p className={cx(s.text, s.size32)}>1. On your phone, join the WiFi network</p>
          {hotspot ? (
            <div className={s.credentials}>
              <p className={cx(s.text, s.size44, s.bold)}>{hotspot.ssid}</p>
              <p className={cx(s.text, s.size44, s.bold, s.mono)}>{hotspot.password}</p>
            </div>
          ) : (
            <p className={cx(s.text, s.size44, s.bold, s.indent)}>Getting ready…</p>
          )}
          <p className={cx(s.text, s.size32)}>2. A setup page opens automatically (or open http://10.42.0.1)</p>
          <p className={cx(s.text, s.size32)}>3. Pick your home WiFi and enter its password</p>
        </div>
        {hotspot && <Qr value={wifiQrPayload(hotspot.ssid, hotspot.password)} />}
      </div>
    </>
  )
}

function TailscaleLogin({ state }: { state: SetupState }) {
  const url = state.tailscaleLoginUrl
  return (
    <>
      <h1 className={s.title}>Connect your frame to Tailscale</h1>
      <ErrorBanner message={state.lastError} />
      {url ? (
        <div className={s.centered}>
          <p className={cx(s.text, s.size32)}>Scan this code with your phone and sign in to Tailscale</p>
          <Qr value={url} />
          <p className={cx(s.text, s.size24, s.mono, s.breakAll)}>{url}</p>
        </div>
      ) : (
        <p className={cx(s.text, s.size40)}>Getting a sign-in link…</p>
      )}
      <p className={cx(s.text, s.size28, s.dimmed)}>
        Afterwards, share this frame with the person who set it up: Tailscale admin console → Machines → this frame → Share.
      </p>
    </>
  )
}

function ReadyCard({ state, onDismiss }: { state: SetupState; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, READY_CARD_MS)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [onDismiss])

  const mdnsUrl = adminUrl(state.addresses, 'mdns')
  const lanUrl = adminUrl(state.addresses, 'lan')
  const tailnetUrl = adminUrl(state.addresses, 'tailnet')
  const qrUrl = lanUrl ?? mdnsUrl
  return (
    <>
      <h1 className={s.title}>You're all set</h1>
      <div className={s.row}>
        <div className={s.column}>
          {mdnsUrl && <p className={cx(s.text, s.size44, s.bold, s.mono)}>{mdnsUrl}</p>}
          {lanUrl && <p className={cx(s.text, s.size36, s.mono)}>{lanUrl}</p>}
          {tailnetUrl && <p className={cx(s.text, s.size36, s.mono)}>{tailnetUrl}</p>}
          <p className={cx(s.text, s.size32)}>Add photos from your phone: open this address while on the same WiFi.</p>
        </div>
        {qrUrl && <Qr value={qrUrl} />}
      </div>
    </>
  )
}

export default function Setup({ state, screen, onDismiss }: SetupProps) {
  return (
    <div className={s.root} onClick={screen === 'ready-card' ? onDismiss : undefined}>
      {screen === 'wifi-instructions' && <WifiInstructions state={state} />}
      {screen === 'tailscale-login' && <TailscaleLogin state={state} />}
      {screen === 'ready-card' && <ReadyCard state={state} onDismiss={onDismiss} />}
    </div>
  )
}
