import express from 'express';
import type { SetupService } from './setupService';
import { isSetupActive, parseWifiRequest, SETUP_INACTIVE } from './wifiRequest';

const GATEWAY_URL = 'http://10.42.0.1/';
const GATEWAY_HOST = new URL(GATEWAY_URL).hostname;

/** The request's Host header names the gateway (any :port, any case). */
function isGatewayHost(req: express.Request): boolean {
  const host = req.headers.host;
  return typeof host === 'string' && host.replace(/:\d*$/, '').toLowerCase() === GATEWAY_HOST;
}

// SSIDs are attacker-controlled: the page only ever inserts them via DOM
// properties (textContent / option.value), never as HTML.
const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Slate Frame WiFi setup</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; background: #111; color: #eee; }
  main { max-width: 420px; margin: 0 auto; }
  label { display: block; margin: 16px 0 6px; }
  select, input, button { width: 100%; box-sizing: border-box; padding: 12px; font-size: 16px; border-radius: 8px; border: 1px solid #444; background: #222; color: #eee; }
  button { background: #3b82f6; border: 0; margin-top: 20px; }
  .check { display: flex; gap: 8px; align-items: center; }
  .check input { width: auto; }
  .hint { color: #999; font-size: 14px; margin: 6px 0 0; }
  #done { display: none; }
  #netbox { display: none; }
</style>
</head>
<body>
<main>
  <h1>Connect your frame to WiFi</h1>
  <form id="form">
    <div id="netbox">
      <label for="net">Network</label>
      <select id="net"></select>
      <p class="hint">Not in the list? Type its name below.</p>
    </div>
    <label for="ssid" id="ssidlabel">Network name</label>
    <input id="ssid" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" maxlength="32">
    <label for="pw">Password</label>
    <input id="pw" type="password" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" maxlength="63">
    <label class="check"><input id="showpw" type="checkbox"> Show password</label>
    <label class="check"><input id="hidden" type="checkbox"> Hidden network</label>
    <button type="submit">Connect</button>
  </form>
  <p id="done">Reconnect your phone to your home WiFi — the frame's screen will tell you if it worked.</p>
</main>
<script>
(function () {
  var net = document.getElementById('net');
  var ssid = document.getElementById('ssid');
  var pw = document.getElementById('pw');
  // Long WiFi passwords are easy to mistype on a phone: let people check it.
  document.getElementById('showpw').addEventListener('change', function (e) {
    pw.type = e.target.checked ? 'text' : 'password';
  });
  // The list comes from a scan made before the setup network started. Show it
  // only when it has something in it; the typed name always works.
  fetch('/networks').then(function (r) { return r.json(); }).then(function (list) {
    if (!list || !list.length) return;
    var first = document.createElement('option');
    first.value = '';
    first.textContent = 'Choose your WiFi…';
    net.appendChild(first);
    list.forEach(function (n) {
      var o = document.createElement('option');
      o.value = n.ssid;
      o.textContent = n.ssid + (n.secured ? '' : ' (open)');
      net.appendChild(o);
    });
    document.getElementById('netbox').style.display = 'block';
    document.getElementById('ssidlabel').textContent = 'Or type a network name';
  }).catch(function () {});
  document.getElementById('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = ssid.value || net.value;
    if (!name) return;
    fetch('/wifi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ssid: name, password: pw.value || null, hidden: document.getElementById('hidden').checked })
    }).catch(function () {});
    document.getElementById('form').style.display = 'none';
    document.getElementById('done').style.display = 'block';
  });
})();
</script>
</body>
</html>`;

/**
 * Captive-portal middleware for the port-80 app. Inert (calls next()) unless the
 * setup hotspot is up; while it is up it serves the setup page, GET /networks and
 * POST /wifi, and redirects probe URLs and everything else to the gateway.
 */
export function createPortalMiddleware(service: SetupService): express.Router {
  const router = express.Router();

  router.use((_req, _res, next) => {
    if (!service.isHotspotUp()) return next('router');
    next();
  });

  // A person is using the setup page (not a captive-portal probe): postpone the
  // service's hotspot retry. Only these three routes count; probes that a phone
  // keeps sending while connected must not hold the retry back forever.
  const noteActivity: express.RequestHandler = (_req, _res, next) => {
    service.notePortalActivity();
    next();
  };
  // The page itself counts only on the gateway address, where the redirect sends
  // a person: captive DNS resolves every name to the frame, so background apps
  // can ask for / under any Host. The page is still served for every Host.
  const notePageActivity: express.RequestHandler = (req, _res, next) => {
    if (isGatewayHost(req)) service.notePortalActivity();
    next();
  };

  router.get('/', notePageActivity, (_req, res) => {
    res.type('html').send(PAGE);
  });

  // Same guard as the /api/setup router (the gate above normally implies it).
  const setupOnly: express.RequestHandler = (_req, res, next) => {
    if (isSetupActive(service)) return next();
    res.status(409).json(SETUP_INACTIVE);
  };

  router.get('/networks', noteActivity, setupOnly, async (_req, res) => {
    res.json(await service.scanNetworks());
  });

  router.post('/wifi', noteActivity, setupOnly, express.json({ limit: '4kb' }), (req, res) => {
    const parsed = parseWifiRequest(req.body);
    if (!parsed) {
      res.status(400).json({ error: 'Invalid WiFi details' });
      return;
    }
    res.status(202).json({ accepted: true });
    service.submitWifi(parsed.ssid, parsed.password, parsed.hidden).catch(() => {
      console.error('[portal] wifi submit failed');
    });
  });

  // Captive-portal probes and anything else: send the client to the setup page.
  router.use((_req, res) => {
    res.redirect(302, GATEWAY_URL);
  });

  // Never let Express log a body-parse error (it may quote the typed password).
  router.use(
    (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
      if (!err) return next();
      console.error('[portal] rejected a malformed request body');
      res.status(400).json({ error: 'Invalid request' });
    },
  );

  return router;
}
