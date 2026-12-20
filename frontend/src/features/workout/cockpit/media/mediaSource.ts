export type MediaSource =
  | { kind: 'youtube'; url: string; videoId: string | null; listId: string | null; startSec: number }
  | { kind: 'video'; url: string }
  | { kind: 'page'; url: string };

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const VIDEO_EXT = /\.(mp4|m4v|webm|ogv|ogg|mov|mkv)$/i;
const ID = /^[\w-]{6,}$/;

/** `90`, `1m30s`, `1h2m3s` → seconds. */
function parseStart(text: string | null): number {
  const m = text?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

/** What the rider pasted → a media source, or null when it is not an http(s) address. Pure. */
export function parseMediaSource(text: string): MediaSource | null {
  const raw = text.trim();
  if (!raw || /\s/.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(raw) ? `https://${raw}` : '');
  } catch { return null; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  const host = url.hostname.toLowerCase();
  const startSec = parseStart(url.searchParams.get('t') ?? url.searchParams.get('start'));
  const list = url.searchParams.get('list');
  const listId = list && ID.test(list) ? list : null;
  const [first, second] = url.pathname.split('/').filter(Boolean);
  const idOf = (value: string | null | undefined) => (value && ID.test(value) ? value : null);
  let videoId: string | null = null;
  if (host === 'youtu.be') videoId = idOf(first);
  else if (YOUTUBE_HOSTS.has(host)) {
    if (first === 'watch') videoId = idOf(url.searchParams.get('v'));
    else if (['shorts', 'embed', 'live', 'v'].includes(first ?? '')) videoId = idOf(second);
  }
  if (videoId || (YOUTUBE_HOSTS.has(host) && listId)) return { kind: 'youtube', url: raw, videoId, listId, startSec };
  if (VIDEO_EXT.test(url.pathname)) return { kind: 'video', url: url.href };
  return { kind: 'page', url: url.href };
}

/** Embed address with the JS API on (pause with the ride) and YouTube's own fullscreen off (the cockpit has one). */
export function youtubeEmbedUrl(source: Extract<MediaSource, { kind: 'youtube' }>, origin: string): string {
  const params = new URLSearchParams({ enablejsapi: '1', playsinline: '1', rel: '0', fs: '0', origin });
  if (source.listId) params.set('list', source.listId);
  if (source.startSec > 0) params.set('start', String(source.startSec));
  return `https://www.youtube.com/embed/${source.videoId ?? 'videoseries'}?${params}`;
}

const KEY = 'strava-analizator.workout-media';
const MAX_RECENT = 5;
export interface MediaPrefs { recent: string[]; followRide: boolean }

export function loadMediaPrefs(): MediaPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<MediaPrefs>;
    return {
      recent: Array.isArray(stored.recent) ? stored.recent.filter((r) => typeof r === 'string').slice(0, MAX_RECENT) : [],
      followRide: stored.followRide !== false,
    };
  } catch { return { recent: [], followRide: true }; }
}

export function saveMediaPrefs(prefs: MediaPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* storage full or blocked: prefs are a convenience */ }
}

export const withRecent = (prefs: MediaPrefs, url: string): MediaPrefs => ({ ...prefs, recent: [url, ...prefs.recent.filter((r) => r !== url)].slice(0, MAX_RECENT) });
