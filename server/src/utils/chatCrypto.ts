import crypto from 'crypto';
import { ENV } from '../config/env.js';

const ENCRYPTED_TEXT_PREFIX = 'enc:v1:';
const ATTACHMENT_MAGIC = Buffer.from('FYPENC01', 'ascii');
const KEY_VERSION = 1;
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

let cachedKey: Buffer | null = null;

export function parseEncryptionKeyBuffer(rawKey?: string): Buffer | null {
  if (!rawKey || !rawKey.trim()) return null;
  const trimmed = rawKey.trim();

  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  try {
    const b64 = Buffer.from(trimmed, 'base64');
    if (b64.length === 32) {
      return b64;
    }
  } catch {
    return null;
  }

  return null;
}

const getChatEncryptionKey = (): Buffer => {
  if (cachedKey) return cachedKey;

  const parsed = parseEncryptionKeyBuffer(ENV.CHAT_ENCRYPTION_KEY);
  if (parsed) {
    cachedKey = parsed;
    return cachedKey;
  }

  if (ENV.NODE_ENV === 'production') {
    throw new Error('CHAT_ENCRYPTION_KEY must be a valid 32-byte hex or base64 key in production.');
  }

  // Deterministic development/test key derived from server secret when CHAT_ENCRYPTION_KEY is absent in tests
  cachedKey = crypto
    .createHash('sha256')
    .update(`smartuni-dev-chat:${ENV.JWT_ACCESS_SECRET}`)
    .digest();
  return cachedKey;
};

export const isEncryptedChatText = (value?: string | null): boolean => {
  return typeof value === 'string' && value.startsWith(ENCRYPTED_TEXT_PREFIX);
};

export const encryptChatText = (plaintext: string): string => {
  if (!plaintext) return '';
  const key = getChatEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_TEXT_PREFIX}${KEY_VERSION}:${iv.toString('base64')}:${authTag.toString(
    'base64'
  )}:${encrypted.toString('base64')}`;
};

export const decryptChatText = (stored?: string | null): string => {
  if (!stored) return '';
  if (!stored.startsWith(ENCRYPTED_TEXT_PREFIX)) {
    // Graceful fallback for legacy plaintext rows already in MongoDB
    return stored;
  }

  try {
    const rest = stored.slice(ENCRYPTED_TEXT_PREFIX.length);
    const parts = rest.split(':');
    if (parts.length !== 4) {
      return '[Unable to decrypt message]';
    }

    const [, ivB64, authTagB64, ciphertextB64] = parts;
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(authTagB64, 'base64');
    const ciphertext = Buffer.from(ciphertextB64, 'base64');

    if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
      return '[Unable to decrypt message]';
    }

    const key = getChatEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[Unable to decrypt message]';
  }
};

export const encryptAttachmentBuffer = (plainBuffer: Buffer): Buffer => {
  const key = getChatEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const versionByte = Buffer.from([KEY_VERSION]);

  return Buffer.concat([ATTACHMENT_MAGIC, versionByte, iv, authTag, ciphertext]);
};

export const decryptAttachmentBuffer = (storedBuffer: Buffer): Buffer => {
  const headerLength = ATTACHMENT_MAGIC.length + 1 + IV_LENGTH + AUTH_TAG_LENGTH;
  if (
    storedBuffer.length < headerLength ||
    !storedBuffer.subarray(0, ATTACHMENT_MAGIC.length).equals(ATTACHMENT_MAGIC)
  ) {
    // Graceful fallback for legacy unencrypted files on disk
    return storedBuffer;
  }

  let offset = ATTACHMENT_MAGIC.length;
  offset += 1; // keyVersion
  const iv = storedBuffer.subarray(offset, offset + IV_LENGTH);
  offset += IV_LENGTH;
  const authTag = storedBuffer.subarray(offset, offset + AUTH_TAG_LENGTH);
  offset += AUTH_TAG_LENGTH;
  const ciphertext = storedBuffer.subarray(offset);

  const key = getChatEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
};
