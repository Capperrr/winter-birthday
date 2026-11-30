// Store the encrypted deployment inputs outside the website and Git checkout.
const { createCipheriv, createHash, randomBytes } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node seal-recording.cjs INPUT.m4a PRIVATE_OUTPUT_DIRECTORY');
mkdirSync(output, { recursive: true, mode: 0o700 });
const key = randomBytes(32);
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const ciphertext = Buffer.concat([cipher.update(readFileSync(input)), cipher.final()]);
const options = { mode: 0o600, flag: 'wx' };
writeFileSync(join(output, 'gwen-voice.enc'), Buffer.concat([iv, cipher.getAuthTag(), ciphertext]), options);
writeFileSync(join(output, 'digest.bin'), createHash('sha256').update(key).digest(), options);
writeFileSync(join(output, 'share-key.txt'), key.toString('base64url'), options);
