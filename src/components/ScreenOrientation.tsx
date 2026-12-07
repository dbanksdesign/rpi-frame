import { useEffect, useState } from 'react'
import { Box, Group, Loader, Select, Text } from '@mantine/core'
import { IconRotateClockwise } from '@tabler/icons-react'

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
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/display/rotation')
      .then((r) => r.json())
      .then((data) => setRotation(data.rotation ?? 'normal'))
      .catch(() => setRotation('normal'))
  }, [])

  const change = async (value: string | null) => {
    if (!value || value === rotation) return
    const previous = rotation
    setRotation(value)
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch('/api/display/rotation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotation: value }),
      })
      const data = await res.json()
      if (!res.ok) {
        setRotation(previous)
        setMessage(data.error ?? 'Could not change the orientation.')
      } else if (!data.applied) {
        setMessage('Saved. The screen could not be rotated right now; it will be at the next restart.')
      }
    } catch {
      setRotation(previous)
      setMessage('Could not reach the frame.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box>
      <Text size="sm" fw={500} mb="xs">Screen Orientation</Text>
      <Text size="xs" c="dimmed" mb="sm">
        How the frame hangs. The screen turns right away; if the picture ends up upside down,
        pick the other option of the same shape.
      </Text>
      <Group gap="md" align="center">
        <Select
          value={rotation}
          onChange={change}
          data={OPTIONS}
          disabled={rotation === null || saving}
          allowDeselect={false}
          leftSection={<IconRotateClockwise size={18} />}
          style={{ flex: 1, maxWidth: 320 }}
        />
        {saving && <Loader size="sm" />}
      </Group>
      {message && (
        <Text size="xs" c="orange" mt="xs">
          {message}
        </Text>
      )}
    </Box>
  )
}

export default ScreenOrientation
