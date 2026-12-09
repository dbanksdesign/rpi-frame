import { Alert, Button, Card, Heading, Spinner, Switch, Text } from '@var-ui/react';
import { useDisplay } from '../../../context/DisplayContext';
import RemoteAccess from '../../RemoteAccess';
import ScreenOrientation from '../../ScreenOrientation';
import UpdatePanel from '../../UpdatePanel';
import { cx } from 'typestyles';
import { page, settings, switchRow, switchTarget, switchText } from '../admin.styles';

function ScreenCard() {
  const { isOn, pending, error, setPower, clearError } = useDisplay();
  const known = isOn !== null;
  const hint = !known
    ? 'Checking…'
    : pending
      ? isOn
        ? 'Turning off…'
        : 'Turning on…'
      : isOn
        ? 'Turn off at night, no unplugging.'
        : 'Off. Photos carry on when it’s back.';

  return (
    <Card title="Power" titleEnd={pending ? <Spinner size="sm" label="" /> : undefined}>
      <div className={settings.fieldRow}>
        <Switch
          size="lg"
          className={cx(switchTarget, switchRow)}
          checked={isOn ?? false}
          disabled={!known || pending}
          onCheckedChange={(on) => void setPower(on)}
        >
          <span className={switchText}>
            <Text as="span" weight="medium">
              Screen on
            </Text>
            <Text as="span" size="sm" tone="secondary" aria-live="polite">
              {hint}
            </Text>
          </span>
        </Switch>
        {error && (
          <Alert tone="danger" role="alert" title="Screen didn’t change">
            {error}
            <div className={settings.dialogActions}>
              <Button size="md" appearance="outline" onClick={clearError}>
                Dismiss
              </Button>
              <Button
                size="md"
                tone="danger"
                appearance="solid"
                onClick={() => void setPower(!(isOn ?? true))}
              >
                Try again
              </Button>
            </div>
          </Alert>
        )}
      </div>
    </Card>
  );
}

/** The frame itself: power, how it hangs, software updates and remote access. */
function FramePage() {
  return (
    <section className={cx(page.panel, page.narrow)} aria-labelledby="frame-heading">
      <Heading level={2} size="lg" id="frame-heading">
        Frame
      </Heading>
      <ScreenCard />
      <ScreenOrientation />
      <UpdatePanel />
      <RemoteAccess />
    </section>
  );
}

export default FramePage;
