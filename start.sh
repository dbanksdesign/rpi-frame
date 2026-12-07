#!/bin/bash

# Wait for desktop to fully load
sleep 5

# Screen rotation chosen on the admin page (saved by the server in
# <data>/data/display.json as {"rotation": "normal|left|right|inverted"}).
# Applied before Chromium starts so it opens at the right size.
ROTATION_FILE="${FRAME_DATA_DIR:-/data}/data/display.json"
ROTATION="$(grep -o '"rotation"[[:space:]]*:[[:space:]]*"[a-z]*"' "$ROTATION_FILE" 2> /dev/null \
  | grep -oE '"(normal|left|right|inverted)"$' | tr -d '"' | head -n 1)"
if [ -n "$ROTATION" ]; then
  OUTPUT="$(DISPLAY=:0 xrandr --query 2> /dev/null | awk '$2 == "connected" { print $1; exit }')"
  if [ -n "$OUTPUT" ]; then
    DISPLAY=:0 xrandr --output "$OUTPUT" --rotate "$ROTATION" || echo "xrandr could not rotate $OUTPUT to $ROTATION"
  fi
fi

# Disable screen blanking
DISPLAY=:0 xset s off          # Disable screensaver
DISPLAY=:0 xset +dpms          # ENABLE DPMS (instead of -dpms)
DISPLAY=:0 xset s noblank      # Prevent automatic blanking
DISPLAY=:0 xset dpms 0 0 0     # Set all DPMS timeouts to 0 (never auto-trigger)

# Hide cursor after 0.1 seconds of inactivity
DISPLAY=:0 unclutter -idle 0.1 -root &

# Wait for server to be ready and actually responding
echo "Waiting for photo frame server..."
until curl -f http://localhost:3000 > /dev/null 2>&1; do
    echo "Server not ready yet, waiting..."
    sleep 3
done

echo "Server is ready! Waiting 5 more seconds..."
sleep 5

# Raspberry Pi OS trixie installs /usr/bin/chromium; bookworm also had chromium-browser.
CHROMIUM="$(command -v chromium || command -v chromium-browser || echo chromium)"

# Launch browser in kiosk mode and restart it if it exits (crash, OOM kill, ...).
while true; do
  # If a Chromium is already running (e.g. started elsewhere), don't pile on
  while pgrep -x chromium > /dev/null; do sleep 10; done

  DISPLAY=:0 "$CHROMIUM" \
    --kiosk \
    --start-fullscreen \
    --app=http://localhost:3000/slideshow \
    --noerrdialogs \
    --disable-infobars \
    --no-first-run \
    --disable-translate \
    --disable-session-crashed-bubble \
    --disable-component-update \
    --check-for-update-interval=31536000 \
    --disable-features=TranslateUI \
    --disable-restore-session-state \
    --password-store=basic \
    --incognito
  echo "Chromium exited ($?), restarting in 5s..."
  sleep 5
done
