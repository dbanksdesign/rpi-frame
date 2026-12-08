import { useEffect, useState } from 'react'
import { Alert, Card, HStack, Spinner, Text, ToggleGroup } from '@var-ui/react'
import { orientation, settings } from './admin/admin.styles'
import { api, errorMessage, jsonInit } from './admin/api'

// xrandr rotations (server/display/rotation.ts). The panel is natively landscape. Each choice
// shows the screen as it hangs: the thick edge is the panel's own bottom edge, so "left" (the
// panel turned clockwise) has it on the left.
const OPTIONS = [
  { value: 'normal', label: 'Landscape', turn: 0 },
  { value: 'left', label: 'Portrait', turn: 90 },
  { value: 'right', label: 'Portrait, flipped', turn: -90 },
  { value: 'inverted', label: 'Upside down', turn: 180 },
]

function ScreenShape({ turn }: { turn: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={orientation.glyph}
      style={{ transform: `rotate(${turn}deg)` }}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="7" width="26" height="18" rx="2" />
      <path d="M5 22.5h22" strokeWidth={3} />
    </svg>
  )
}

/** "Screen orientation" setting: rotates the frame's screen right away and keeps it across reboots. */
function ScreenOrientation() {
  const [rotation, setRotation] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ tone: 'danger' | 'warning'; text: string } | null>(null)

  useEffect(() => {
    let live = true
    api<{ rotation?: string }>('/api/display/rotation', undefined, '')
      .then((data) => live && setRotation(data.rotation ?? 'normal'))
      .catch(() => live && setRotation('normal'))
    return () => {
      live = false
    }
  }, [])

  const change = async (value: string | null) => {
    if (!value || value === rotation) return
    const previous = rotation
    setRotation(value)
    setSaving(true)
    setMessage(null)
    try {
      const data = await api<{ applied?: boolean }>(
        '/api/display/rotation',
        jsonInit('POST', { rotation: value }),
        'Couldn’t change the orientation.',
      )
      if (!data.applied) {
        setMessage({ tone: 'warning', text: 'Saved. The screen couldn’t turn right now; it will after the next restart.' })
      }
    } catch (err) {
      setRotation(previous)
      setMessage({ tone: 'danger', text: errorMessage(err, 'Couldn’t change the orientation.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      title="Screen orientation"
      titleEnd={saving ? <Spinner size="sm" label="Turning the screen" /> : undefined}
      description="Match how the frame hangs. Picture upside down? Pick the other one of that shape."
    >
      <div className={settings.fieldRow}>
        {rotation === null ? (
          <HStack gap="xs" align="center">
            <Spinner size="sm" label="" />
            <Text size="sm" tone="secondary">Checking…</Text>
          </HStack>
        ) : (
          <ToggleGroup
            aria-label="Screen orientation"
            required
            appearance="outline"
            size="lg"
            value={rotation}
            disabled={saving}
            onValueChange={(value) => void change(value)}
            className={orientation.group}
          >
            {OPTIONS.map((o) => (
              <ToggleGroup.Item key={o.value} value={o.value} className={orientation.item}>
                <ScreenShape turn={o.turn} />
                {o.label}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup>
        )}
        {message && (
          <Alert tone={message.tone} role={message.tone === 'danger' ? 'alert' : 'status'}>
            {message.text}
          </Alert>
        )}
      </div>
    </Card>
  )
}

export default ScreenOrientation
