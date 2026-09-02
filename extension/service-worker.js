const WEB_BEARER = 'AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs=1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA';
const SPACE_QUERY_ID = 'Bh0L6azTQoMs9rJKeCF4wQ';
const DISCOVERY_QUERY = 'filter:spaces lang:en';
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
  if (!streamResponse.ok) throw new Error(`X stream resolver returned ${streamResponse.status}`);
  const stream = await streamResponse.json();
  const creator = metadata.creator_results?.result;
  return {
    id,
    title: metadata.title || 'Live on X',
    handle: creator?.legacy?.screen_name ? `@${creator.legacy.screen_name}` : '@unknown',
    listeners: metadata.total_live_listeners || 0,
    hls: stream?.source?.noRedirectPlaybackUrl || stream?.source?.location
  };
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
      const englishSpaces = message.spaces
        .filter((space) => !/[\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Devanagari}]/u.test(space.title))
        .sort((a, b) => (b.builderScore || 0) - (a.builderScore || 0));
      await chrome.storage.local.set({ queue: englishSpaces });
      await broadcastQueue();
      return { ok: true };
    }
    if (message.type === 'GET_QUEUE') {
      const { queue = [] } = await chrome.storage.local.get('queue');
      return { queue };
    }
    if (message.type === 'DISCOVER') {
      await chrome.tabs.create({
        url: `https://x.com/search?q=${encodeURIComponent(DISCOVERY_QUERY)}&src=typed_query&f=live`,
        active: false
      });
      return { ok: true };
    }
    if (message.type === 'RESOLVE') return { space: await resolveSpace(message.id) };
    return { error: 'Unknown request' };
  })().then(sendResponse).catch((error) => sendResponse({ error: error.message }));
  return true;
});
