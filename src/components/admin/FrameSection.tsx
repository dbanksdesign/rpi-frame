import { Alert, Button, Card, ColorModeToggle, Heading, Spinner, Switch, Text } from '@var-ui/react'
import { useDisplay } from '../../context/DisplayContext'
import RemoteAccess from '../RemoteAccess'
import ScreenOrientation from '../ScreenOrientation'
import UpdatePanel from '../UpdatePanel'
import { settings, sheet, switchTarget } from './admin.styles'

function ScreenCard() {
  const { isOn, pending, error, setPower, clearError } = useDisplay()
  const known = isOn !== null
  const state = !known ? 'Checking…' : pending ? (isOn ? 'Turning off…' : 'Turning on…') : isOn ? 'On' : 'Off'

  return (
    <Card title="TV screen" description="Turn the screen off at night without unplugging the frame.">
      <div className={settings.fieldRow}>
        <div className={sheet.row}>
          <Switch
            size="lg"
            className={switchTarget}
            checked={isOn ?? false}
            disabled={!known || pending}
            onCheckedChange={(on) => void setPower(on)}
            aria-describedby="screen-state"
          >
            Screen power
          </Switch>
          <span id="screen-state" aria-live="polite">
            <Text as="span" size="sm" tone={isOn === false ? 'secondary' : 'primary'} weight="medium">
              {pending && <Spinner size="sm" label="" />} {state}
            </Text>
          </span>
        </div>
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
    <Card title="Appearance" description="How this page looks on your phone. The TV isn’t affected.">
      <ColorModeToggle appearance="iconsAndLabels" includeSystem size="lg" aria-label="Colour scheme" />
    </Card>
  )
}

export function FrameSection() {
  return (
    <>
      <Heading level={2} size="lg" id="frame-heading">
        Frame
      </Heading>
      <ScreenCard />
      <ScreenOrientation />
      <UpdatePanel />
      <RemoteAccess />
      <AppearanceCard />
    </>
  )
}
