'use client';
import { useEffect, useState } from 'react';
import { Play, Plus, Check, ArrowUpRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLibrary } from '@/lib/store';
import type { Film, Episode } from '@/lib/types';
import { availability, runtime } from '@/lib/catalog';
import { EASINGS, SPRINGS } from '@/lib/motion';
import { loadDetails, loadSeason, metadataConfigured } from '@/lib/services';
import Dialog from './Dialog';

export default function Details({
  film: initial,
  sharedLayoutId,
  onClose,
  onPlay,
  startTrailer = false,
}: {
  film: Film;
  sharedLayoutId?: string;
  onClose: () => void;
  onPlay: (f: Film, e?: Episode) => void;
  startTrailer?: boolean;
}) {
  const [film, setFilm] = useState(initial);
  const [season, setSeason] = useState(1);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [trailer, setTrailer] = useState(startTrailer);
  const library = useLibrary();
  const profile = library.profiles.find((p) => p.id === library.active)!;
  const saved = profile.list.some((f) => f.id === film.id);
  const reduce = useReducedMotion() || profile.preferences.reducedMotion;

  useEffect(() => {
    let live = true;
    if (metadataConfigured) {
      loadDetails(initial)
        .then((f) => {
          if (live) setFilm(f);
        })
        .catch((e) => {
          if (live) setError(e.message);
        });
    }
    return () => {
      live = false;
    };
  }, [initial]);

  useEffect(() => {
    let live = true;
    if (film.type === 'tv' && (metadataConfigured || film.episodes)) {
      setLoading(true);
      loadSeason(film, season)
        .then((e) => {
          if (live) setEpisodes(e);
        })
        .catch((e) => {
          if (live) setError(e.message);
        })
        .finally(() => {
          if (live) setLoading(false);
        });
    }
    return () => {
      live = false;
    };
  }, [film, season]);

  return (
    <Dialog title={film.title} onClose={onClose} wide>
      <div>
        <div className="detail-art">
          <motion.img
            layoutId={!reduce && sharedLayoutId ? sharedLayoutId : undefined}
            transition={SPRINGS.sharedArtwork}
            src={film.image || film.poster}
            alt=""
          />
          <motion.div
            className="detail-heading"
            initial={reduce ? false : { opacity: 0, transform: 'translateY(10px)' }}
            animate={{ opacity: 1, transform: 'translateY(0px)' }}
            transition={{ duration: 0.28, ease: EASINGS.outExpo }}
          >
            <h2>{film.title}</h2>
            <div className="metadata">
              <span>{film.year || ''}</span>
              {film.classification && <span className="age">{film.classification}</span>}
              <span>{film.genre}</span>
              <span>{runtime(film.minutes) || `${film.seasons || 1} seasons`}</span>
            </div>
          </motion.div>
        </div>

        <motion.div
          className="detail-body"
          initial={reduce ? false : { opacity: 0, transform: 'translateY(12px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          transition={{ duration: 0.3, delay: reduce ? 0 : 0.05, ease: EASINGS.outExpo }}
        >
          <div className="action-row">
            {film.source ? (
              <button className="button primary" onClick={() => onPlay(film)}>
                <Play size={18} fill="currentColor" />
                {profile.history[film.id]?.seconds ? 'Resume film' : 'Watch film'}
              </button>
            ) : film.trailer ? (
              <button className="button primary" onClick={() => setTrailer(!trailer)}>
                <Play size={18} fill="currentColor" />
                {trailer ? 'Close trailer' : 'Watch trailer'}
              </button>
            ) : (
              <span className="availability">{availability(film)}</span>
            )}

            <button
              className="button glass"
              onClick={() => library.toggle(film)}
              aria-pressed={saved}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={saved ? 'saved' : 'unsaved'}
                  initial={reduce ? false : { opacity: 0, transform: 'scale(0.85)' }}
                  animate={{ opacity: 1, transform: 'scale(1)' }}
                  exit={reduce ? undefined : { opacity: 0, transform: 'scale(0.85)' }}
                  transition={{ duration: 0.14, ease: EASINGS.outExpo }}
                  className="inline-flex items-center"
                >
                  {saved ? <Check size={18} /> : <Plus size={18} />}
                </motion.span>
              </AnimatePresence>
              {saved ? 'In My List' : 'Add to My List'}
            </button>
          </div>

          <AnimatePresence>
            {trailer && film.trailer && (
              <motion.iframe
                initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.98)' }}
                animate={{ opacity: 1, transform: 'scale(1)' }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: EASINGS.outExpo }}
                className="trailer"
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(film.trailer)}?autoplay=1`}
                title={`${film.title} official trailer`}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
          </AnimatePresence>

          <div className="detail-copy">
            <p>{film.description}</p>
            <dl>
              {film.director && (
                <>
                  <dt>Director</dt>
                  <dd>{film.director}</dd>
                </>
              )}
              {film.cast?.length ? (
                <>
                  <dt>Cast</dt>
                  <dd>{film.cast.join(', ')}</dd>
                </>
              ) : null}
              <dt>Language</dt>
              <dd>{film.language}</dd>
              <dt>Availability</dt>
              <dd>{availability(film)}</dd>
              {film.license && (
                <>
                  <dt>License</dt>
                  <dd>
                    {film.license} · {film.credit}
                  </dd>
                </>
              )}
            </dl>
          </div>

          {!film.source && (
            <p className="muted small">Full-length streaming is not available for this title.</p>
          )}
          {film.tmdb && (
            <a
              className="text-link small"
              href={`https://www.themoviedb.org/${film.type}/${film.tmdb}`}
              target="_blank"
              rel="noreferrer"
            >
              View on TMDB <ArrowUpRight size={14} />
            </a>
          )}

          {film.type === 'tv' && (
            <section className="episodes">
              <div className="section-heading">
                <h3>Episodes</h3>
                {metadataConfigured && (
                  <select
                    aria-label="Season"
                    value={season}
                    onChange={(e) => setSeason(Number(e.target.value))}
                  >
                    {Array.from({ length: film.seasons || 1 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Season {i + 1}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {loading ? (
                <p role="status">Loading episodes…</p>
              ) : episodes.length ? (
                episodes.map((e) => (
                  <article className="episode" key={e.id}>
                    <img src={e.image} alt="" loading="lazy" />
                    <div>
                      <h4>
                        {e.number}. {e.title}
                      </h4>
                      <p>{e.description}</p>
                      <span className="muted small">{runtime(e.minutes)}</span>
                    </div>
                    {e.source ? (
                      <button
                        className="icon-button glass"
                        aria-label={`Play ${e.title}`}
                        onClick={() => onPlay(film, e)}
                      >
                        <Play />
                      </button>
                    ) : (
                      <span className="muted small">Details only</span>
                    )}
                  </article>
                ))
              ) : (
                <p className="muted">
                  {metadataConfigured
                    ? 'No episodes are available for this season.'
                    : 'Connect the live catalogue to browse seasons and episode information.'}
                </p>
              )}
            </section>
          )}
          {error && (
            <p role="status" className="notice">
              {error}
            </p>
          )}
        </motion.div>
      </div>
    </Dialog>
  );
}
