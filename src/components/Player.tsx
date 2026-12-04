'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  PictureInPicture2,
  Captions,
  LoaderCircle,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type Hls from 'hls.js';
import type { Film, Episode } from '@/lib/types';
import { EASINGS } from '@/lib/motion';
import { useLibrary } from '@/lib/store';
import Dialog from './Dialog';

const time = (seconds: number) => {
  const n = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

export default function Player({
  film,
  episode,
  onClose,
}: {
  film: Film;
  episode?: Episode;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const hls = useRef<Hls | null>(null);
  const library = useLibrary();
  const profile = library.profiles.find((p) => p.id === library.active)!;
  const reduce = useReducedMotion() || profile.preferences.reducedMotion;
  const key = episode ? `${film.id}:${episode.id}` : film.id;
  const initial = useRef(profile.history[key]?.seconds || 0);

  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [quality, setQuality] = useState(-1);
  const [levels, setLevels] = useState<{ height: number; index: number }[]>([]);
  const [subtitle, setSubtitle] = useState('');
  const [subtitleOn, setSubtitleOn] = useState(profile.preferences.subtitles);
  const [idle, setIdle] = useState(false);

  const lastSave = useRef(0);
  const idleTimer = useRef<number | null>(null);
  const source = episode?.source || film.source;

  const wakeControls = () => {
    setIdle(false);
    if (idleTimer.current) window.clearTimeout(idleTimer.current);
    if (playing) {
      idleTimer.current = window.setTimeout(() => setIdle(true), 2800);
    }
  };

  useEffect(() => {
    if (!playing) {
      setIdle(false);
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      return;
    }
    idleTimer.current = window.setTimeout(() => setIdle(true), 2800);
    return () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [playing]);

  const save = useRef(() => {});
  save.current = () => {
    const v = video.current;
    if (v && Number.isFinite(v.duration) && v.duration > 0) {
      useLibrary.getState().progress(key, {
        film,
        episode,
        seconds: v.currentTime,
        duration: v.duration,
        updated: Date.now(),
      });
    }
  };

  useEffect(() => {
    const v = video.current;
    if (!v || !source) return;
    let cancelled = false;
    async function attach() {
      if (
        source!.split('?')[0].endsWith('.m3u8') &&
        !v!.canPlayType('application/vnd.apple.mpegurl')
      ) {
        const { default: HLS } = await import('hls.js');
        if (cancelled) return;
        if (!HLS.isSupported()) {
          setError('HLS playback is unavailable in this browser. Try Safari or Chrome.');
          return;
        }
        const instance = new HLS();
        hls.current = instance;
        instance.loadSource(source!);
        instance.attachMedia(v!);
        instance.on(HLS.Events.MANIFEST_PARSED, () =>
          setLevels(instance.levels.map((l, index) => ({ height: l.height, index }))),
        );
        instance.on(HLS.Events.ERROR, (_event, data) => {
          if (data.fatal) setError('The stream could not be loaded. Close the player and try again.');
        });
      } else {
        v!.src = source!;
      }
    }
    attach().catch(() => setError('The player could not start. Please try again.'));

    const pagehide = () => save.current();
    const visibility = () => {
      if (document.hidden) {
        v.pause();
        save.current();
      }
    };
    window.addEventListener('pagehide', pagehide);
    document.addEventListener('visibilitychange', visibility);
    const full = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', full);

    return () => {
      cancelled = true;
      save.current();
      hls.current?.destroy();
      v.pause();
      v.removeAttribute('src');
      v.load();
      window.removeEventListener('pagehide', pagehide);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('fullscreenchange', full);
    };
  }, [source]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: film.title,
      artist: episode?.title || 'Cinemaze',
      artwork: film.image ? [{ src: film.image }] : [],
    });
    navigator.mediaSession.setActionHandler('play', () => {
      video.current?.play().catch(() => setError('Press play to start playback.'));
    });
    navigator.mediaSession.setActionHandler('pause', () => video.current?.pause());
    navigator.mediaSession.setActionHandler('seekbackward', () => seek(-10));
    navigator.mediaSession.setActionHandler('seekforward', () => seek(10));
    return () => {
      (['play', 'pause', 'seekbackward', 'seekforward'] as MediaSessionAction[]).forEach((action) =>
        navigator.mediaSession.setActionHandler(action, null),
      );
      navigator.mediaSession.metadata = null;
    };
  }, [film.title, episode?.title, film.image]);

  useEffect(() => {
    return () => {
      if (subtitle) URL.revokeObjectURL(subtitle);
    };
  }, [subtitle]);

  const seek = (delta: number) => {
    const v = video.current;
    if (v && Number.isFinite(v.duration)) {
      v.currentTime = Math.min(v.duration, Math.max(0, v.currentTime + delta));
    }
  };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    wakeControls();
    if (v.paused) {
      v.play().catch(() => setError('Playback could not start. Check your connection and try again.'));
    } else {
      v.pause();
    }
  };

  const full = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await container.current?.requestFullscreen();
    } catch {
      setError('Fullscreen is unavailable in this browser.');
    }
  };

  return (
    <Dialog
      title={`${film.title} player`}
      onClose={() => {
        save.current();
        onClose();
      }}
      wide
    >
      <div
        className="player"
        ref={container}
        onPointerMove={wakeControls}
        onPointerDown={wakeControls}
        onKeyDown={(e) => {
          wakeControls();
          if ((e.target as HTMLElement).matches('input,select,button')) return;
          if (e.code === 'Space') {
            e.preventDefault();
            toggle();
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            seek(10);
          }
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            seek(-10);
          }
          if (e.key === 'm') setMuted(!muted);
          if (e.key === 'f') void full();
        }}
        tabIndex={0}
      >
        <video
          ref={video}
          playsInline
          preload="metadata"
          poster={film.image}
          muted={muted}
          onLoadedMetadata={() => {
            const v = video.current!;
            setDuration(v.duration);
            v.currentTime =
              initial.current / v.duration < 0.95 ? Math.min(initial.current, v.duration) : 0;
            setBuffering(false);
            if (profile.preferences.autoplay) v.play().catch(() => {});
          }}
          onTimeUpdate={() => {
            setPosition(video.current?.currentTime || 0);
            if (Date.now() - lastSave.current > 10000) {
              save.current();
              lastSave.current = Date.now();
            }
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => {
            setPlaying(false);
            save.current();
          }}
          onEnded={() => {
            setPlaying(false);
            save.current();
          }}
          onWaiting={() => setBuffering(true)}
          onCanPlay={() => setBuffering(false)}
          onError={() => {
            setBuffering(false);
            setError('This video could not load. Check your connection, then reopen it.');
          }}
          onClick={toggle}
        >
          {subtitle && (
            <track
              src={subtitle}
              kind="subtitles"
              label="Imported subtitles"
              srcLang="en"
              default
              onLoad={() => {
                if (video.current?.textTracks[0]) {
                  video.current.textTracks[0].mode = subtitleOn ? 'showing' : 'hidden';
                }
              }}
            />
          )}
        </video>

        <div className={`player-top ${idle ? 'idle' : ''}`}>
          <button
            className="icon-button glass"
            aria-label="Back to browsing"
            onClick={() => {
              save.current();
              onClose();
            }}
          >
            <ArrowLeft />
          </button>
          <div>
            <strong>{film.title}</strong>
            <p>{episode?.title || film.license || 'Your media library'}</p>
          </div>
        </div>

        <AnimatePresence>
          {!playing && !error && !buffering && (
            <motion.button
              initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.92)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.95)' }}
              transition={{ duration: 0.18, ease: EASINGS.outExpo }}
              className="player-play glass"
              aria-label="Play video"
              onClick={toggle}
            >
              <Play fill="currentColor" size={30} />
            </motion.button>
          )}
        </AnimatePresence>

        {buffering && (
          <div className="player-loading" role="status">
            <LoaderCircle className="spinner" /> Loading video…
          </div>
        )}
        {error && (
          <p className="player-error" role="alert">
            {error}
          </p>
        )}

        <div className={`player-controls glass ${idle ? 'idle' : ''}`}>
          <input
            className="seek"
            type="range"
            aria-label="Seek video"
            min={0}
            max={duration || 1}
            step="0.1"
            value={position}
            onChange={(e) => {
              wakeControls();
              if (video.current) video.current.currentTime = Number(e.target.value);
              setPosition(Number(e.target.value));
            }}
          />
          <div className="player-control-row">
            <button
              className="icon-button"
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={toggle}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              className="icon-button"
              aria-label="Back 10 seconds"
              onClick={() => seek(-10)}
            >
              <RotateCcw size={20} />
            </button>
            <button
              className="icon-button"
              aria-label="Forward 10 seconds"
              onClick={() => seek(10)}
            >
              <RotateCw size={20} />
            </button>
            <span className="time">
              {time(position)} <span>/ {time(duration)}</span>
            </span>
            <div className="control-spacer" />
            <button
              className="icon-button"
              aria-label={muted ? 'Unmute' : 'Mute'}
              onClick={() => setMuted(!muted)}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <input
              className="volume"
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step="0.05"
              value={volume}
              onChange={(e) => {
                const n = Number(e.target.value);
                setVolume(n);
                if (video.current) video.current.volume = n;
                setMuted(n === 0);
              }}
            />
            <select
              aria-label="Playback speed"
              defaultValue="1"
              onChange={(e) => {
                if (video.current) video.current.playbackRate = Number(e.target.value);
              }}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            {levels.length > 0 && (
              <select
                aria-label="Video quality"
                value={quality}
                onChange={(e) => {
                  setQuality(Number(e.target.value));
                  if (hls.current) hls.current.currentLevel = Number(e.target.value);
                }}
              >
                <option value={-1}>Auto</option>
                {levels.map((l) => (
                  <option key={l.index} value={l.index}>
                    {l.height}p
                  </option>
                ))}
              </select>
            )}
            {subtitle && (
              <button
                className="icon-button"
                aria-label={subtitleOn ? 'Turn subtitles off' : 'Turn subtitles on'}
                aria-pressed={subtitleOn}
                onClick={() => {
                  const next = !subtitleOn;
                  setSubtitleOn(next);
                  if (video.current?.textTracks[0]) {
                    video.current.textTracks[0].mode = next ? 'showing' : 'hidden';
                  }
                }}
              >
                <Captions />
              </button>
            )}
            <label className="icon-button file-control" title="Import WebVTT subtitles">
              <Captions size={19} />
              <span className="sr-only">Import subtitles</span>
              <input
                type="file"
                accept=".vtt"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > 1024 * 1024) {
                    setError('Subtitle files must be smaller than 1 MB.');
                    return;
                  }
                  setSubtitle(URL.createObjectURL(f));
                  setSubtitleOn(true);
                }}
              />
            </label>
            <button
              className="icon-button pip"
              aria-label="Picture in picture"
              onClick={() => {
                video.current
                  ?.requestPictureInPicture?.()
                  .catch(() => setError('Picture in picture is unavailable here.'));
              }}
            >
              <PictureInPicture2 size={20} />
            </button>
            <button
              className="icon-button"
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              onClick={() => void full()}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
      </div>
      <p className="player-credit">
        {film.credit} {film.license && `· ${film.license}`}
        <span>Space to play · ← → to seek · M to mute</span>
      </p>
    </Dialog>
  );
}
