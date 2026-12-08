import { useEffect, useState } from 'react'
import { Alert, Card, HStack, Select, Spinner } from '@var-ui/react'
import { fullWidth, settings } from './admin/admin.styles'
import { api, errorMessage, jsonInit } from './admin/api'

// xrandr rotations (server/display/rotation.ts). The panel is natively landscape.
const OPTIONS = [
  { value: 'normal', label: 'Landscape' },
  { value: 'left', label: 'Portrait' },
  { value: 'right', label: 'Portrait (turned the other way)' },
  { value: 'inverted', label: 'Landscape (upside down)' },
]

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
      description="How the frame hangs. The screen turns right away; if the picture ends up upside down, pick the other option of the same shape."
    >
      <div className={settings.fieldRow}>
        <HStack gap="sm" align="center">
          <Select
            className={fullWidth}
            size="lg"
            aria-label="Screen orientation"
            value={rotation}
            onValueChange={(value) => void change(typeof value === 'string' ? value : null)}
            options={OPTIONS}
            disabled={rotation === null || saving}
            placeholder="Checking…"
          />
          {saving && <Spinner size="sm" label="Turning the screen" />}
        </HStack>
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
