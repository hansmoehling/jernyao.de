import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {MEDIA_PATHS} from '../src/worker.js';

const URL = 'https://jy-medien.ki-gutachter.workers.dev';
const DATA = '0123456789';
const ETAG = '"film-v1"';
const MODIFIED = '2026-12-03T12:00:00.500Z';

function fixture({data = DATA, missing = false, changed = false, failure = false} = {}) {
  const calls = [];
  const metadata = {size: data.length, etag: 'film-v1', httpEtag: ETAG, uploaded: new Date(MODIFIED)};
  const env = {MEDIEN: {
    async head(key) {
      calls.push({method: 'head', key});
      if (failure) throw new Error('Storage unavailable');
      return missing ? null : metadata;
    },
    async get(key, options) {
      calls.push({method: 'get', key, options});
      if (changed) return metadata;
      const value = options.range ? data.slice(options.range.offset, options.range.offset + options.range.length) : data;
      return {...metadata, body: new ReadableStream({start(controller) {
        controller.enqueue(new TextEncoder().encode(value)); controller.close();
      }})};
    }
  }};
  const request = (headers = {}, method = 'GET', path = MEDIA_PATHS[0]) => worker.fetch(new Request(URL + path, {headers, method}), env);
  return {request, calls};
}

test('only the five public video paths are accessible; GET streams with correct metadata', async () => {
  const f = fixture();
  for (const path of MEDIA_PATHS) {
    const response = await f.request({}, 'GET', path);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), DATA);
    assert.equal(response.headers.get('Content-Type'), 'video/mp4');
    assert.equal(response.headers.get('Content-Length'), '10');
    assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
    assert.equal(response.headers.get('ETag'), ETAG);
    assert.match(response.headers.get('Cache-Control'), /max-age=31536000, immutable/);
  }
  const before = f.calls.length;
  for (const path of ['/', '/health', '/anfragen/private.pdf', '/werksfilm/2026-v1/fr.mp4', '/werksfilm%2F2026-v1%2Fde.mp4']) {
    assert.equal((await f.request({}, 'GET', path)).status, 404);
  }
  assert.equal(f.calls.length, before);
});

for (const [range, expected, contentRange] of [
  ['bytes=2-5', '2345', 'bytes 2-5/10'],
  ['bytes=6-', '6789', 'bytes 6-9/10'],
  ['bytes=-3', '789', 'bytes 7-9/10'],
  ['bytes=8-99', '89', 'bytes 8-9/10'],
  ['bytes=-999999999999999999999999', DATA, 'bytes 0-9/10'],
  ['bytes=0-999999999999999999999999', DATA, 'bytes 0-9/10']
]) test(`range ${range}`, async () => {
  const f = fixture();
  const response = await f.request({Range: range});
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('Content-Range'), contentRange);
  assert.equal(response.headers.get('Content-Length'), String(expected.length));
  assert.equal(await response.text(), expected);
  assert.deepEqual(f.calls[1].options.onlyIf, {etagMatches: 'film-v1'});
});

for (const range of ['bytes=10-', 'bytes=100-200', 'bytes=-0', 'bytes=999999999999999999999999-']) {
  test(`unsatisfiable ${range} returns 416 without a body read`, async () => {
    const f = fixture();
    const response = await f.request({Range: range});
    assert.equal(response.status, 416);
    assert.equal(response.headers.get('Content-Range'), 'bytes */10');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(await response.text(), '');
    assert.equal(f.calls.length, 1);
  });
}

for (const range of ['bytes=5-2', 'bytes=0-1,4-5', 'bytes=-', 'nibbles=0-2', 'garbage']) {
  test(`invalid or unsupported ${range} is ignored`, async () => {
    const response = await fixture().request({Range: range});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Content-Range'), null);
    assert.equal(await response.text(), DATA);
  });
}

test('HEAD ignores Range and performs no object body read', async () => {
  const f = fixture();
  const response = await f.request({Range: 'bytes=100-'}, 'HEAD');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Length'), '10');
  assert.equal(response.headers.get('Content-Range'), null);
  assert.equal(await response.text(), '');
  assert.equal(f.calls.length, 1);
});

for (const condition of [ETAG, `W/${ETAG}`, `"unrelated", W/${ETAG}`, '*']) {
  test(`If-None-Match ${condition} returns 304 before range evaluation`, async () => {
    const f = fixture();
    const response = await f.request({'If-None-Match': condition, Range: 'bytes=100-'});
    assert.equal(response.status, 304);
    assert.equal(response.headers.get('Content-Length'), null);
    assert.equal(response.headers.get('ETag'), ETAG);
    assert.equal(await response.text(), '');
    assert.equal(f.calls.length, 1);
  });
}

test('conditional dates and ETag precedence', async () => {
  assert.equal((await fixture().request({'If-Modified-Since': 'Thu, 03 Dec 2026 12:00:00 GMT'})).status, 304);
  assert.equal((await fixture().request({'If-Modified-Since': 'Thu, 03 Dec 2026 11:59:59 GMT'})).status, 200);
  assert.equal((await fixture().request({'If-Modified-Since': 'bad-date'})).status, 200);
  assert.equal((await fixture().request({'If-None-Match': '"different"', 'If-Modified-Since': 'Thu, 03 Dec 2026 12:00:01 GMT'})).status, 200);
  assert.equal((await fixture().request({'If-None-Match': ETAG}, 'HEAD')).status, 304);
});

test('If-Match and If-Unmodified-Since reject stale representations before other conditions', async () => {
  for (const [condition, status] of [[ETAG, 200], ['*', 200], [`"different", ${ETAG}`, 200], ['"different"', 412], [`W/${ETAG}`, 412]]) {
    const f = fixture();
    const response = await f.request({'If-Match': condition});
    assert.equal(response.status, status);
    if (status === 412) assert.equal(f.calls.length, 1);
  }
  assert.equal((await fixture().request({'If-Unmodified-Since': 'Thu, 03 Dec 2026 11:59:59 GMT'})).status, 412);
  assert.equal((await fixture().request({'If-Unmodified-Since': 'Thu, 03 Dec 2026 12:00:00 GMT'})).status, 200);
  assert.equal((await fixture().request({'If-Unmodified-Since': 'bad-date'})).status, 200);
  assert.equal((await fixture().request({'If-Match': ETAG, 'If-Unmodified-Since': 'Thu, 03 Dec 2026 11:59:59 GMT'})).status, 200);
  assert.equal((await fixture().request({'If-Match': '"different"', 'If-None-Match': ETAG})).status, 412);
});

for (const [condition, status] of [
  [ETAG, 206], [`W/${ETAG}`, 200], ['"different"', 200],
  ['Thu, 03 Dec 2026 12:00:00 GMT', 206], ['Thu, 03 Dec 2026 11:59:59 GMT', 200],
  ['Thu, 03 Dec 2026 12:00:01 GMT', 200], ['bad-date', 200]
]) test(`If-Range ${condition}`, async () => {
  const response = await fixture().request({Range: 'bytes=1-2', 'If-Range': condition});
  assert.equal(response.status, status);
  assert.equal(await response.text(), status === 206 ? '12' : DATA);
});

test('CORS permits both websites and rejects foreign origins without reading R2', async () => {
  for (const origin of ['https://jernyao.de', 'https://jern-yao.de', 'https://www.jernyao.de', 'https://www.jern-yao.de']) {
    const f = fixture();
    const preflight = await f.request({Origin: origin}, 'OPTIONS');
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin);
    assert.match(preflight.headers.get('Access-Control-Allow-Headers'), /Range/);
    assert.equal(f.calls.length, 0);
    const response = await f.request({Origin: origin});
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
    assert.equal(response.headers.get('Vary'), 'Origin');
    assert.equal(response.headers.get('Access-Control-Allow-Credentials'), null);
  }
  const f = fixture();
  assert.equal((await f.request({Origin: 'https://unknown.example'})).status, 403);
  assert.equal(f.calls.length, 0);
});

test('no upload or deletion route', async () => {
  const f = fixture();
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
    const response = await f.request({}, method);
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('Allow'), 'GET, HEAD, OPTIONS');
  }
  assert.equal(f.calls.length, 0);
});

test('missing files, empty files, storage failures and changed metadata fail safely', async () => {
  assert.equal((await fixture({missing: true}).request()).status, 404);
  const empty = await fixture({data: ''}).request();
  assert.equal(empty.status, 200);
  assert.equal(empty.headers.get('Content-Length'), '0');
  assert.equal(await empty.text(), '');
  assert.equal((await fixture({data: ''}).request({Range: 'bytes=0-'})).status, 416);
  for (const fixtureOptions of [{failure: true}, {changed: true}]) {
    const response = await fixture(fixtureOptions).request();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Content-Type'), null);
  }
});
