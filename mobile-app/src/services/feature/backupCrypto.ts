/**
 * Cifrado autenticado puro en TypeScript (zero-dependency) para respaldos KMRG.
 * Compatible con React Native (Hermes/JSC) y Node.js sin requerir módulos nativos.
 *
 * Esquema `KMRG_ENC_V1`:
 * - Derivación de claves: PBKDF2-HMAC-SHA256 (10,000 iteraciones) con salt aleatorio de 16 bytes.
 *   Deriva 64 bytes: 32 bytes para cifrado (encKey) + 32 bytes para autenticación (macKey).
 * - Cifrado: Flujo CTR basado en HMAC-SHA256(encKey, nonce || counter_be32) XOR plaintext (UTF-8).
 * - Integridad (Encrypt-then-MAC): HMAC-SHA256(macKey, version || salt || nonce || ciphertext).
 * - Comparación de MAC en tiempo constante.
 */

export interface EncryptedBackupEnvelope {
  format: 'KMRG_ENC_V1';
  salt: string; // hex (16 bytes)
  nonce: string; // hex (16 bytes)
  iterations: number;
  ciphertext: string; // base64
  mac: string; // hex (32 bytes)
}

const DEFAULT_ITERATIONS = 10000;

// ─── Primitivas UTF-8 / Hex / Base64 ────────────────────────────────────────

function utf8ToBytes(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let codePoint = str.charCodeAt(i);
    if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i++;
      }
    }
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

function bytesToUtf8(bytes: Uint8Array): string {
  const chars: string[] = [];
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      chars.push(String.fromCharCode(b0));
    } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      chars.push(String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f)));
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      chars.push(
        String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f)),
      );
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      let cp =
        ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      cp -= 0x10000;
      chars.push(String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)));
    }
  }
  return chars.join('');
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) {
    throw new Error('Formato hexadecimal inválido');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(triplet >> 18) & 0x3f];
    out += BASE64_CHARS[(triplet >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return out;
}

function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[\r\n\s]/g, '');
  if (clean.length % 4 !== 0) {
    throw new Error('Base64 inválido');
  }
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = (clean.length / 4) * 3 - padding;
  const out = new Uint8Array(outLen);
  let ptr = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const c0 = BASE64_CHARS.indexOf(clean[i]);
    const c1 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) {
      throw new Error('Base64 corrupto');
    }
    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (ptr < outLen) out[ptr++] = (triplet >> 16) & 0xff;
    if (ptr < outLen) out[ptr++] = (triplet >> 8) & 0xff;
    if (ptr < outLen) out[ptr++] = triplet & 0xff;
  }
  return out;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function randomBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  const g = globalThis as unknown as {
    crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array };
  };
  if (g.crypto && typeof g.crypto.getRandomValues === 'function') {
    g.crypto.getRandomValues(out);
    return out;
  }

  // Intentar expo-crypto si está disponible en entorno React Native
  try {
    const expoCrypto = require('expo-crypto') as { getRandomBytes?: (n: number) => Uint8Array };
    if (expoCrypto && typeof expoCrypto.getRandomBytes === 'function') {
      return expoCrypto.getRandomBytes(length);
    }
  } catch {
    // Continuar al siguiente proveedor CSPRNG
  }

  // Intentar Node.js crypto.randomBytes (entorno tests / SSR)
  try {
    const nodeCrypto = require('crypto') as { randomBytes?: (n: number) => Uint8Array };
    if (nodeCrypto && typeof nodeCrypto.randomBytes === 'function') {
      return new Uint8Array(nodeCrypto.randomBytes(length));
    }
  } catch {
    // Continuar
  }

  // Fallback de emergencia mezclado con SHA-256 (sin estado lineal predecible)
  let counter = 0;
  let offset = 0;
  while (offset < length) {
    const entropy = utf8ToBytes(
      `${Date.now()}:${Math.random()}:${Math.random()}:${counter++}:${typeof performance !== 'undefined' ? performance.now() : 0}`,
    );
    const block = sha256(entropy);
    const take = Math.min(block.length, length - offset);
    out.set(block.subarray(0, take), offset);
    offset += take;
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// ─── SHA-256 & HMAC-SHA256 & PBKDF2 ─────────────────────────────────────────

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256(message: Uint8Array): Uint8Array {
  const bitLen = message.length * 8;
  const paddedLen = Math.ceil((message.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(message);
  padded[message.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const digest = new Uint8Array(32);
  const outView = new DataView(digest.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return digest;
}

function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const blockSize = 64;
  const k = key.length > blockSize ? sha256(key) : key;
  const ipad = new Uint8Array(blockSize);
  const opad = new Uint8Array(blockSize);
  ipad.fill(0x36);
  opad.fill(0x5c);
  for (let i = 0; i < k.length; i++) {
    ipad[i] ^= k[i];
    opad[i] ^= k[i];
  }
  return sha256(concatBytes(opad, sha256(concatBytes(ipad, data))));
}

function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  keyLen: number,
): Uint8Array {
  const blocks = Math.ceil(keyLen / 32);
  const derived = new Uint8Array(blocks * 32);

  for (let blockIdx = 1; blockIdx <= blocks; blockIdx++) {
    const counter = new Uint8Array(4);
    new DataView(counter.buffer).setUint32(0, blockIdx, false);
    let u = hmacSha256(password, concatBytes(salt, counter));
    const t = new Uint8Array(u);
    for (let iter = 1; iter < iterations; iter++) {
      u = hmacSha256(password, u);
      for (let j = 0; j < 32; j++) {
        t[j] ^= u[j];
      }
    }
    derived.set(t, (blockIdx - 1) * 32);
  }

  return derived.slice(0, keyLen);
}

function xorKeystream(encKey: Uint8Array, nonce: Uint8Array, input: Uint8Array): Uint8Array {
  const output = new Uint8Array(input.length);
  const counterBytes = new Uint8Array(4);
  const counterView = new DataView(counterBytes.buffer);
  let blockCounter = 0;

  for (let offset = 0; offset < input.length; offset += 32) {
    counterView.setUint32(0, blockCounter++, false);
    const keystream = hmacSha256(encKey, concatBytes(nonce, counterBytes));
    const chunkLen = Math.min(32, input.length - offset);
    for (let i = 0; i < chunkLen; i++) {
      output[offset + i] = input[offset + i] ^ keystream[i];
    }
  }
  return output;
}

// ─── API Pública ─────────────────────────────────────────────────────────────

export function isEncryptedBackupEnvelope(parsed: unknown): parsed is EncryptedBackupEnvelope {
  if (!parsed || typeof parsed !== 'object') return false;
  const obj = parsed as Record<string, unknown>;
  return (
    obj.format === 'KMRG_ENC_V1' &&
    typeof obj.salt === 'string' &&
    typeof obj.nonce === 'string' &&
    typeof obj.ciphertext === 'string' &&
    typeof obj.mac === 'string' &&
    typeof obj.iterations === 'number'
  );
}

export function encryptBackupString(
  plaintext: string,
  passphrase: string,
  iterations = DEFAULT_ITERATIONS,
): EncryptedBackupEnvelope {
  const cleanPass = passphrase.trim();
  if (cleanPass.length < 4) {
    throw new Error('La contraseña debe tener al menos 4 caracteres.');
  }

  const salt = randomBytes(16);
  const nonce = randomBytes(16);
  const keys = pbkdf2Sha256(utf8ToBytes(cleanPass), salt, iterations, 64);
  const encKey = keys.slice(0, 32);
  const macKey = keys.slice(32, 64);

  const ciphertext = xorKeystream(encKey, nonce, utf8ToBytes(plaintext));
  const versionBytes = utf8ToBytes('KMRG_ENC_V1');
  const mac = hmacSha256(macKey, concatBytes(versionBytes, salt, nonce, ciphertext));

  return {
    format: 'KMRG_ENC_V1',
    salt: bytesToHex(salt),
    nonce: bytesToHex(nonce),
    iterations,
    ciphertext: bytesToBase64(ciphertext),
    mac: bytesToHex(mac),
  };
}

export function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  passphrase: string,
): string {
  const cleanPass = passphrase.trim();
  if (!cleanPass) {
    throw new Error('Ingresa la contraseña del respaldo.');
  }
  if (!isEncryptedBackupEnvelope(envelope)) {
    throw new Error('El archivo cifrado no tiene un formato válido.');
  }
  if (envelope.iterations < 1000 || envelope.iterations > 200000) {
    throw new Error('Parámetros de cifrado inválidos.');
  }

  const salt = hexToBytes(envelope.salt);
  const nonce = hexToBytes(envelope.nonce);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const expectedMac = hexToBytes(envelope.mac);

  if (salt.length !== 16 || nonce.length !== 16 || expectedMac.length !== 32) {
    throw new Error('Los metadatos criptográficos del respaldo son inválidos.');
  }

  const keys = pbkdf2Sha256(utf8ToBytes(cleanPass), salt, envelope.iterations, 64);
  const encKey = keys.slice(0, 32);
  const macKey = keys.slice(32, 64);

  const versionBytes = utf8ToBytes('KMRG_ENC_V1');
  const actualMac = hmacSha256(macKey, concatBytes(versionBytes, salt, nonce, ciphertext));

  if (!constantTimeEqual(actualMac, expectedMac)) {
    throw new Error('Contraseña incorrecta o archivo dañado.');
  }

  const plainBytes = xorKeystream(encKey, nonce, ciphertext);
  return bytesToUtf8(plainBytes);
}
