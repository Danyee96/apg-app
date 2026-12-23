'use strict';

const { createHash, verify } = require('node:crypto');
const { createWriteStream } = require('node:fs');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const releases = 'https://github.com/Danyee96/apg-app/releases';
const versionPattern = /^0\.0\.(0|[1-9]\d{0,7})$/;
const patch = version => versionPattern.test(version) ? Number(version.split('.')[2]) : -1;
const maximumSize = 512 * 1024 * 1024;

function readManifest(envelope, current, publicKey) {
  if (typeof envelope?.manifest !== 'string' || envelope.manifest.length > 4096 ||
      typeof envelope.signature !== 'string' || envelope.signature.length > 128 ||
      !verify(null, Buffer.from(envelope.manifest), publicKey, Buffer.from(envelope.signature, 'base64'))) {
    throw new Error('APG could not verify the update signature.');
  }
  const manifest = JSON.parse(envelope.manifest);
  if (manifest.channel !== 'windows-preview-x64' || patch(manifest.version) < 0 ||
      !/^[a-f0-9]{64}$/.test(manifest.sha256) || !Number.isSafeInteger(manifest.size) ||
      manifest.size < 1 || manifest.size > maximumSize) throw new Error('Invalid APG update information.');
  if (patch(current) < 0) throw new Error('Invalid installed APG version.');
  return patch(manifest.version) > patch(current) ? manifest : null;
}

async function checkUpdate(current, publicKey) {
  const response = await fetch(releases + '/latest/download/apg-windows.json', { signal: AbortSignal.timeout(15000), cache: 'no-store' });
  if (!response.ok || Number(response.headers.get('content-length')) > 8192) throw new Error('The APG update feed is unavailable.');
  return readManifest(await response.json(), current, publicKey);
}

async function downloadUpdate(update) {
  const directory = await mkdtemp(path.join(tmpdir(), 'apg-update-'));
  const name = `APG-Desktop-Preview-${update.version}-x64-Setup.exe`;
  const installer = path.join(directory, name);
  try {
    const response = await fetch(`${releases}/download/windows-preview-${update.version}/${name}`, { signal: AbortSignal.timeout(300000) });
    if (!response.ok || !response.body) throw new Error('The Windows update could not be downloaded.');
    const hash = createHash('sha256');
    let bytes = 0;
    await pipeline(Readable.fromWeb(response.body), new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > update.size) return callback(new Error('The update is larger than expected.'));
        hash.update(chunk);
        callback(null, chunk);
      }
    }), createWriteStream(installer, { flags: 'wx' }));
    if (bytes !== update.size || hash.digest('hex') !== update.sha256) throw new Error('The downloaded Windows update failed verification.');
    return { installer, directory };
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}

module.exports = { checkUpdate, downloadUpdate, readManifest };
