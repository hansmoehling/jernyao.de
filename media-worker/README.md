# Public factory films

This separate Worker serves exactly five versioned MP4s from the EU R2 bucket `jy-medien`:

`https://jy-medien.ki-gutachter.workers.dev/werksfilm/2026-v1/{de,en,it,sl,zh}.mp4`

Only `GET`, `HEAD` and CORS preflights are supported. The Worker has no customer-data binding, no application secrets, no upload endpoint and no directory listing. The existing private `jy-anfragen` bucket and enquiry Worker are independent.

The Worker supports single HTTP byte ranges, strong ETags, conditional retrieval, `If-Range`, and `304`/`416` responses. Media is streamed directly from R2, never buffered as a full object. Versioned paths have immutable browser caching. No `206` response is passed to the Cloudflare Cache API; this initial service makes no claim of an independently verified edge-cache hit. An R2 custom domain may add CDN caching later, after its domain configuration is approved.

Run the dependency-free range and privacy-boundary tests:

```sh
node --test test/worker.test.js
```

Deploy with the existing authenticated Wrangler installation. Keep credentials outside this repository. Do not enable public access on the customer-request bucket and do not change DNS as part of this deployment.

Upload only the final approved language files with R2 metadata `Content-Type: video/mp4`, `Content-Disposition: inline` and `Cache-Control: public, max-age=31536000, immutable`. The object keys equal the URL paths without their initial slash. Uploaded content at a versioned key is immutable: use a new version for subsequent revisions.

Before a film is uploaded, its route returns an uncached `404`. Deployment alone does not publish a film. R2 Standard and Workers account usage are billed under the existing account; no Stream subscription is used. Current cost limits must be checked separately and are not implied by this configuration.
