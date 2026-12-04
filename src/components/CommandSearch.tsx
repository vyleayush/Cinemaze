'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Clock3, Film as FilmIcon, Play, Search, Tv, X } from 'lucide-react';
import { DURATIONS, EASINGS, POPUP_VARIANTS } from '@/lib/motion';
import { filterFilms } from '@/lib/library.mjs';
import { fromTMDB, metadata, metadataConfigured } from '@/lib/services';
import { useLibrary } from '@/lib/store';
import type { Film } from '@/lib/types';

interface CommandSearchProps {
  open: boolean;
  films: Film[];
  onClose: () => void;
  onSelect: (film: Film) => void;
  onPlayOpen: (film: Film) => void;
}

export default function CommandSearch({
  open,
  films,
  onClose,
  onSelect,
  onPlayOpen,
}: CommandSearchProps) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [remote, setRemote] = useState<Film[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const library = useLibrary();
  const profile = library.profiles.find((p) => p.id === library.active) || library.profiles[0];
  const reduce = useReducedMotion() || profile.preferences.reducedMotion;

  useEffect(() => {
    if (open) {
      setQuery('');
      setDebounced('');
      setActiveIndex(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 150);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!open || !metadataConfigured || !debounced.trim()) {
      setRemote([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    metadata('search/multi', debounced.trim())
      .then((data) => {
        if (controller.signal.aborted) return;
        const mapped = (data.results || [])
          .filter((f: { media_type?: string }) => f.media_type !== 'person')
          .slice(0, 6)
          .map((f: Parameters<typeof fromTMDB>[0]) =>
            fromTMDB(f, f.media_type === 'tv' ? 'tv' : 'movie'),
          );
        setRemote(mapped);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRemote([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, debounced]);

  const localMatches = useMemo(() => {
    const q = debounced.trim();
    if (!q) return films.slice(0, 6);
    return filterFilms(films, {
      query: q,
      genre: 'All genres',
      year: 'All years',
      language: 'All languages',
      sort: 'featured',
    }).slice(0, 8);
  }, [films, debounced]);

  const combined = useMemo(() => {
    const seen = new Set(localMatches.map((f) => f.id));
    return [...localMatches, ...remote.filter((f) => !seen.has(f.id))].slice(0, 8);
  }, [localMatches, remote]);

  const clampedIndex = Math.min(activeIndex, Math.max(0, combined.length - 1));

  const chooseFilm = (film: Film) => {
    if (query.trim()) library.search(query.trim());
    onClose();
    onSelect(film);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (combined.length ? (i + 1) % combined.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (combined.length ? (i - 1 + combined.length) % combined.length : 0));
    } else if (e.key === 'Enter' && combined[clampedIndex]) {
      e.preventDefault();
      chooseFilm(combined[clampedIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette search"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.08 : 0.18, ease: EASINGS.outExpo }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          onKeyDown={onKeyDown}
          className="cmd-backdrop"
        >
          <motion.div
            variants={reduce ? undefined : POPUP_VARIANTS}
            initial={reduce ? { opacity: 0 } : 'initial'}
            animate={reduce ? { opacity: 1 } : 'animate'}
            exit={reduce ? { opacity: 0 } : 'exit'}
            className="cmd-panel glass"
          >
            <div className="cmd-input-row">
              <Search size={19} aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                aria-label="Quick search titles, directors, or genres"
                placeholder="Search films, series, directors, or genres…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
              />
              {query && (
                <button
                  type="button"
                  className="icon-button cmd-clear"
                  aria-label="Clear command search"
                  onClick={() => setQuery('')}
                >
                  <X size={16} />
                </button>
              )}
              <button
                type="button"
                className="icon-button cmd-close"
                aria-label="Close quick search"
                onClick={onClose}
              >
                <X size={18} />
              </button>
            </div>

            {!query.trim() && library.recent.length > 0 && (
              <div className="cmd-recent">
                <span>Recent</span>
                <div className="cmd-recent-chips">
                  {library.recent.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className="cmd-chip"
                      onClick={() => setQuery(item)}
                    >
                      <Clock3 size={13} />
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="cmd-results" role="listbox" aria-label="Search suggestions">
              {loading && (
                <div className="cmd-status" role="status">
                  Searching catalogue…
                </div>
              )}

              {combined.length === 0 ? (
                <div className="cmd-empty">
                  <p>No matching titles found.</p>
                </div>
              ) : (
                combined.map((film, index) => {
                  const selected = index === clampedIndex;
                  return (
                    <div
                      key={film.id}
                      role="option"
                      aria-selected={selected}
                      className={`cmd-row ${selected ? 'selected' : ''}`}
                      onMouseEnter={() => setActiveIndex(index)}
                    >
                      <button
                        type="button"
                        className="cmd-row-main"
                        onClick={() => chooseFilm(film)}
                      >
                        <img src={film.image || film.poster} alt="" />
                        <div>
                          <strong>{film.title}</strong>
                          <span>
                            {film.type === 'tv' ? <Tv size={11} /> : <FilmIcon size={11} />}
                            {film.year} · {film.genre}
                            {film.director ? ` · ${film.director}` : ''}
                          </span>
                        </div>
                      </button>
                      {film.source && (
                        <button
                          type="button"
                          className="icon-button cmd-play"
                          aria-label={`Play ${film.title}`}
                          onClick={() => {
                            onClose();
                            onPlayOpen(film);
                          }}
                        >
                          <Play size={15} fill="currentColor" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="cmd-footer">
              <span>↑↓ Navigate · Enter Open · Esc Close</span>
              <span>Ctrl + K</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
