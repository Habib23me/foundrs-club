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
    spaces.push({ id: match[1], title, handle });
  }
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
