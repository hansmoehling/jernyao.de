/** Public factory films only. No customer bucket, application secrets or upload route. */
export const MEDIA_PATHS = Object.freeze(
  ['de', 'en', 'it', 'sl', 'zh'].map(language => `/werksfilm/2026-v1/${language}.mp4`)
);
const ALLOWED_PATHS = new Set(MEDIA_PATHS);
const ALLOWED_ORIGINS = new Set([
  'https://jernyao.de', 'https://www.jernyao.de',
  'https://jern-yao.de', 'https://www.jern-yao.de'
]);
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

function commonHeaders(origin) {
  const headers = new Headers({
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'cross-origin'
  });
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Length, Content-Range, ETag, Last-Modified');
  }
  return headers;
}

function empty(status, headers, extra = {}) {
  const result = new Headers(headers);
  result.set('Cache-Control', 'no-store');
  for (const [name, value] of Object.entries(extra)) result.set(name, value);
  if (status !== 204 && status !== 304) result.set('Content-Length', '0');
  return new Response(null, {status, headers: result});
}

function notModified(request, etag, modifiedSeconds) {
  const condition = request.headers.get('If-None-Match');
  if (condition !== null) {
    return condition.split(',').some(value => {
      const candidate = value.trim().replace(/^W\//, '');
      return candidate === '*' || candidate === etag;
    });
  }
  const since = Date.parse(request.headers.get('If-Modified-Since') || '');
  return Number.isFinite(since) && modifiedSeconds <= Math.floor(since / 1000);
}

function preconditionFailed(request, etag, modifiedSeconds) {
  const condition = request.headers.get('If-Match');
  if (condition !== null) {
    return !condition.split(',').some(value => value.trim() === '*' || value.trim() === etag);
  }
  const since = Date.parse(request.headers.get('If-Unmodified-Since') || '');
  return Number.isFinite(since) && modifiedSeconds > Math.floor(since / 1000);
}

function ifRangeMatches(value, etag, modifiedSeconds) {
  if (value === null) return true;
  const condition = value.trim();
  if (condition.startsWith('"') || condition.startsWith('W/')) return condition === etag;
  const date = Date.parse(condition);
  return Number.isFinite(date) && modifiedSeconds === Math.floor(date / 1000);
}

/** Invalid or multiple ranges are ignored; a valid range outside the object is 416. */
export function parseRange(value, size) {
  if (value === null) return null;
  const match = /^\s*bytes\s*=\s*(\d*)-(\d*)\s*$/i.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const total = BigInt(size);
  if (!match[1]) {
    const suffix = BigInt(match[2]);
    if (suffix === 0n || total === 0n) return {unsatisfiable: true};
    const length = suffix < total ? suffix : total;
    return {offset: Number(total - length), length: Number(length)};
  }
  const start = BigInt(match[1]);
  const end = match[2] ? BigInt(match[2]) : total - 1n;
  if (match[2] && end < start) return null;
  if (start >= total) return {unsatisfiable: true};
  const boundedEnd = end < total ? end : total - 1n;
  return {offset: Number(start), length: Number(boundedEnd - start + 1n)};
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const origin = request.headers.get('Origin');
    const headers = commonHeaders(origin);
    if (!ALLOWED_PATHS.has(path)) return empty(404, headers);
    if (origin && !ALLOWED_ORIGINS.has(origin)) return empty(403, headers);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      return empty(405, headers, {'Allow': 'GET, HEAD, OPTIONS'});
    }
    if (request.method === 'OPTIONS') {
      headers.set('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Range, If-Range, If-None-Match, If-Modified-Since, If-Match, If-Unmodified-Since');
      headers.set('Access-Control-Max-Age', '86400');
      return empty(204, headers);
    }

    try {
      const key = path.slice(1);
      const object = await env.MEDIEN.head(key);
      if (!object) return empty(404, headers);
      const etag = object.httpEtag || `"${object.etag}"`;
      const modified = new Date(object.uploaded);
      const modifiedSeconds = Math.floor(modified.getTime() / 1000);
      headers.set('Content-Type', 'video/mp4');
      headers.set('Content-Disposition', 'inline');
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', CACHE_CONTROL);
      headers.set('ETag', etag);
      headers.set('Last-Modified', modified.toUTCString());

      if (preconditionFailed(request, etag, modifiedSeconds)) return empty(412, headers);
      if (notModified(request, etag, modifiedSeconds)) {
        return new Response(null, {status: 304, headers});
      }

      // Range applies to GET, never HEAD. A failed If-Range requires the full object.
      const range = request.method === 'GET'
        && ifRangeMatches(request.headers.get('If-Range'), etag, modifiedSeconds)
        ? parseRange(request.headers.get('Range'), object.size) : null;
      if (range?.unsatisfiable) {
        return empty(416, headers, {'Content-Range': `bytes */${object.size}`});
      }
      const status = range ? 206 : 200;
      headers.set('Content-Length', String(range ? range.length : object.size));
      if (range) {
        headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`);
      }
      if (request.method === 'HEAD') return new Response(null, {status: 200, headers});

      // Pin the read to the metadata we just checked, even if an object is replaced.
      const result = await env.MEDIEN.get(key, {
        onlyIf: {etagMatches: object.etag},
        ...(range ? {range} : {})
      });
      if (!result || !('body' in result)) return empty(503, commonHeaders(origin), {'Retry-After': '1'});

      // Stream directly. No full-object buffering and no unsafe caching of a 206 response.
      // Immutable browser caching is always available; an R2 custom domain may add CDN caching later.
      return new Response(result.body, {status, headers});
    } catch {
      return empty(503, commonHeaders(origin), {'Retry-After': '30'});
    }
  }
};
