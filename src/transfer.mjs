// transfer.mjs - src/transfer.mjs - password-protected file for moving a Plaz setup to another computer
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';

const COST = { N: 2 ** 16, r: 8, p: 1 };
const derive = (password, salt) => promisify(scrypt)(password.normalize('NFC'), salt, 32, { ...COST, maxmem: 160 * 1024 * 1024 });
const HEADER = 'plaz-setup-v1';

export class TransferError extends Error {}

function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8) throw new TransferError('Use a password of at least 8 characters.');
  if (password.length > 512) throw new TransferError('That password is too long.');
}

export async function lockSetup(setup, password) {
  checkPassword(password);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', await derive(password, salt), iv);
  cipher.setAAD(Buffer.from(HEADER));
  const data = Buffer.concat([cipher.update(JSON.stringify(setup), 'utf8'), cipher.final()]);
  return JSON.stringify({ format: HEADER, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') }, null, 2) + '\n';
}

export async function unlockSetup(text, password) {
  let file;
  try {
    file = JSON.parse(String(text).replace(/^\uFEFF/, ''));
  } catch {}
  if (file?.format !== HEADER) throw new TransferError('This is not a Plaz setup file.');
  checkPassword(password);
  const [salt, iv, tag, data] = ['salt', 'iv', 'tag', 'data'].map((k) => Buffer.from(String(file[k] || ''), 'base64'));
  if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16) throw new TransferError('This setup file is damaged.');
  const key = await derive(password, salt);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    decipher.setAAD(Buffer.from(HEADER));
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8'));
  } catch {
    throw new TransferError('Wrong password, or the file is damaged.');
  }
}
