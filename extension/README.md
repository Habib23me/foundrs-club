# Space Roulette Bridge

This development extension keeps X authentication inside Chrome. It discovers
live Space IDs from X's live search and resolves the private web-client metadata
and HLS session only when the player requests it.

Load this folder as an unpacked extension from `chrome://extensions`, sign in
to `x.com`, then open `http://127.0.0.1:4321/spaces-spike`.

The X endpoints used by the bridge are undocumented and may change.
