import crypto from 'node:crypto';

/**
 * Xác thực chữ ký webhook Zalo OA.
 * Header: X-ZEvent-Signature: mac=<sha256(appId + rawBody + timestamp + oaSecretKey)>
 * Trong đó timestamp là trường "timestamp" trong body của sự kiện.
 */
export function computeSignature({ appId, rawBody, timestamp, oaSecretKey }) {
  return crypto.createHash('sha256')
    .update(`${appId}${rawBody}${timestamp}${oaSecretKey}`)
    .digest('hex');
}

export function verifySignature({ header, appId, rawBody, timestamp, oaSecretKey }) {
  if (!header || !oaSecretKey) return false;
  const received = String(header).replace(/^mac=/i, '').trim().toLowerCase();
  const expected = computeSignature({ appId, rawBody, timestamp, oaSecretKey });
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
