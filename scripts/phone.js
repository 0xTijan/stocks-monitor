// Shows the address for opening the app on a phone, with a QR code to scan. Run by start.sh, and used by the backend for Settings.
const os = require('os');
const QRCode = require('qrcode');

// Docker, virtual machines and the like have addresses that a phone cannot reach
const VIRTUAL = /^(lo|docker|br-|bridge|veth|virbr|vbox|vmnet|utun|awdl|llw)|virtual|wsl/i;
const HOME = /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./;
const TAILSCALE = /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./;

/** The address on the Wi-Fi, and the one of Tailscale; null when there is none */
const phoneUrls = () => {
  const addresses = Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
    list.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, ip: a.address })));
  const away = addresses.find((a) => TAILSCALE.test(a.ip));
  const real = addresses.filter((a) => !VIRTUAL.test(a.name) && a !== away);
  const home = real.find((a) => HOME.test(a.ip)) ?? real[0] ?? away;
  const url = (a) => (a ? `http://${a.ip}:3000` : null);
  return { home: url(home), away: away && away !== home ? url(away) : null };
};

/** For the website: the same addresses, each with its code as an SVG */
const phoneCodes = async () => {
  const { home, away } = phoneUrls();
  const withCode = async (url) => url && { url, svg: await QRCode.toString(url, { type: 'svg', margin: 2 }) };
  return { home: await withCode(home), away: await withCode(away) };
};

const main = async () => {
  const { home, away } = phoneUrls();
  if (!home) {
    console.log('\nTo use the app on your phone, connect this computer to your Wi-Fi and start it again.\n');
    return;
  }

  const code = await QRCode.toString(home, { type: 'terminal', small: true });
  console.log(`\nOn your phone (same Wi-Fi), scan this or type ${home}\n\n${code}`);
  if (away) console.log(`Away from home, with Tailscale: ${away}\n`);
};

module.exports = { phoneCodes };
if (require.main === module) main();
