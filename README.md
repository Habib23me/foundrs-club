# foundrs.club

Omegle-style discovery and playback for English, builder-focused public X Spaces.

## Architecture

- A Mac mini indexer uses one dedicated X web session to discover English,
  builder-focused Spaces once per minute and resolves each Space once.
- Cloudflare KV stores the shared live feed, so visitors do not need X login or
  the Chrome extension.
- The website owns the player and NEXT lifecycle.
- The Cloudflare relay serves X's HLS manifests and audio segments to the
  player because the media CDN does not allow third-party browser origins.

## Local development

```sh
npm install
npm run dev
```

## Indexer

```sh
cd indexer
npm install
cp .env.example .env
npm run login   # one-time dedicated X sign-in
npm start
```

For continuous operation on the Mac mini, run
`pm2 start ecosystem.config.cjs` from `indexer/` after the one-time sign-in.

## Legacy extension fallback

Download the packaged extension from `/downloads/foundrs-club-extension.zip`,
unzip it, open `chrome://extensions`, enable Developer mode, and choose
**Load unpacked**. Chrome does not permit silent one-click installation of
extensions distributed outside the Chrome Web Store.

The X web-client endpoints used by the indexer are undocumented and can change.
This architecture is technically workable but remains platform-dependent and
is not as commercially durable as an official X API for Spaces playback.
