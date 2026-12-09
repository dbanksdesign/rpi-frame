import { useEffect, useState } from 'react';
import { Alert, Card, HStack, Spinner, Switch, Text, ToggleGroup } from '@var-ui/react';
import { cx } from 'typestyles';
import { orientation, settings, switchRow, switchTarget, switchText } from './admin/admin.styles';
import { joinRotation, splitRotation, type Shape } from './admin/rotation';
import { api, errorMessage, jsonInit } from './admin/api';

const SHAPES = [
  { value: 'landscape', label: 'Landscape' },
  { value: 'portrait', label: 'Portrait' },
] as const;

function ScreenShape({ shape }: { shape: Shape }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={orientation.glyph}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {shape === 'landscape' ? (
        <rect x="3" y="8" width="26" height="16" rx="2" />
      ) : (
        <rect x="8" y="3" width="16" height="26" rx="2" />
      )}
    </svg>
  );
}

/** "Screen orientation" setting: rotates the frame's screen right away and keeps it across reboots. */
function ScreenOrientation() {
  const [rotation, setRotation] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'danger' | 'warning'; text: string } | null>(null);
  const current = rotation === null ? null : splitRotation(rotation);

  useEffect(() => {
    let live = true;
    api<{ rotation?: string }>('/api/display/rotation', undefined, '')
      .then((data) => live && setRotation(data.rotation ?? 'normal'))
      .catch(() => live && setRotation('normal'));
    return () => {
      live = false;
    };
  }, []);

  const change = async (value: string | null) => {
    if (!value || value === rotation) return;
    const previous = rotation;
    setRotation(value);
    setSaving(true);
    setMessage(null);
    try {
      const data = await api<{ applied?: boolean }>(
        '/api/display/rotation',
        jsonInit('POST', { rotation: value }),
        'Couldn’t change the orientation.',
      );
      if (!data.applied) {
        setMessage({
          tone: 'warning',
          text: 'Saved. The screen couldn’t turn right now; it will after the next restart.',
        });
      }
    } catch (err) {
      setRotation(previous);
      setMessage({ tone: 'danger', text: errorMessage(err, 'Couldn’t change the orientation.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title="Screen orientation"
      titleEnd={saving ? <Spinner size="sm" label="Turning the screen" /> : undefined}
      description="How the frame hangs on the wall."
    >
      <div className={settings.fieldRow}>
        {current === null ? (
          <HStack gap="xs" align="center">
            <Spinner size="sm" label="" />
            <Text size="sm" tone="secondary">
              Checking…
            </Text>
          </HStack>
        ) : (
          <>
            <ToggleGroup
              aria-label="Frame shape"
              required
              appearance="outline"
              size="lg"
              value={current.shape}
              disabled={saving}
              onValueChange={(value) =>
                value && void change(joinRotation(value as Shape, current.flipped))
              }
              className={orientation.group}
            >
              {SHAPES.map((o) => (
                <ToggleGroup.Item key={o.value} value={o.value} className={orientation.item}>
                  <ScreenShape shape={o.value} />
                  {o.label}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup>
            <Switch
              size="lg"
              className={cx(switchTarget, switchRow)}
              checked={current.flipped}
              disabled={saving}
              onCheckedChange={(on) => void change(joinRotation(current.shape, on))}
            >
              <span className={switchText}>
                <Text as="span" weight="medium">
                  Flip upside down
                </Text>
                <Text as="span" size="sm" tone="secondary">
                  If the picture shows upside down.
                </Text>
              </span>
            </Switch>
          </>
        )}
        {message && (
          <Alert tone={message.tone} role={message.tone === 'danger' ? 'alert' : 'status'}>
            {message.text}
          </Alert>
        )}
      </div>
    </Card>
  );
}

export default ScreenOrientation;
