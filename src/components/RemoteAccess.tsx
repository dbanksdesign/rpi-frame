import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import { IconWorld } from '@tabler/icons-react'
import { QRCodeSVG } from 'qrcode.react'

interface Status {
  loggedIn: boolean
  hostname?: string
  tailnetIp?: string
}

const WAIT_POLL_MS = 4000

/**
 * Remote access (Tailscale), optional. Setting up the frame does not need it;
 * it lets the person who built the frame reach it from elsewhere once it is
 * shared with them.
 */
function RemoteAccess() {
  const [status, setStatus] = useState<Status | null>(null)
  const [loginUrl, setLoginUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/remote-access')
      const next = (await res.json()) as Status
      if (!mounted.current) return
      setStatus(next)
      if (next.loggedIn) setLoginUrl(null)
    } catch {
      if (mounted.current) setStatus((prev) => prev ?? { loggedIn: false })
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    refresh()
    return () => {
      mounted.current = false
    }
  }, [refresh])

  // While a sign-in link is open, watch for the sign-in to complete.
  useEffect(() => {
    if (!loginUrl) return
    const timer = setInterval(refresh, WAIT_POLL_MS)
    return () => clearInterval(timer)
  }, [loginUrl, refresh])

  const connect = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/remote-access/login', { method: 'POST' })
      const data = await res.json()
      if (res.ok && data.url) setLoginUrl(data.url)
      else if (res.status === 409) await refresh()
      else setError(data.error ?? 'Could not get a Tailscale sign-in link.')
    } catch {
      setError('Could not reach the frame.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Paper shadow="sm" p="md" mb="xl" withBorder>
      <Group gap="xs" mb="xs">
        <IconWorld size={20} />
        <Title order={3}>Remote Access</Title>
      </Group>
      <Text size="sm" c="dimmed" mb="md">
        Optional. Connects the frame to Tailscale so someone you share it with can help from
        anywhere (add photos, update it). The frame works without it.
      </Text>

      {status === null ? (
        <Loader size="sm" />
      ) : status.loggedIn ? (
        <Stack gap="xs">
          <Text fw={500} c="green">Connected to Tailscale</Text>
          {(status.hostname || status.tailnetIp) && (
            <Text size="sm" ff="monospace">
              {[status.hostname, status.tailnetIp].filter(Boolean).join(' · ')}
            </Text>
          )}
          <Text size="sm" c="dimmed">
            To give someone access: Tailscale admin console → Machines → this frame → Share.
          </Text>
        </Stack>
      ) : loginUrl ? (
        <Stack gap="sm">
          <Text>Sign in to Tailscale to finish (create a free account if you do not have one):</Text>
          <Group align="flex-start" gap="lg">
            <Box p="xs" style={{ background: '#fff', borderRadius: 8, lineHeight: 0 }}>
              <QRCodeSVG value={loginUrl} size={160} level="M" />
            </Box>
            <Stack gap="xs" style={{ flex: 1, minWidth: 220 }}>
              <Button component="a" href={loginUrl} target="_blank" rel="noopener noreferrer">
                Open the sign-in page
              </Button>
              <Text size="xs" c="dimmed">Or scan the code with another device.</Text>
              <Group gap="xs">
                <Loader size="xs" />
                <Text size="sm" c="dimmed">Waiting for you to sign in…</Text>
              </Group>
            </Stack>
          </Group>
          <Text size="sm" c="dimmed">
            Afterwards, share the frame: Tailscale admin console → Machines → this frame → Share.
          </Text>
        </Stack>
      ) : (
        <Button variant="light" onClick={connect} loading={busy} leftSection={<IconWorld size={18} />}>
          Connect to Tailscale
        </Button>
      )}

      {error && (
        <Alert color="red" mt="md">
          {error}
        </Alert>
      )}
    </Paper>
  )
}

export default RemoteAccess
