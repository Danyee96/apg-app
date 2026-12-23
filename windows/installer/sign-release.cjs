'use strict';

const { createHash, sign, verify } = require('node:crypto');
const { createReadStream } = require('node:fs');
const { readFile, stat, writeFile } = require('node:fs/promises');
const path = require('node:path');

async function main() {
  const [installer, version] = process.argv.slice(2);
  if (!installer || !/^0\.0\.[1-9]\d{0,7}$/.test(version) || !process.env.APG_WINDOWS_UPDATE_SIGNING_KEY) {
    throw new Error('The installer, release version and signing key are required.');
  }
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(installer)) hash.update(chunk);
  const manifest = JSON.stringify({ channel:'windows-preview-x64', version, sha256:hash.digest('hex'), size:(await stat(installer)).size });
  const signature = sign(null, Buffer.from(manifest), process.env.APG_WINDOWS_UPDATE_SIGNING_KEY);
  const publicKey = await readFile(path.join(__dirname, 'update-public.pem'));
  if (!verify(null, Buffer.from(manifest), publicKey, signature)) throw new Error('Release signing key does not match the app.');
  await writeFile(path.join(path.dirname(installer), 'apg-windows.json'), JSON.stringify({ manifest, signature:signature.toString('base64') }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
