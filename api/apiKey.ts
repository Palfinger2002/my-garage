import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

const hash = (text: string) => createHash('sha256').update(text).digest();

// Lets a request through only with the right key in the X-API-Key header.
// timingSafeEqual takes the same time for every wrong key, so the time says nothing about the right
// one. It needs values of equal length, so the hashes are compared, not the keys.
export function requireApiKey(apiKey: string | undefined): RequestHandler {
  // Without this, a forgotten variable would leave the API open or refuse everyone.
  if (!apiKey) throw new Error('API_KEY is not set. Copy api/.env.example to api/.env.');
  const expected = hash(apiKey);

  return (req, res, next) => {
    if (timingSafeEqual(hash(req.get('X-API-Key') ?? ''), expected)) next();
    else res.status(401).json({ error: 'API key is missing or wrong' });
  };
}
