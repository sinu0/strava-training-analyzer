import { describe, expect, it } from 'vitest';

import { parseMediaSource, withRecent, youtubeEmbedUrl } from '../mediaSource';

describe('parseMediaSource', () => {
  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', null, 0],
    ['https://youtu.be/dQw4w9WgXcQ?t=90', 'dQw4w9WgXcQ', null, 90],
    ['https://youtu.be/dQw4w9WgXcQ?t=1m30s', 'dQw4w9WgXcQ', null, 90],
    ['https://m.youtube.com/shorts/abcdEFGhij1', 'abcdEFGhij1', null, 0],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc123456&start=5', 'dQw4w9WgXcQ', 'PLabc123456', 5],
    ['https://www.youtube.com/playlist?list=PLabc123456', null, 'PLabc123456', 0],
    ['youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ', null, 0],
  ])('%s is YouTube', (text, videoId, listId, startSec) => {
    expect(parseMediaSource(text)).toMatchObject({ kind: 'youtube', videoId, listId, startSec });
  });

  it('knows a direct video file and a page', () => {
    expect(parseMediaSource('https://cdn.example.com/ride.MP4?x=1')).toEqual({ kind: 'video', url: 'https://cdn.example.com/ride.MP4?x=1' });
    expect(parseMediaSource(' https://example.com/article ')).toEqual({ kind: 'page', url: 'https://example.com/article' });
    expect(parseMediaSource('https://www.youtube.com/feed/subscriptions')).toMatchObject({ kind: 'page' });
  });

  it.each(['', '   ', 'hello world', 'javascript:alert(1)', 'file:///etc/passwd', 'just text', 'ftp://x.com/a.mp4'])('%j is not a source', (text) => {
    expect(parseMediaSource(text)).toBeNull();
  });
});

describe('embed url and recents', () => {
  it('builds the embed address with API, start and list', () => {
    const source = parseMediaSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc123456&t=10');
    const url = new URL(youtubeEmbedUrl(source as never, 'https://app.local'));
    expect(url.pathname).toBe('/embed/dQw4w9WgXcQ');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ enablejsapi: '1', fs: '0', list: 'PLabc123456', start: '10', origin: 'https://app.local' });
  });

  it('keeps the newest five without duplicates', () => {
    let prefs = { recent: [] as string[], followRide: true };
    for (const n of [1, 2, 3, 4, 5, 6, 3]) prefs = withRecent(prefs, `u${n}`);
    expect(prefs.recent).toEqual(['u3', 'u6', 'u5', 'u4', 'u2']);
  });
});
