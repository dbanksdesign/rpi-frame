import { Alert, Button, Card, ColorModeToggle, Heading, Spinner, Switch, Text } from '@var-ui/react'
import { useDisplay } from '../../context/DisplayContext'
import RemoteAccess from '../RemoteAccess'
import ScreenOrientation from '../ScreenOrientation'
import UpdatePanel from '../UpdatePanel'
import { cx } from 'typestyles'
import { appearanceToggle, frameSlots, settings, switchRow, switchTarget, switchText } from './admin.styles'

function ScreenCard() {
  const { isOn, pending, error, setPower, clearError } = useDisplay()
  const known = isOn !== null
  const hint = !known
    ? 'Checking…'
    : pending
      ? isOn
        ? 'Turning off…'
        : 'Turning on…'
      : isOn
        ? 'Turn off at night, no unplugging.'
        : 'Off. Photos carry on when it’s back.'

  return (
    <Card title="TV screen" titleEnd={pending ? <Spinner size="sm" label="" /> : undefined}>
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
              <Button size="md" tone="danger" appearance="solid" onClick={() => void setPower(!(isOn ?? true))}>
                Try again
              </Button>
            </div>
          </Alert>
        )}
      </div>
    </Card>
  )
}

function AppearanceCard() {
  return (
    <Card title="Appearance" description="For this page only. The TV isn’t affected.">
      <ColorModeToggle
        appearance="iconsAndLabels"
        includeSystem
        size="lg"
        aria-label="Colour scheme"
        className={appearanceToggle}
      />
    </Card>
  )
}

export function FrameSection() {
  return (
    <>
      <Heading level={2} size="lg" id="frame-heading">
        Frame
      </Heading>
      <div className={frameSlots.screen}>
        <ScreenCard />
      </div>
      <div className={frameSlots.orientation}>
        <ScreenOrientation />
      </div>
      <div className={frameSlots.appearance}>
        <AppearanceCard />
      </div>
      <div className={frameSlots.update}>
        <UpdatePanel />
      </div>
      <div className={frameSlots.remote}>
        <RemoteAccess />
      </div>
    </>
  )
}
