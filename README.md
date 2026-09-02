# foundrs.club

Omegle-style discovery and playback for English, builder-focused public X Spaces.

## Architecture

- The website owns the player and NEXT lifecycle.
- The Chrome bridge uses the user's existing X session to discover and resolve
  live Spaces.
- The Cloudflare relay serves X's HLS manifests and audio segments to the
  player because the media CDN does not allow third-party browser origins.

## Local development

```sh
npm install
npm run dev
```

Load `extension/` as an unpacked extension in Chrome.

## Off-store extension installation

Download the packaged extension from `/downloads/foundrs-club-extension.zip`,
unzip it, open `chrome://extensions`, enable Developer mode, and choose
**Load unpacked**. Chrome does not permit silent one-click installation of
extensions distributed outside the Chrome Web Store.

The X web-client endpoints used for playback are undocumented and can change.
