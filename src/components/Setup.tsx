import { useEffect } from 'react';
import { cx } from 'typestyles';
import { QRCodeSVG } from 'qrcode.react';
import type { SetupState } from '../setup/types';
import type { Screen } from '../setup/screenFor';
import { wifiQrPayload } from '../setup/wifiQr';
import { adminUrl } from '../setup/adminUrl';
import { setup as s } from './frame.styles';

const READY_CARD_MS = 60_000;

interface SetupProps {
  state: SetupState;
  screen: Exclude<Screen, 'slideshow'>;
  onDismiss: () => void;
}

function Qr({ value }: { value: string }) {
  return (
    <div className={s.qr}>
      <QRCodeSVG value={value} size={260} level="M" />
    </div>
  );
}

function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className={s.error} role="alert">
      <p className={s.errorTitle}>Something went wrong</p>
      <p className={s.errorText}>{message}</p>
    </div>
  );
}

const seconds = (n: number) => `${n} second${n === 1 ? '' : 's'}`;

/** What the frame is doing while its setup WiFi is down (state.progress). */
function progressText(state: SetupState): { title: string; detail: string } {
  const p = state.progress ?? { step: 'starting', seconds: 0 };
  switch (p.step) {
    case 'joining':
      return {
        title: p.network ? `Joining “${p.network}”…` : 'Joining your WiFi…',
        detail:
          'This screen shows the result. If it does not work, the setup network comes back' +
          (p.seconds > 0 ? ` within about ${seconds(p.seconds)}.` : ' in a moment.'),
      };
    case 'retrying':
      return {
        title: 'Trying the saved WiFi network…',
        detail:
          'If it does not connect, the setup network comes back' +
          (p.seconds > 0
            ? ` in about ${seconds(p.seconds)}, with the same password.`
            : ' in a moment, with the same password.'),
      };
    default:
      return {
        title: 'Getting ready for setup…',
        detail:
          'The frame is starting its own WiFi network so you can set it up from your phone.' +
          (p.seconds > 0 ? ` This takes about ${seconds(p.seconds)} more.` : ' Almost there.'),
      };
  }
}

// While the setup WiFi is down (first start, a retry of the saved WiFi, or
// joining the network just entered), say what is happening rather than show
// instructions that cannot be followed right now.
function GettingReady({ state }: { state: SetupState }) {
  const { title, detail } = progressText(state);
  return (
    <>
      <h1 className={s.title}>Welcome to your photo frame</h1>
      <ErrorBanner message={state.lastError} />
      <div className={s.progress} role="status">
        <span className={s.spinner} aria-hidden="true" />
        <p className={cx(s.text, s.size44, s.bold, s.center)}>{title}</p>
        <p className={cx(s.text, s.size32, s.dimmed, s.center, s.measure)}>{detail}</p>
      </div>
    </>
  );
}

function WifiInstructions({ state }: { state: SetupState }) {
  const { hotspot } = state;
  if (!hotspot) return <GettingReady state={state} />;
  return (
    <>
      <h1 className={s.title}>Welcome to your photo frame</h1>
      <ErrorBanner message={state.lastError} />
      <div className={s.row}>
        <div className={s.column}>
          <p className={cx(s.text, s.size32)}>1. On your phone, join the WiFi network</p>
          <div className={s.credentials}>
            <p className={cx(s.text, s.size44, s.bold)}>{hotspot.ssid}</p>
            <p className={cx(s.text, s.size44, s.bold, s.mono)}>{hotspot.password}</p>
          </div>
          <p className={cx(s.text, s.size32)}>
            2. A setup page opens automatically (or open http://10.42.0.1)
          </p>
          <p className={cx(s.text, s.size32)}>3. Pick your home WiFi and enter its password</p>
        </div>
        <Qr value={wifiQrPayload(hotspot.ssid, hotspot.password)} />
      </div>
    </>
  );
}

function ReadyCard({ state, onDismiss }: { state: SetupState; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, READY_CARD_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDismiss]);

  const mdnsUrl = adminUrl(state.addresses, 'mdns');
  const lanUrl = adminUrl(state.addresses, 'lan');
  const tailnetUrl = adminUrl(state.addresses, 'tailnet');
  const qrUrl = lanUrl ?? mdnsUrl;
  return (
    <>
      <h1 className={s.title}>You're all set</h1>
      <div className={s.row}>
        <div className={s.column}>
          {mdnsUrl && <p className={cx(s.text, s.size44, s.bold, s.mono)}>{mdnsUrl}</p>}
          {lanUrl && <p className={cx(s.text, s.size36, s.mono)}>{lanUrl}</p>}
          {tailnetUrl && <p className={cx(s.text, s.size36, s.mono)}>{tailnetUrl}</p>}
          <p className={cx(s.text, s.size32)}>
            Add photos from your phone: open this address while on the same WiFi.
          </p>
          <p className={cx(s.text, s.size26, s.dimmed)}>
            Optional: you can turn on remote access there too (Remote Access).
          </p>
        </div>
        {qrUrl && <Qr value={qrUrl} />}
      </div>
    </>
  );
}

export default function Setup({ state, screen, onDismiss }: SetupProps) {
  return (
    <div className={s.root} onClick={screen === 'ready-card' ? onDismiss : undefined}>
      {screen === 'wifi-instructions' && <WifiInstructions state={state} />}
      {screen === 'ready-card' && <ReadyCard state={state} onDismiss={onDismiss} />}
    </div>
  );
}
