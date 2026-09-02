const WEB_BEARER = 'AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs=1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA';
const SPACE_QUERY_ID = 'Bh0L6azTQoMs9rJKeCF4wQ';
const DISCOVERY_QUERY = 'filter:spaces lang:en';
const RESOLVE_CACHE_MS = 2 * 60 * 1000;
const DISCOVERY_COOLDOWN_MS = 30 * 1000;
const NON_ENGLISH_SCRIPT = /[\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Devanagari}]/u;
let rateLimitedUntil = 0;
let lastDiscoveryAt = 0;
const readRateLimit = async () => {
  const stored = await chrome.storage.local.get('rateLimitedUntil');
  rateLimitedUntil = Math.max(rateLimitedUntil, stored.rateLimitedUntil || 0);
  return rateLimitedUntil;
};
const applyRateLimit = async (response) => {
  const resetSeconds = Number(response.headers.get('x-rate-limit-reset'));
  const retrySeconds = Number(response.headers.get('retry-after'));
  const until = resetSeconds * 1000 > Date.now()
    ? resetSeconds * 1000 + 2000
    : Date.now() + (retrySeconds > 0 ? retrySeconds : 15 * 60) * 1000;
  rateLimitedUntil = until;
  await chrome.storage.local.set({ rateLimitedUntil: until });
  throw new Error(`RATE_LIMIT:${until}`);
};
const FEATURES = {
  spaces_2022_h2_clipping: true,
  spaces_2022_h2_spaces_communities: true,
  responsive_web_graphql_exclude_directive_enabled: true,
  verified_phone_label_enabled: false,
  creator_subscriptions_tweet_preview_api_enabled: true,
  responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
  responsive_web_profile_redirect_enabled: true,
  profile_label_improvements_pcf_label_in_post_enabled: true,
  rweb_tipjar_consumption_enabled: true
  ,premium_content_api_read_enabled: false
  ,communities_web_enable_tweet_community_results_fetch: true
  ,c9s_tweet_anatomy_moderator_badge_enabled: true
  ,responsive_web_grok_analyze_button_fetch_trends_enabled: false
  ,responsive_web_grok_analyze_post_followups_enabled: false
  ,rweb_cashtags_composer_attachment_enabled: false
  ,responsive_web_jetfuel_frame: false
  ,responsive_web_grok_share_attachment_enabled: false
  ,responsive_web_grok_annotations_enabled: false
  ,articles_preview_enabled: true
  ,responsive_web_edit_tweet_api_enabled: true
  ,rweb_conversational_replies_downvote_enabled: false
  ,graphql_is_translatable_rweb_tweet_is_translatable_enabled: true
  ,view_counts_everywhere_api_enabled: true
  ,longform_notetweets_consumption_enabled: true
  ,responsive_web_twitter_article_tweet_consumption_enabled: true
  ,content_disclosure_indicator_enabled: true
  ,content_disclosure_ai_generated_indicator_enabled: true
  ,responsive_web_grok_show_grok_translated_post: false
  ,responsive_web_grok_analysis_button_from_backend: false
  ,post_ctas_fetch_enabled: true
  ,rweb_cashtags_enabled: true
  ,freedom_of_speech_not_reach_fetch_enabled: true
  ,standardized_nudges_misinfo: true
  ,tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true
  ,longform_notetweets_rich_text_read_enabled: true
  ,longform_notetweets_inline_media_enabled: true
  ,responsive_web_grok_image_annotation_enabled: false
  ,responsive_web_grok_imagine_annotation_enabled: false
  ,responsive_web_graphql_timeline_navigation_enabled: true
  ,responsive_web_grok_community_note_auto_translation_is_enabled: false
};

const headers = async () => {
  const csrf = await chrome.cookies.get({ url: 'https://x.com', name: 'ct0' });
  if (!csrf?.value) throw new Error('Sign in to x.com in Chrome first.');
  return {
    authorization: `Bearer ${WEB_BEARER}`,
    'x-csrf-token': csrf.value,
    'x-twitter-active-user': 'yes',
    'x-twitter-auth-type': 'OAuth2Session',
    'x-twitter-client-language': 'en'
  };
};

const resolveSpace = async (id) => {
  const now = Date.now();
  const { resolvedCache = {} } = await chrome.storage.local.get('resolvedCache');
  const cached = resolvedCache[id];
  if (cached?.space?.hls && now - cached.resolvedAt < RESOLVE_CACHE_MS) return cached.space;
  const activeRateLimit = await readRateLimit();
  if (now < activeRateLimit) throw new Error(`RATE_LIMIT:${activeRateLimit}`);
  const requestHeaders = await headers();
  const params = new URLSearchParams({
    variables: JSON.stringify({ id, isMetatagsQuery: false, withReplays: true, withListeners: true }),
    features: JSON.stringify(FEATURES),
    fieldToggles: JSON.stringify({
      withPayments: false,
      withAuxiliaryUserLabels: false,
      withArticleRichContentState: false,
      withArticlePlainText: false,
      withArticleSummaryText: false,
      withArticleVoiceOver: false,
      withGrokAnalyze: false,
      withDisallowedReplyControls: false
    })
  });
  const metadataResponse = await fetch(
    `https://x.com/i/api/graphql/${SPACE_QUERY_ID}/AudioSpaceById?${params}`,
    { credentials: 'include', headers: requestHeaders }
  );
  if (metadataResponse.status === 429) await applyRateLimit(metadataResponse);
  if (!metadataResponse.ok) throw new Error(`X metadata resolver returned ${metadataResponse.status}`);
  if (!(metadataResponse.headers.get('content-type') || '').includes('json')) {
    throw new Error('X returned its webpage instead of Space metadata.');
  }
  const metadataJson = await metadataResponse.json();
  const metadata = metadataJson?.data?.audioSpace?.metadata;
  if (!metadata?.media_key) throw new Error('This Space is no longer playable.');
  const streamResponse = await fetch(
    `https://x.com/i/api/1.1/live_video_stream/status/${metadata.media_key}?client=web&use_syndication_guest_id=false&cookie_set_host=x.com`,
    { credentials: 'include', headers: requestHeaders }
  );
  if (streamResponse.status === 429) await applyRateLimit(streamResponse);
  if (!streamResponse.ok) throw new Error(`X stream resolver returned ${streamResponse.status}`);
  const stream = await streamResponse.json();
  const creator = metadata.creator_results?.result;
  const space = {
    id,
    title: metadata.title || 'Live on X',
    handle: creator?.legacy?.screen_name ? `@${creator.legacy.screen_name}` : '@unknown',
    listeners: metadata.total_live_listeners || 0,
    hls: stream?.source?.noRedirectPlaybackUrl || stream?.source?.location
  };
  resolvedCache[id] = { space, resolvedAt: Date.now() };
  const freshCache = Object.fromEntries(Object.entries(resolvedCache)
    .filter(([, value]) => Date.now() - value.resolvedAt < RESOLVE_CACHE_MS));
  await chrome.storage.local.set({ resolvedCache: freshCache });
  return space;
};

const broadcastQueue = async () => {
  const { queue = [] } = await chrome.storage.local.get('queue');
  const tabs = await chrome.tabs.query({ url: [
    'https://foundrs.club/*',
    'https://www.foundrs.club/*',
    'http://127.0.0.1:4321/*',
    'http://localhost:4321/*'
  ] });
  for (const tab of tabs) chrome.tabs.sendMessage(tab.id, { type: 'QUEUE_UPDATED', response: { queue } }).catch(() => {});
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message.type === 'COLLECTED_SPACES') {
      const now = Date.now();
      const { queue = [] } = await chrome.storage.local.get('queue');
      const englishSpaces = message.spaces
        .filter((space) => !NON_ENGLISH_SCRIPT.test(space.title))
        .map((space) => ({ ...space, lastSeen: now }));
      const merged = new Map(queue
        .filter((space) => !NON_ENGLISH_SCRIPT.test(space.title) && now - (space.lastSeen || now) < 10 * 60 * 1000)
        .map((space) => [space.id, space]));
      for (const space of englishSpaces) merged.set(space.id, space);
      const rankedQueue = [...merged.values()]
        .sort((a, b) => (b.builderScore || 0) - (a.builderScore || 0))
        .slice(0, 100);
      await chrome.storage.local.set({ queue: rankedQueue });
      await broadcastQueue();
      return { ok: true };
    }
    if (message.type === 'GET_QUEUE') {
      const { queue = [] } = await chrome.storage.local.get('queue');
      return { queue };
    }
    if (message.type === 'DISCOVER') {
      const now = Date.now();
      if (now - lastDiscoveryAt < DISCOVERY_COOLDOWN_MS) return { ok: true, throttled: true };
      lastDiscoveryAt = now;
      const discoveryUrl = `https://x.com/search?q=${encodeURIComponent(DISCOVERY_QUERY)}&src=typed_query&f=live`;
      const searchTabs = await chrome.tabs.query({ url: 'https://x.com/search*' });
      const existing = searchTabs.find((tab) => tab.url === discoveryUrl);
      if (existing?.id) await chrome.tabs.reload(existing.id);
      else await chrome.tabs.create({ url: discoveryUrl, active: false });
      return { ok: true };
    }
    if (message.type === 'RESOLVE') return { space: await resolveSpace(message.id) };
    return { error: 'Unknown request' };
  })().then(sendResponse).catch((error) => sendResponse({ error: error.message }));
  return true;
});
