import { useEffect } from 'react'
import { Alert, Box, Loader, Stack, Text, Title } from '@mantine/core'
import { QRCodeSVG } from 'qrcode.react'
import type { SetupState } from '../setup/types'
import type { Screen } from '../setup/screenFor'
import { wifiQrPayload } from '../setup/wifiQr'
import { adminUrl } from '../setup/adminUrl'

const READY_CARD_MS = 60_000

interface SetupProps {
  state: SetupState
  screen: Exclude<Screen, 'slideshow'>
  onDismiss: () => void
}

function Qr({ value }: { value: string }) {
  return (
    <Box p="md" style={{ background: '#fff', borderRadius: 12, lineHeight: 0 }}>
      <QRCodeSVG value={value} size={260} level="M" />
    </Box>
  )
}

function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null
  return (
    <Alert color="red" variant="filled" title="Something went wrong">
      <Text size="xl">{message}</Text>
    </Alert>
  )
}

const seconds = (n: number) => `${n} second${n === 1 ? '' : 's'}`

/** What the frame is doing while its setup WiFi is down (state.progress). */
function progressText(state: SetupState): { title: string; detail: string } {
  const p = state.progress ?? { step: 'starting', seconds: 0 }
  switch (p.step) {
    case 'joining':
      return {
        title: p.network ? `Joining “${p.network}”…` : 'Joining your WiFi…',
        detail:
          'This screen shows the result. If it does not work, the setup network comes back' +
          (p.seconds > 0 ? ` within about ${seconds(p.seconds)}.` : ' in a moment.'),
      }
    case 'retrying':
      return {
        title: 'Trying the saved WiFi network…',
        detail:
          'If it does not connect, the setup network comes back' +
          (p.seconds > 0 ? ` in about ${seconds(p.seconds)}, with the same password.` : ' in a moment, with the same password.'),
      }
    default:
      return {
        title: 'Getting ready for setup…',
        detail:
          'The frame is starting its own WiFi network so you can set it up from your phone.' +
          (p.seconds > 0 ? ` This takes about ${seconds(p.seconds)} more.` : ' Almost there.'),
      }
  }
}

// While the setup WiFi is down (first start, a retry of the saved WiFi, or
// joining the network just entered), say what is happening rather than show
// instructions that cannot be followed right now.
function GettingReady({ state }: { state: SetupState }) {
  const { title, detail } = progressText(state)
  return (
    <>
      <Title order={1} fz={56}>Welcome to your photo frame</Title>
      <ErrorBanner message={state.lastError} />
      <Stack gap={36} align="center" mt={40}>
        <Loader size={120} color="blue" type="oval" />
        <Text fz={44} fw={700} ta="center">{title}</Text>
        <Text fz={32} c="dimmed" ta="center" maw={1100}>{detail}</Text>
      </Stack>
    </>
  )
}

function WifiInstructions({ state }: { state: SetupState }) {
  const { hotspot } = state
  if (!hotspot) return <GettingReady state={state} />
  return (
    <>
      <Title order={1} fz={56}>Welcome to your photo frame</Title>
      <ErrorBanner message={state.lastError} />
      <div style={{ display: 'flex', gap: 48, alignItems: 'center', flexWrap: 'wrap' }}>
        <Stack gap="lg" style={{ flex: 1, minWidth: 360 }}>
          <Text fz={32}>1. On your phone, join the WiFi network</Text>
          <Stack gap="xs" pl="lg">
            <Text fz={44} fw={700}>{hotspot.ssid}</Text>
            <Text fz={44} fw={700} ff="monospace">{hotspot.password}</Text>
          </Stack>
          <Text fz={32}>2. A setup page opens automatically (or open http://10.42.0.1)</Text>
          <Text fz={32}>3. Pick your home WiFi and enter its password</Text>
        </Stack>
        <Qr value={wifiQrPayload(hotspot.ssid, hotspot.password)} />
      </div>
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
      <Title order={1} fz={56}>You're all set</Title>
      <div style={{ display: 'flex', gap: 48, alignItems: 'center', flexWrap: 'wrap' }}>
        <Stack gap="lg" style={{ flex: 1, minWidth: 360 }}>
          {mdnsUrl && <Text fz={44} fw={700} ff="monospace">{mdnsUrl}</Text>}
          {lanUrl && <Text fz={36} ff="monospace">{lanUrl}</Text>}
          {tailnetUrl && <Text fz={36} ff="monospace">{tailnetUrl}</Text>}
          <Text fz={32}>Add photos from your phone: open this address while on the same WiFi.</Text>
          <Text fz={26} c="dimmed">Optional: you can turn on remote access there too (Remote Access).</Text>
        </Stack>
        {qrUrl && <Qr value={qrUrl} />}
      </div>
    </>
  )
}

export default function Setup({ state, screen, onDismiss }: SetupProps) {
  return (
    <Box
      onClick={screen === 'ready-card' ? onDismiss : undefined}
      style={{
        minHeight: '100vh',
        background: '#101113',
        color: '#f1f3f5',
        padding: '64px 80px',
        boxSizing: 'border-box',
      }}
    >
      <Stack gap={40}>
        {screen === 'wifi-instructions' && <WifiInstructions state={state} />}
        {screen === 'ready-card' && <ReadyCard state={state} onDismiss={onDismiss} />}
      </Stack>
    </Box>
  )
}
