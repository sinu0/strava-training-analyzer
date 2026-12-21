import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import { Alert, Box, Button, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import { RoundAction } from '@/ui';

import { cockpitMessages } from '../messages';
import { loadMediaPrefs, parseMediaSource, saveMediaPrefs, withRecent, youtubeEmbedUrl, type MediaSource } from './mediaSource';
import ReaderView from './ReaderView';

type Active = MediaSource | { kind: 'file'; url: string; name: string; type: string };

const YOUTUBE_ORIGIN = 'https://www.youtube.com';
const DUCKED_VOLUME = 30;
// Android Chrome does not render PDF inside an iframe.
const isAndroid = () => /Android/i.test(navigator.userAgent);

export interface MediaDockProps {
  /** The workout is paused: with "pause with the workout" on, the media pauses too and resumes with it. */
  paused: boolean;
  /** Lower the media volume (a cue is sounding); the cue code only has to flip this. */
  ducked?: boolean;
}

/**
 * Media area of the cockpit's media mode: a source picker, then YouTube (iframe + player commands), a local file (`<video>`)
 * or a page (iframe + hint). Nothing is drawn over the player (YouTube embed rules); controls sit in the row above it.
 */
export default function MediaDock({ paused, ducked = false }: MediaDockProps) {
  const t = cockpitMessages.useT();
  const [prefs, setPrefs] = useState(loadMediaPrefs);
  const [active, setActive] = useState<Active | null>(null);
  const [text, setText] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [loaded, setLoaded] = useState(0);
  // pages open as text first: most news sites refuse a frame, and large text reads better from the saddle
  const [reader, setReader] = useState(true);
  const frame = useRef<HTMLIFrameElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fileUrl = active?.kind === 'file' ? active.url : null;

  useEffect(() => () => { if (fileUrl) URL.revokeObjectURL(fileUrl); }, [fileUrl]);

  const command = useCallback((func: string, args: unknown[] = []) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YOUTUBE_ORIGIN);
  }, []);

  useEffect(() => {
    if (!prefs.followRide || !active) return;
    if (active.kind === 'youtube') command(paused ? 'pauseVideo' : 'playVideo');
    else if (active.kind === 'video' || active.kind === 'file') {
      if (paused) video.current?.pause(); else void video.current?.play().catch(() => undefined); // autoplay may need a tap
    }
  }, [paused, prefs.followRide, active, loaded, command]);

  // the rider's own YouTube volume, from the player's info messages (not recorded while a cue has it lowered)
  const youtubeVolume = useRef(100);
  const duckedRef = useRef(ducked);
  duckedRef.current = ducked;
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE_ORIGIN || typeof event.data !== 'string') return;
      try {
        const volume: unknown = (JSON.parse(event.data) as { info?: { volume?: unknown } }).info?.volume;
        if (typeof volume === 'number' && !duckedRef.current) youtubeVolume.current = volume;
      } catch { /* not a player message */ }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // a cue lowers the media to 30 % of the rider's level and restores that level after, never forcing 100 %
  const restoreVolume = useRef<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const youtube = active.kind === 'youtube';
    const apply = (level: number) => {
      if (youtube) command('setVolume', [Math.round(level)]);
      else if (video.current) video.current.volume = Math.max(0, Math.min(1, level / 100));
    };
    if (ducked && restoreVolume.current == null) {
      restoreVolume.current = youtube ? youtubeVolume.current : (video.current?.volume ?? 1) * 100;
      apply((restoreVolume.current * DUCKED_VOLUME) / 100);
    } else if (!ducked && restoreVolume.current != null) {
      apply(restoreVolume.current);
      restoreVolume.current = null;
    }
  }, [ducked, active, loaded, command]);

  const open = (value: string) => {
    const source = parseMediaSource(value);
    setInvalid(!source);
    if (!source) return;
    const next = withRecent(prefs, source.url);
    setPrefs(next);
    saveMediaPrefs(next);
    setActive(source);
    setReader(true);
  };
  const submit = (event: FormEvent) => { event.preventDefault(); open(text); };
  const setFollow = (followRide: boolean) => { const next = { ...prefs, followRide }; setPrefs(next); saveMediaPrefs(next); };

  if (!active) {
    return (
      <Stack component="form" onSubmit={submit} spacing={2} sx={{ p: 2, maxWidth: 640, mx: 'auto', width: '100%' }}>
        <Typography variant="body2">{t('media.sourceHelp')}</Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
          <TextField size="small" fullWidth slotProps={{ htmlInput: { inputMode: 'url' } }} label={t('media.sourceLabel')} value={text} error={invalid}
            helperText={invalid ? t('media.invalid') : undefined} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" variant="contained" disabled={!text.trim()}>{t('media.play')}</Button>
        </Stack>
        <Button component="label" variant="outlined" startIcon={<FolderOpenOutlinedIcon />} sx={{ alignSelf: 'flex-start' }}>
          {t('media.localFile')}
          <input hidden type="file" accept="video/*,application/pdf" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setActive({ kind: 'file', url: URL.createObjectURL(file), name: file.name, type: file.type });
          }} />
        </Button>
        {prefs.recent.length ? (
          <Stack spacing={0.5}>
            <Typography variant="caption">{t('media.recent')}</Typography>
            {prefs.recent.map((url) => (
              <Button key={url} size="small" onClick={() => open(url)} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                <Typography variant="body2" noWrap>{url}</Typography>
              </Button>
            ))}
          </Stack>
        ) : null}
      </Stack>
    );
  }

  const pdf = active.kind === 'file' ? active.type === 'application/pdf' : active.kind === 'page' && /\.pdf$/i.test(new URL(active.url).pathname);
  const playerSx = { flex: 1, minHeight: 200, width: '100%', border: 0 } as const;
  const readable = active.kind === 'page' && !pdf;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 1.5, py: 0.5 }}>
        <RoundAction aria-label={t('media.change')} variant="bubble" size="sm" icon={<SwapHorizRoundedIcon />} onClick={() => setActive(null)} />
        <FormControlLabel sx={{ mr: 0, flex: 1, minWidth: 0 }} control={<Switch size="small" checked={prefs.followRide} onChange={(e) => setFollow(e.target.checked)} />}
          label={<Typography variant="body2">{t('media.pauseWithRide')}</Typography>} />
        {readable ? (
          <RoundAction variant={reader ? 'accent' : 'bubble'} size="sm" aria-pressed={reader} onClick={() => setReader(!reader)}
            icon={reader ? <LanguageRoundedIcon /> : <ArticleOutlinedIcon />} aria-label={reader ? t('media.showPage') : t('media.reader')} />
        ) : null}
        <RoundAction onClick={() => window.open(active.url, '_blank', 'noopener,noreferrer')} variant="bubble" size="sm" icon={<OpenInNewRoundedIcon />}
          aria-label={active.kind === 'youtube' ? t('media.openYoutube') : t('media.openNew')} />
      </Stack>
      {active.kind === 'youtube' ? (
        <Box ref={frame} component="iframe" title={t('media.frameTitle')} src={youtubeEmbedUrl(active, window.location.origin)}
          allow="autoplay; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen={false}
          onLoad={() => { frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), YOUTUBE_ORIGIN); setLoaded((n) => n + 1); }}
          sx={playerSx} />
      ) : active.kind === 'video' || (active.kind === 'file' && !pdf) ? (
        <Box ref={video} component="video" controls playsInline src={active.url} aria-label={active.kind === 'file' ? active.name : t('media.frameTitle')}
          onLoadedMetadata={() => setLoaded((n) => n + 1)} sx={{ ...playerSx, objectFit: 'contain' }} />
      ) : readable && reader ? (
        <ReaderView url={active.url} onShowPage={() => setReader(false)} />
      ) : (
        <>
          {pdf && isAndroid() ? null : <Box component="iframe" title={t('media.frameTitle')} src={active.url} sx={playerSx} />}
          <Alert severity="info" sx={{ mx: 1.5, my: 0.5 }}>{pdf && isAndroid() ? t('media.pdfHint') : t('media.pageHint')}</Alert>
        </>
      )}
    </Box>
  );
}
