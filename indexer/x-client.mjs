import { chromium } from 'playwright-core';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const profileDir = process.env.X_PROFILE_DIR || join(here, '.x-chrome-profile');
export const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const WEB_BEARER = 'AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs=1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA';
const SPACE_QUERY_ID = 'Bh0L6azTQoMs9rJKeCF4wQ';
const DISCOVERY_URL = 'https://x.com/search?q=filter%3Aspaces%20lang%3Aen&src=typed_query&f=live';
const NON_ENGLISH_SCRIPT = /[\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Devanagari}]/u;
const BUILDER_SIGNALS = [
  ['build', 5], ['ship', 5], ['founder', 5], ['startup', 5], ['indie hacker', 5],
  ['saas', 5], ['developer', 4], ['engineer', 4], ['coding', 4], ['open source', 4],
  ['product', 3], ['launch', 3], ['maker', 3], ['code', 3], ['ai', 2], ['tech', 2],
  ['design', 2], ['growth', 2], ['app', 2]
];
const FEATURES = {
  spaces_2022_h2_spaces_communities: true, spaces_2022_h2_clipping: true,
  creator_subscriptions_tweet_preview_api_enabled: true,
  profile_label_improvements_pcf_label_in_post_enabled: true,
  responsive_web_profile_redirect_enabled: true, rweb_tipjar_consumption_enabled: true,
  verified_phone_label_enabled: false, premium_content_api_read_enabled: false,
  communities_web_enable_tweet_community_results_fetch: true,
  c9s_tweet_anatomy_moderator_badge_enabled: true,
  responsive_web_grok_analyze_button_fetch_trends_enabled: false,
  responsive_web_grok_analyze_post_followups_enabled: false,
  rweb_cashtags_composer_attachment_enabled: false, responsive_web_jetfuel_frame: false,
  responsive_web_grok_share_attachment_enabled: false, responsive_web_grok_annotations_enabled: false,
  articles_preview_enabled: true, responsive_web_edit_tweet_api_enabled: true,
  rweb_conversational_replies_downvote_enabled: false,
  graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
  view_counts_everywhere_api_enabled: true, longform_notetweets_consumption_enabled: true,
  responsive_web_twitter_article_tweet_consumption_enabled: true,
  content_disclosure_indicator_enabled: true, content_disclosure_ai_generated_indicator_enabled: true,
  responsive_web_grok_show_grok_translated_post: false,
  responsive_web_grok_analysis_button_from_backend: false, post_ctas_fetch_enabled: true,
  rweb_cashtags_enabled: true, freedom_of_speech_not_reach_fetch_enabled: true,
  standardized_nudges_misinfo: true,
  tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
  longform_notetweets_rich_text_read_enabled: true, longform_notetweets_inline_media_enabled: true,
  responsive_web_grok_image_annotation_enabled: false,
  responsive_web_grok_imagine_annotation_enabled: false,
  responsive_web_graphql_timeline_navigation_enabled: true,
  responsive_web_grok_community_note_auto_translation_is_enabled: false
};

let context;
export async function getContext() {
  if (context) return context;
  context = await chromium.launchPersistentContext(profileDir, {
    executablePath: chromePath,
    headless: process.env.BROWSER_HEADLESS === 'true',
    viewport: { width: 1280, height: 850 },
    args: ['--disable-blink-features=AutomationControlled'],
  });
  return context;
}

const score = (text) => {
  const normalized = text.toLowerCase();
  return BUILDER_SIGNALS.reduce((sum, [term, weight]) => sum + (normalized.includes(term) ? weight : 0), 0);
};

export async function discoverSpaces() {
  const browser = await getContext();
  const page = browser.pages()[0] || await browser.newPage();
  await page.goto(DISCOVERY_URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  if (/\/(i\/flow\/login|i\/jf\/onboarding\/web)/.test(page.url()) || await page.getByText('Continue with phone', { exact: true }).count()) {
    throw new Error('Dedicated X profile is logged out; run npm run login.');
  }
  const spaces = [];
  for (let pass = 0; pass < 4; pass += 1) {
    spaces.push(...await page.locator('article').evaluateAll((articles) => articles.flatMap((article) => {
      const link = article.querySelector('a[href*="/i/spaces/"]');
      const id = link?.getAttribute('href')?.match(/\/i\/spaces\/([A-Za-z0-9]{1,20})/)?.[1];
      if (!id) return [];
      const handle = article.innerText.match(/@[A-Za-z0-9_]{1,15}/)?.[0] || '@unknown';
      const label = article.getAttribute('aria-label') || article.innerText;
      const title = label.match(/Join a Space,\s*(.*?),\s*Hosted by/i)?.[1] || `${handle.slice(1)}'s Space`;
      return [{ id, handle, title, text: label }];
    })));
    await page.evaluate(() => window.scrollBy(0, window.innerHeight * 1.5));
    await page.waitForTimeout(1200);
  }
  if (!spaces.length) {
    const preview = (await page.locator('body').innerText()).slice(0, 1200).replace(/\s+/g, ' ');
    console.warn(`X discovery rendered no Space links at ${page.url()}: ${preview}`);
  }
  return [...new Map(spaces.map((space) => [space.id, space])).values()]
    .filter((space) => !NON_ENGLISH_SCRIPT.test(space.title))
    .map((space) => ({ ...space, builderScore: score(space.text) }))
    .sort((a, b) => b.builderScore - a.builderScore);
}

const authHeaders = async () => {
  const browser = await getContext();
  const cookies = await browser.cookies('https://x.com');
  const csrf = cookies.find((cookie) => cookie.name === 'ct0')?.value;
  if (!csrf) throw new Error('Dedicated X profile is logged out; run npm run login.');
  return {
    authorization: `Bearer ${WEB_BEARER}`,
    'x-csrf-token': csrf,
    'x-twitter-active-user': 'yes',
    'x-twitter-auth-type': 'OAuth2Session',
    'x-twitter-client-language': 'en'
  };
};

export async function resolveSpace(space) {
  const browser = await getContext();
  const request = browser.request;
  const headers = await authHeaders();
  const params = new URLSearchParams({
    variables: JSON.stringify({ id: space.id, isMetatagsQuery: false, withReplays: true, withListeners: true }),
    features: JSON.stringify(FEATURES),
    fieldToggles: JSON.stringify({
      withPayments: false, withAuxiliaryUserLabels: false, withArticleRichContentState: false,
      withArticlePlainText: false, withArticleSummaryText: false, withArticleVoiceOver: false,
      withGrokAnalyze: false, withDisallowedReplyControls: false
    })
  });
  const metadataResponse = await request.get(
    `https://x.com/i/api/graphql/${SPACE_QUERY_ID}/AudioSpaceById?${params}`,
    { headers }
  );
  if (metadataResponse.status() === 429) throw new Error('X_RATE_LIMIT');
  if (!metadataResponse.ok()) throw new Error(`X metadata ${metadataResponse.status()}`);
  const metadata = (await metadataResponse.json())?.data?.audioSpace?.metadata;
  if (!metadata?.media_key || metadata.state !== 'Running') throw new Error('SPACE_NOT_LIVE');
  const streamResponse = await request.get(
    `https://x.com/i/api/1.1/live_video_stream/status/${metadata.media_key}?client=web&use_syndication_guest_id=false&cookie_set_host=x.com`,
    { headers }
  );
  if (streamResponse.status() === 429) throw new Error('X_RATE_LIMIT');
  if (!streamResponse.ok()) throw new Error(`X stream ${streamResponse.status()}`);
  const stream = await streamResponse.json();
  const creator = metadata.creator_results?.result;
  const profileText = `${metadata.title || space.title} ${creator?.legacy?.description || ''}`;
  return {
    id: space.id,
    title: metadata.title || space.title,
    handle: creator?.legacy?.screen_name ? `@${creator.legacy.screen_name}` : space.handle,
    listeners: metadata.total_live_listeners || 0,
    builderScore: Math.max(space.builderScore || 0, score(profileText)),
    mediaKey: metadata.media_key,
    hls: stream?.source?.noRedirectPlaybackUrl || stream?.source?.location,
    indexedAt: Date.now()
  };
}
