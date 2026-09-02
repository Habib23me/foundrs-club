# foundrs.club

Omegle-style discovery and playback for English, builder-focused public X Spaces.

## Architecture

- A scheduled Cloudflare Worker uses Apify to discover English, builder-focused
  Spaces and resolve their public audio streams without an X login.
- Cloudflare KV stores the shared live feed, so visitors do not need X login or
  the Chrome extension.
- Cloudflare D1 provides a strongly consistent scheduler lock and stores
  privacy-light page-view, play, swipe, and JOIN analytics without IP addresses.
- The website owns the player and NEXT lifecycle.
- The Cloudflare relay serves X's HLS manifests and audio segments to the
  player because the media CDN does not allow third-party browser origins.

## Local development

```sh
npm install
npm run dev
```

## Cloud indexer

```sh
wrangler secret put APIFY_TOKEN --config cloud-indexer/wrangler.jsonc
wrangler deploy --config cloud-indexer/wrangler.jsonc
```

The minute cron advances one bounded stage at a time using D1 for locking. A
completed search/resolve cycle then cools down for ten minutes. The website and
indexer no longer depend on a local computer being online.

## Legacy extension fallback

Download the packaged extension from `/downloads/foundrs-club-extension.zip`,
unzip it, open `chrome://extensions`, enable Developer mode, and choose
**Load unpacked**. Chrome does not permit silent one-click installation of
extensions distributed outside the Chrome Web Store.

The X web-client endpoints used by the indexer are undocumented and can change.
This architecture is technically workable but remains platform-dependent and
is not as commercially durable as an official X API for Spaces playback.
