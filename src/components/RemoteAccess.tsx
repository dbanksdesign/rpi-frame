import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, HStack, Spinner, Stack, Text } from '@var-ui/react';
import { QRCodeSVG } from 'qrcode.react';
import { fullWidth, settings } from './admin/admin.styles';

interface Status {
  loggedIn: boolean;
  hostname?: string;
  tailnetIp?: string;
}

const WAIT_POLL_MS = 4000;
const SHARE_HINT =
  'To give someone access: Tailscale admin console → Machines → this frame → Share.';

/**
 * Remote access (Tailscale), optional. Setting up the frame does not need it;
 * it lets the person who built the frame reach it from elsewhere once it is
 * shared with them.
 */
function RemoteAccess() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loginUrl, setLoginUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/remote-access');
      const next = (await res.json()) as Status;
      if (!mounted.current) return;
      setStatus(next);
      if (next.loggedIn) setLoginUrl(null);
    } catch {
      if (mounted.current) setStatus((prev) => prev ?? { loggedIn: false });
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  // While a sign-in link is open, watch for the sign-in to complete.
  useEffect(() => {
    if (!loginUrl) return;
    const timer = setInterval(refresh, WAIT_POLL_MS);
    return () => clearInterval(timer);
  }, [loginUrl, refresh]);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/remote-access/login', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!mounted.current) return;
      if (res.ok && data.url) setLoginUrl(data.url);
      else if (res.status === 409) await refresh();
      else setError(data.error ?? 'Couldn’t get a Tailscale sign-in link.');
    } catch {
      if (mounted.current)
        setError("Couldn't reach the frame. Check your phone is on the same WiFi, then try again.");
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <Card title="Remote access" description="Optional. Let someone you trust help from anywhere.">
      <Stack gap="md" aria-live="polite">
        {status === null ? (
          <HStack gap="xs" align="center">
            <Spinner size="sm" label="" />
            <Text size="sm" tone="secondary">
              Checking…
            </Text>
          </HStack>
        ) : status.loggedIn ? (
          <Alert tone="success" role="status" title="Connected to Tailscale">
            <Stack gap="xxs">
              {(status.hostname || status.tailnetIp) && (
                <Text as="span" size="sm" className={settings.mono}>
                  {[status.hostname, status.tailnetIp].filter(Boolean).join(' · ')}
                </Text>
              )}
              <Text as="span" size="sm" tone="secondary">
                {SHARE_HINT}
              </Text>
            </Stack>
          </Alert>
        ) : loginUrl ? (
          <Stack gap="sm">
            <Text size="sm">
              Remote access uses Tailscale, a free service. Sign in to finish (create an account if
              you don’t have one).
            </Text>
            <div className={settings.qrRow}>
              <div className={settings.qr}>
                <QRCodeSVG value={loginUrl} size={144} level="M" />
              </div>
              <div className={settings.qrActions}>
                <Button
                  size="lg"
                  tone="accent"
                  appearance="solid"
                  href={loginUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open the sign-in page
                </Button>
                <Text size="sm" tone="secondary">
                  Or scan the code with another device.
                </Text>
                <HStack gap="xs" align="center">
                  <Spinner size="sm" label="" />
                  <Text size="sm" tone="secondary">
                    Waiting for you to sign in…
                  </Text>
                </HStack>
              </div>
            </div>
            <Text size="sm" tone="secondary">
              Afterwards, share the frame: {SHARE_HINT.replace('To give someone access: ', '')}
            </Text>
          </Stack>
        ) : (
          <div>
            <Button
              className={fullWidth}
              size="lg"
              appearance="outline"
              loading={busy}
              onClick={() => void connect()}
            >
              Set up remote access
            </Button>
          </div>
        )}
        {error && (
          <Alert tone="danger" role="alert">
            {error}
          </Alert>
        )}
      </Stack>
    </Card>
  );
}

export default RemoteAccess;
