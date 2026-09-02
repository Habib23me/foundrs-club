const BUILDER_SIGNALS = [
  ['build', 5], ['ship', 5], ['founder', 5], ['startup', 5],
  ['indie hacker', 5], ['saas', 5], ['developer', 4], ['engineer', 4],
  ['coding', 4], ['code', 3], ['product', 3], ['launch', 3],
  ['maker', 3], ['design', 2], ['growth', 2], ['marketing', 1],
  ['open source', 4], ['ai', 2], ['tech', 2], ['app', 2]
];

const builderScore = (text) => {
  const normalized = text.toLowerCase();
  return BUILDER_SIGNALS.reduce((score, [term, weight]) => (
    normalized.includes(term) ? score + weight : score
  ), 0);
};

const collect = () => {
  const seen = new Set();
  const spaces = [];
  for (const link of document.querySelectorAll('a[href*="/i/spaces/"]')) {
    const match = link.getAttribute('href')?.match(/\/i\/spaces\/([A-Za-z0-9]{1,20})/);
    if (!match || seen.has(match[1])) continue;
    const article = link.closest('article');
    if (!article || !/Listen live/i.test(article.innerText)) continue;
    seen.add(match[1]);
    const handle = article.innerText.match(/@[A-Za-z0-9_]{1,15}/)?.[0] || '@unknown';
    const label = article.getAttribute('aria-label') || article.innerText;
    const title = label.match(/Join a Space,\s*(.*?),\s*Hosted by/i)?.[1]
      || `${handle.replace('@', '')}'s Space`;
    spaces.push({ id: match[1], title, handle, builderScore: builderScore(label) });
  }
  spaces.sort((a, b) => b.builderScore - a.builderScore);
  if (spaces.length) {
    try {
      chrome.runtime.sendMessage({ type: 'COLLECTED_SPACES', spaces }, () => {
        void chrome.runtime.lastError;
      });
    } catch {
      // Reloading an unpacked extension invalidates scripts in already-open tabs.
    }
  }
};

collect();
const observer = new MutationObserver(() => {
  clearTimeout(window.__spaceRouletteScan);
  window.__spaceRouletteScan = setTimeout(collect, 350);
});
observer.observe(document.documentElement, { childList: true, subtree: true });
