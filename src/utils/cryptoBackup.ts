import { SchoolDatabase } from '../types/school';

export interface EncryptedBackupEnvelope {
  format: 'HNM_ENCRYPTED_BACKUP';
  version: 1;
  saltBase64: string;
  ivBase64: string;
  cipherBase64: string;
  createdAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 120000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptDatabaseBackup(
  database: SchoolDatabase,
  passphrase: string
): Promise<EncryptedBackupEnvelope> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Passphrase must be at least 4 characters long.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(database));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext
  );
  return {
    format: 'HNM_ENCRYPTED_BACKUP',
    version: 1,
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    cipherBase64: bytesToBase64(new Uint8Array(cipherBuffer)),
    createdAt: new Date().toISOString(),
  };
}

export async function decryptDatabaseBackup(
  envelope: EncryptedBackupEnvelope,
  passphrase: string
): Promise<SchoolDatabase> {
  if (envelope?.format !== 'HNM_ENCRYPTED_BACKUP') {
    throw new Error('Not a valid encrypted HNM backup file.');
  }
  const salt = base64ToBytes(envelope.saltBase64);
  const iv = base64ToBytes(envelope.ivBase64);
  const cipherBytes = base64ToBytes(envelope.cipherBase64);
  const key = await deriveAesKey(passphrase, salt);
  try {
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipherBytes as BufferSource
    );
    const json = new TextDecoder().decode(plainBuffer);
    return JSON.parse(json) as SchoolDatabase;
  } catch {
    throw new Error('Incorrect backup passphrase or corrupted backup file.');
  }
}

export function isEncryptedEnvelope(obj: unknown): obj is EncryptedBackupEnvelope {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    (obj as Partial<EncryptedBackupEnvelope>).format === 'HNM_ENCRYPTED_BACKUP'
  );
}

/**
 * Strict allowlist HTML sanitizer for Document Studio (prevents script/event XSS
 * while keeping rich formatting, tables, alignment, and local image data URLs).
 */
const ALLOWED_TAGS = new Set([
  'div',
  'p',
  'br',
  'hr',
  'span',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'img',
  'blockquote',
]);

const ALLOWED_STYLE_PROPS = new Set([
  'text-align',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'color',
  'background-color',
  'margin',
  'margin-top',
  'margin-bottom',
  'padding',
  'width',
  'max-width',
  'height',
  'border',
  'border-collapse',
  'line-height',
]);

export function sanitizeDocumentHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  // Fast deterministic fallback when DOMParser is unavailable (e.g., Node unit tests)
  if (typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
      .replace(/<object[\s\S]*?<\/object>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        const tag = el.tagName.toLowerCase();
        if (!ALLOWED_TAGS.has(tag)) {
          if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object' || tag === 'embed') {
            el.remove();
          } else {
            // Unwrap disallowed formatting wrappers keeping safe inner text/nodes
            cleanNode(el);
            const frag = doc.createDocumentFragment();
            while (el.firstChild) frag.appendChild(el.firstChild);
            el.replaceWith(frag);
          }
          continue;
        }

        // Filter attributes strictly
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (tag === 'img' && (name === 'src' || name === 'alt')) {
            if (name === 'src') {
              const val = attr.value.trim();
              const safe =
                val.startsWith('data:image/') ||
                val.startsWith('/') ||
                val.startsWith('https://');
              if (!safe) {
                el.removeAttribute(attr.name);
              }
            }
            continue;
          }
          if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan')) {
            continue;
          }
          if (name === 'style') {
            const safeParts: string[] = [];
            for (const rule of attr.value.split(';')) {
              const colonIdx = rule.indexOf(':');
              if (colonIdx === -1) continue;
              const prop = rule.slice(0, colonIdx).trim().toLowerCase();
              const val = rule.slice(colonIdx + 1).trim();
              if (ALLOWED_STYLE_PROPS.has(prop) && !/expression|url\(/i.test(val)) {
                safeParts.push(`${prop}: ${val}`);
              }
            }
            if (safeParts.length > 0) {
              el.setAttribute('style', safeParts.join('; '));
            } else {
              el.removeAttribute('style');
            }
            continue;
          }
          el.removeAttribute(attr.name);
        }

        cleanNode(el);
      }
    }
  };

  cleanNode(doc.body);
  return doc.body.innerHTML;
}
