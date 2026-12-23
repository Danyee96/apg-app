'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, sign } = require('node:crypto');
const { readManifest } = require('./updater.cjs');

test('Windows updates require a signed manifest for a newer version', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const release = { channel:'windows-preview-x64', version:'0.0.102', sha256:'a'.repeat(64), size:1234 };
  const manifest = JSON.stringify(release);
  const envelope = { manifest, signature: sign(null, Buffer.from(manifest), privateKey).toString('base64') };
  assert.deepEqual(readManifest(envelope, '0.0.101', publicKey), release);
  assert.equal(readManifest(envelope, '0.0.102', publicKey), null);
  assert.equal(readManifest(envelope, '0.0.103', publicKey), null);
  assert.throws(() => readManifest({ ...envelope, manifest:manifest.replace('1234','1235') }, '0.0.101', publicKey), /signature/);
  const otherKey = generateKeyPairSync('ed25519').publicKey;
  assert.throws(() => readManifest(envelope, '0.0.101', otherKey), /signature/);
});
