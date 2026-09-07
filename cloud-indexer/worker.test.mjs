import assert from 'node:assert/strict';
import {shouldRejectContent} from './worker.mjs';

assert.equal(shouldRejectContent("Magnum’s ALL DAY Bush Bate ✊🏼💦 Verbal Latino Alpha. Hung. Uncut. 🔞 Findom."),true);
assert.equal(shouldRejectContent('Live prayer and scripture study'),true);
assert.equal(shouldRejectContent('Crypto and forex trading signals'),true);
assert.equal(shouldRejectContent('ThePrimeagen live: building fast software with great developer tools'),false);

console.log('content safety regression tests passed');
