import { useEffect, useState } from 'react';
import { Banner, Button, Spinner } from '@var-ui/react';
import { useWebSocket } from '../../context/WebSocketContext';
import { connection } from './admin.styles';

const GIVE_UP_MS = 15_000;

/** Slim, non-blocking notice while the live connection is down. The page keeps its last state. */
export function ConnectionBanner() {
  const { status, hasData, disconnectedSince, reconnect } = useWebSocket();
  const [now, setNow] = useState(() => Date.now());
  const [mountedAt] = useState(() => Date.now());
  const down = status !== 'open';

  useEffect(() => {
    if (!down) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [down]);

  if (!down) return null;
  const since = disconnectedSince ?? mountedAt;
  const stuck = now - since > GIVE_UP_MS;

  if (!stuck && !hasData) return null; // first load: the skeleton grid says enough

  return (
    <div className={connection.banner}>
      {stuck ? (
        <Banner
          tone="danger"
          role="alert"
          title="Can’t reach the frame"
          actions={
            <Button size="md" appearance="outline" onClick={reconnect}>
              Try again
            </Button>
          }
        >
          Check it’s switched on and your phone is on the same WiFi.
        </Banner>
      ) : (
        <Banner tone="warning" role="status" icon={<Spinner size="sm" tone="warning" label="" />}>
          Reconnecting to the frame… Changes may not reach it until it’s back.
        </Banner>
      )}
    </div>
  );
}
