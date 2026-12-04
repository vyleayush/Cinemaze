'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Check,
  Play,
  Info,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Home,
  Bookmark,
  Sparkles,
  UserRound,
  SlidersHorizontal,
  X,
  Film as FilmIcon,
  Clock3,
  Settings2,
} from 'lucide-react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import dynamic from 'next/dynamic';
import { catalog, availability, runtime } from '@/lib/catalog';
import { filterFilms, unfinished, recommend } from '@/lib/library.mjs';
import {
  DURATIONS,
  EASINGS,
  HERO_TINTS,
  PAGE_VARIANTS,
  SPRINGS,
} from '@/lib/motion';
import { fromTMDB, metadata, metadataConfigured, supabase } from '@/lib/services';
import { useLibrary } from '@/lib/store';
import type { Film, Episode, View, Progress } from '@/lib/types';
import CommandSearch from './CommandSearch';
import Details from './Details';
import Account, { Profiles, useCloud } from './Account';

const Player = dynamic(() => import('./Player'), { ssr: false });
const Admin = dynamic(() => import('./Admin'), { ssr: false });

const nav: [View, string][] = [
  ['home', 'Home'],
  ['movies', 'Movies'],
  ['tv', 'TV Shows'],
  ['popular', 'New & Popular'],
  ['list', 'My List'],
];

const titles: Partial<Record<View, string>> = {
  movies: 'Movie night starts here.',
  tv: 'One more episode.',
  popular: 'New & noteworthy.',
  list: 'Your list. Your kind of cinema.',
  search: 'Find your next favourite.',
  history: 'Pick up where you left off.',
};

function Card({
  film,
  rowKey,
  onSelect,
  portrait = false,
  progress,
}: {
  film: Film;
  rowKey: string;
  onSelect: (f: Film, sharedId?: string) => void;
  portrait?: boolean;
  progress?: Progress;
}) {
  const library = useLibrary();
  const profile = library.profiles.find((p) => p.id === library.active)!;
  const saved = profile.list.some((f) => f.id === film.id);
  const sharedId = portrait ? undefined : `card-${rowKey}-${film.id}`;

  return (
    <article
      className={`film-card ${portrait ? 'portrait' : ''}`}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const sibling =
            e.key === 'ArrowRight'
              ? e.currentTarget.nextElementSibling
              : e.currentTarget.previousElementSibling;
          const target = sibling?.querySelector('button');
          if (target) {
            e.preventDefault();
            target.focus();
          }
        }
      }}
    >
      <div className="card-art">
        <button
          className="card-open"
          onClick={() => onSelect(film, sharedId)}
          aria-label={`View ${film.title}`}
        >
          <motion.img
            layoutId={sharedId}
            transition={SPRINGS.sharedArtwork}
            src={(portrait ? film.poster : film.image) || film.poster}
            alt=""
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden';
            }}
          />
          <div className="card-shade" />
          <span className="art-title">{film.title}</span>
          <span className="card-open-hint">
            <Info size={17} /> View details
          </span>
        </button>

        <button
          className="card-save icon-button glass"
          aria-label={`${saved ? 'Remove' : 'Add'} ${film.title} ${saved ? 'from' : 'to'} My List`}
          aria-pressed={saved}
          onClick={() => library.toggle(film)}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={saved ? 'in' : 'out'}
              initial={{ opacity: 0, transform: 'scale(0.8)' }}
              animate={{ opacity: 1, transform: 'scale(1)' }}
              exit={{ opacity: 0, transform: 'scale(0.8)' }}
              transition={{ duration: 0.14, ease: EASINGS.outExpo }}
              className="inline-flex items-center"
            >
              {saved ? <Check size={18} /> : <Plus size={18} />}
            </motion.span>
          </AnimatePresence>
        </button>

        {film.source && (
          <span className="watchable">
            <Play size={9} fill="currentColor" /> Open film
          </span>
        )}
        {progress && (
          <div className="card-progress">
            <span
              style={{
                width: `${Math.min(100, (progress.seconds / progress.duration) * 100)}%`,
              }}
            />
          </div>
        )}
      </div>
      <div className="card-caption">
        <div>
          <h3>{film.title}</h3>
          <p>
            {progress
              ? `${Math.ceil((progress.duration - progress.seconds) / 60)} min left`
              : `${film.year} · ${film.genre}`}
          </p>
        </div>
        {progress && (
          <button
            className="icon-button small-icon"
            aria-label={`Remove ${film.title} from Continue Watching`}
            onClick={() =>
              library.forget(progress.episode ? `${film.id}:${progress.episode.id}` : film.id)
            }
          >
            <X size={16} />
          </button>
        )}
      </div>
    </article>
  );
}

function Row({
  title,
  rowKey,
  subtitle,
  films,
  onSelect,
  portrait = false,
  history,
  onMore,
}: {
  title: string;
  rowKey: string;
  subtitle?: string;
  films: Film[];
  onSelect: (f: Film, sharedId?: string) => void;
  portrait?: boolean;
  history?: Record<string, Progress>;
  onMore?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<{ down: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    down: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  if (!films.length) return null;

  const scroll = (direction: number) => {
    ref.current?.scrollBy({
      left: direction * ref.current.clientWidth * 0.8,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };

  return (
    <section className="collection">
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="row-actions">
          {onMore && (
            <button className="text-link" onClick={onMore}>
              Explore all <ChevronRight size={15} />
            </button>
          )}
          <button
            className="icon-button row-arrow"
            aria-label={`Scroll ${title} left`}
            onClick={() => scroll(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-button row-arrow"
            aria-label={`Scroll ${title} right`}
            onClick={() => scroll(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div
        ref={ref}
        className={`film-row mask-edges ${portrait ? 'poster-row' : ''} ${dragging ? 'dragging' : ''}`}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button !== 0) return;
          dragState.current = {
            down: true,
            startX: e.clientX,
            scrollLeft: ref.current?.scrollLeft || 0,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (!dragState.current.down || !ref.current) return;
          const dx = e.clientX - dragState.current.startX;
          if (Math.abs(dx) > 6) {
            if (!dragState.current.moved) {
              dragState.current.moved = true;
              setDragging(true);
            }
            ref.current.scrollLeft = dragState.current.scrollLeft - dx;
          }
        }}
        onPointerUp={() => {
          dragState.current.down = false;
          setDragging(false);
        }}
        onPointerCancel={() => {
          dragState.current.down = false;
          setDragging(false);
        }}
      >
        {films.map((f) => (
          <Card
            key={f.id}
            rowKey={rowKey}
            film={f}
            onSelect={onSelect}
            portrait={portrait}
            progress={history?.[f.id]}
          />
        ))}
      </div>
    </section>
  );
}

export default function Cinemaze() {
  const [view, setView] = useState<View>('home');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [genre, setGenre] = useState('All genres');
  const [year, setYear] = useState('All years');
  const [language, setLanguage] = useState('All languages');
  const [sort, setSort] = useState('featured');
  const [selected, setSelected] = useState<Film | null>(null);
  const [selectedSharedId, setSelectedSharedId] = useState<string | undefined>(undefined);
  const [startTrailer, setStartTrailer] = useState(false);
  const [playback, setPlayback] = useState<{ film: Film; episode?: Episode } | null>(null);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [featured, setFeatured] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [remote, setRemote] = useState<Film[]>([]);
  const [managed, setManaged] = useState<Film[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [catalogRevision, setCatalogRevision] = useState(0);

  const library = useLibrary();
  const profile = library.profiles.find((p) => p.id === library.active) || library.profiles[0];
  const cloud = useCloud();
  const systemReduce = useReducedMotion();
  const reduced = systemReduce || profile.preferences.reducedMotion;
  const hero = catalog[[0, 1, 3][featured]];

  const localObject = useRef<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const scrollByView = useRef<Partial<Record<View, number>>>({});
  const activeViewRef = useRef<View>('home');

  const { scrollY } = useScroll();
  const heroParallaxY = useTransform(scrollY, [0, 760], ['0%', '12%']);
  const heroScrollScale = useTransform(scrollY, [0, 760], [1, 1.05]);
  const heroContentOpacity = useTransform(scrollY, [0, 620], [1, 0.2]);

  const all = [...managed, ...catalog].filter(
    (f, index, items) => items.findIndex((x) => x.id === f.id) === index,
  );

  // Sync dynamic artwork-derived ambient tint onto CSS root
  useEffect(() => {
    const tint = HERO_TINTS[hero.id] ?? '186, 134, 88';
    document.documentElement.style.setProperty('--hero-tint-rgb', tint);
  }, [hero.id]);

  // Hash route sync & passive scroll listener
  useEffect(() => {
    setMounted(true);
    const read = () => {
      scrollByView.current[activeViewRef.current] = window.scrollY;
      const candidate = location.hash.slice(1) as View;
      const next: View = [
        'home',
        'movies',
        'tv',
        'popular',
        'list',
        'search',
        'history',
        'settings',
        'admin',
      ].includes(candidate)
        ? candidate
        : 'home';
      activeViewRef.current = next;
      setView(next);
    };
    read();
    const onScroll = () => setScrolled(window.scrollY > 36);
    window.addEventListener('hashchange', read);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('hashchange', read);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setGenre('All genres');
    setYear('All years');
    setLanguage('All languages');
    setSort('featured');
    if (view === 'search') {
      searchInput.current?.focus();
    }
    const savedScroll = scrollByView.current[view] ?? 0;
    window.scrollTo({ top: savedScroll, behavior: 'instant' });
  }, [view]);

  useEffect(() => {
    if (!supabase) return;
    let live = true;
    void supabase
      .from('media')
      .select('data')
      .then(({ data, error }) => {
        if (live && data && !error) setManaged(data.map((row) => row.data));
      });
    return () => {
      live = false;
    };
  }, [catalogRevision]);

  useEffect(() => {
    let live = true;
    setRemote([]);
    setNotice('');
    if (
      !metadataConfigured ||
      !['movies', 'tv', 'popular', 'search'].includes(view) ||
      (view === 'search' && !debounced)
    ) {
      return;
    }
    setLoading(true);
    const path =
      view === 'search'
        ? 'search/multi'
        : view === 'popular'
          ? 'trending/all/week'
          : `${view === 'tv' ? 'tv' : 'movie'}/popular`;
    metadata(path, debounced)
      .then((data) => {
        if (live) {
          setRemote(
            data.results
              .filter((f: { media_type?: string }) => f.media_type !== 'person')
              .map((f: Parameters<typeof fromTMDB>[0]) =>
                fromTMDB(f, f.media_type === 'tv' || view === 'tv' ? 'tv' : 'movie'),
              ),
          );
        }
      })
      .catch((error) => {
        if (live) setNotice(error.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [view, debounced]);

  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    document.documentElement.dataset.screen = profile.preferences.largeScreen ? 'large' : 'normal';
  }, [reduced, profile.preferences.largeScreen]);

  useEffect(() => {
    return () => {
      if (localObject.current) URL.revokeObjectURL(localObject.current);
    };
  }, []);

  const navigate = (next: View) => {
    if (next === view) {
      window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
      if (next === 'search') searchInput.current?.focus();
    } else {
      scrollByView.current[view] = window.scrollY;
      location.hash = next;
    }
  };

  const openFilm = (film: Film, sharedId?: string, withTrailer = false) => {
    setStartTrailer(withTrailer);
    setSelectedSharedId(sharedId);
    setSelected(film);
  };

  const play = (film: Film, episode?: Episode) => {
    setSelected(null);
    setPlayback({ film, episode });
  };

  const continueItems = unfinished(profile.history).filter(
    (p) => !p.film.source?.startsWith('blob:'),
  );
  const recommendations = recommend(all, profile.list, profile.history);
  const heroSaved = profile.list.some((f) => f.id === hero.id);
  const sourceFilms =
    view === 'list'
      ? profile.list
      : view === 'history'
        ? continueItems.map((p) => p.film)
        : remote.length
          ? remote
          : all.filter((f) => (view === 'tv' ? f.type === 'tv' : view === 'movies' ? f.type === 'movie' : true));
  const results = filterFilms(sourceFilms, {
    query: view === 'search' ? debounced : query && view === 'list' ? query : '',
    genre,
    year,
    language,
    sort: view === 'popular' && !remote.length ? 'newest' : sort,
  });

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      <LayoutGroup>
        <a href="#main" className="skip-link">
          Skip to content
        </a>

        <header className={`topbar glass ${scrolled ? 'scrolled' : ''}`}>
          <a href="#home" className="wordmark" aria-label="Cinemaze home">
            <span className="brand-mark" aria-hidden="true">
              <FilmIcon size={23} />
            </span>
            cinemaze<span className="brand-period">.</span>
          </a>

          <nav className="desktop-nav" aria-label="Main navigation">
            {nav.map(([id, label]) => {
              const active = view === id;
              return (
                <a
                  key={id}
                  href={`#${id}`}
                  className={active ? 'active' : ''}
                  aria-current={active ? 'page' : undefined}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={SPRINGS.tabIndicator}
                      className="nav-pill"
                      aria-hidden="true"
                    />
                  )}
                  {label}
                </a>
              );
            })}
          </nav>

          <div className="nav-tools">
            <button
              className="search-trigger"
              aria-label="Quick search command palette"
              onClick={() => setCommandOpen(true)}
            >
              <Search size={16} />
              <span className="search-label">Quick find</span>
              <kbd className="search-kbd">Ctrl K</kbd>
            </button>
            <button
              className={`icon-button ${view === 'search' ? 'active' : ''}`}
              aria-label="Search titles"
              onClick={() => navigate('search')}
            >
              <Search size={21} />
            </button>
            <span className="nav-divider" />
            <button
              className="profile-button"
              aria-label={`Switch profile, currently ${mounted ? profile.name : 'You'}`}
              onClick={() => setProfilesOpen(true)}
              style={{ background: profile.color }}
            >
              {mounted ? profile.name.slice(0, 1).toUpperCase() : 'Y'}
            </button>
          </div>
        </header>

        <main id="main" tabIndex={-1}>
            {view === 'home' ? (
              <motion.div
                key="home"
                variants={reduced ? undefined : PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <section ref={heroRef} className="hero" aria-label="Featured films">
                  <AnimatePresence initial={false}>
                    <motion.img
                      key={hero.id}
                      className="hero-image"
                      src={hero.image}
                      alt=""
                      fetchPriority="high"
                      style={
                        reduced
                          ? undefined
                          : { y: heroParallaxY, scale: heroScrollScale }
                      }
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reduced ? 0 : DURATIONS.heroCrossfade, ease: EASINGS.outExpo }}
                    />
                  </AnimatePresence>
                  <div className="hero-ambient" aria-hidden="true" />
                  <div className="hero-vignette" />

                  <motion.div
                    key={`hero-copy-${hero.id}`}
                    className="hero-content"
                    style={reduced ? undefined : { opacity: heroContentOpacity }}
                    initial={reduced ? false : { opacity: 0, transform: 'translateY(10px)' }}
                    animate={{ opacity: 1, transform: 'translateY(0px)' }}
                    transition={{ duration: 0.34, ease: EASINGS.outExpo }}
                  >
                    <div className={`hero-title ${hero.id === 'dune' ? 'dune-title' : ''}`}>
                      {hero.id === 'dune' ? (
                        <h1>
                          DUNE<span>PART TWO</span>
                        </h1>
                      ) : (
                        <h1>{hero.title}</h1>
                      )}
                    </div>
                    <div className="metadata">
                      <span>{hero.year}</span>
                      <span className="age">{hero.classification}</span>
                      <span>{runtime(hero.minutes)}</span>
                      <span>{hero.genre}</span>
                    </div>
                    <p className="hero-synopsis">
                      {hero.id === 'dune'
                        ? 'Beyond fear. Beyond destiny. Follow Paul Atreides into the heart of Arrakis, where the fate of a universe hangs in the balance.'
                        : hero.description}
                    </p>
                    <div className="action-row">
                      <button
                        className="button light"
                        onClick={() => openFilm(hero, undefined, Boolean(hero.trailer))}
                      >
                        {hero.trailer ? <Play size={18} fill="currentColor" /> : <Info size={19} />}{' '}
                        {hero.trailer ? 'Watch trailer' : 'Explore film'}
                      </button>
                      <button className="button glass" onClick={() => openFilm(hero)}>
                        <Info size={19} /> More info
                      </button>
                      <button
                        className="icon-button glass hero-save"
                        aria-label={
                          heroSaved
                            ? 'Remove featured film from My List'
                            : 'Add featured film to My List'
                        }
                        aria-pressed={heroSaved}
                        onClick={() => library.toggle(hero)}
                      >
                        {heroSaved ? <Check /> : <Plus />}
                      </button>
                    </div>
                    <p className="hero-availability">
                      {availability(hero)}
                      <span> · </span>Curated by Cinemaze
                    </p>
                  </motion.div>

                  <div className="hero-bottom">
                    <span className="hero-index">
                      0{featured + 1}
                      <span> / 03</span>
                    </span>
                    <div className="hero-switches" aria-label="Choose featured film">
                      {[0, 1, 3].map((index, i) => (
                        <button
                          key={index}
                          className={featured === i ? 'selected' : ''}
                          aria-label={`Feature ${catalog[index].title}`}
                          aria-pressed={featured === i}
                          onClick={() => setFeatured(i)}
                        >
                          <span />
                        </button>
                      ))}
                    </div>
                    <span className="hero-caption">Good stories stay with you.</span>
                  </div>
                </section>

                <div className="home-collections">
                  {mounted && continueItems.length > 0 && (
                    <Row
                      rowKey="continue"
                      title="Continue watching"
                      films={continueItems.map((p) => p.film)}
                      history={profile.history}
                      onSelect={(f) => {
                        const item = continueItems.find((p) => p.film.id === f.id);
                        play(f, item?.episode);
                      }}
                      onMore={() => navigate('history')}
                    />
                  )}
                  <Row
                    rowKey="evening"
                    title="Worth your evening"
                    subtitle="Big worlds. Unforgettable stories."
                    films={catalog.slice(0, 6)}
                    onSelect={(f, sid) => openFilm(f, sid)}
                    onMore={() => navigate('movies')}
                  />
                  {mounted && recommendations.length > 0 && (
                    <Row
                      rowKey="rec"
                      title="More your kind of cinema"
                      subtitle="Based on the genres in your list and viewing history."
                      films={recommendations}
                      onSelect={(f, sid) => openFilm(f, sid)}
                    />
                  )}
                  <Row
                    rowKey="open"
                    title="Press play. Stay a while."
                    subtitle="Open films, ready to watch in full."
                    films={all.filter((f) => f.source)}
                    onSelect={(f, sid) => openFilm(f, sid)}
                  />
                  <section className="editorial-feature">
                    <img src={catalog[3].image} alt="" loading="lazy" />
                    <div className="editorial-shade" />
                    <div>
                      <h2>
                        Some worlds
                        <br />
                        change your perspective.
                      </h2>
                      <p>From the sands of Arrakis to the streets of Los Angeles.</p>
                      <button
                        className="button glass"
                        onClick={() => {
                          navigate('movies');
                          setTimeout(() => setGenre('Science Fiction'), 50);
                        }}
                      >
                        Explore the collection <ArrowUpRight size={17} />
                      </button>
                    </div>
                  </section>
                  <Row
                    rowKey="posters"
                    title="The art of getting lost"
                    subtitle="A closer look at the films in our collection."
                    films={catalog.slice(0, 6)}
                    portrait
                    onSelect={(f, sid) => openFilm(f, sid)}
                  />
                  <Row
                    rowKey="series"
                    title="Make it a series"
                    films={catalog.filter((f) => f.type === 'tv')}
                    onSelect={(f, sid) => openFilm(f, sid)}
                    onMore={() => navigate('tv')}
                  />
                </div>
              </motion.div>
            ) : view === 'settings' ? (
              <motion.div
                key="settings"
                variants={reduced ? undefined : PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <Account
                  user={cloud.user}
                  cloudReady={cloud.cloudReady}
                  status={cloud.status}
                  onImport={(film) => {
                    if (localObject.current) URL.revokeObjectURL(localObject.current);
                    localObject.current = film.source!;
                    play(film);
                  }}
                />
              </motion.div>
            ) : view === 'admin' ? (
              <motion.div
                key="admin"
                variants={reduced ? undefined : PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <Admin allowed={cloud.admin} onChange={() => setCatalogRevision((n) => n + 1)} />
              </motion.div>
            ) : (
              <motion.div
                key={`browse-${view}`}
                className="browse-page"
                variants={reduced ? undefined : PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <div className="browse-heading">
                  <div>
                    <h1>{titles[view]}</h1>
                    <p className="page-intro">
                      {view === 'list'
                        ? `${profile.list.length} saved ${profile.list.length === 1 ? 'title' : 'titles'} · ${profile.name}`
                        : view === 'popular' && !remote.length
                          ? 'Recent picks from our curated library. Connect TMDB for live trends.'
                          : view === 'history'
                            ? 'Your unfinished films, saved as you watch.'
                            : view === 'search'
                              ? 'Films, series, directors, and genres.'
                              : 'Find something that stays with you.'}
                    </p>
                  </div>
                  {view === 'list' && <Bookmark className="page-symbol" size={28} />}
                </div>

                {(view === 'search' || view === 'list') && (
                  <form
                    className="search-field glass"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setDebounced(query);
                      if (query.trim()) library.search(query.trim());
                    }}
                  >
                    <Search size={23} />
                    <input
                      ref={searchInput}
                      aria-label="Search films and shows"
                      placeholder={
                        view === 'list' ? 'Search your list' : 'Try a title, director, or genre…'
                      }
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {query && (
                      <button
                        className="icon-button"
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setQuery('')}
                      >
                        <X size={19} />
                      </button>
                    )}
                  </form>
                )}

                {view === 'search' && !query && library.recent.length > 0 && (
                  <div className="recent">
                    <span>Recent searches</span>
                    {library.recent.map((q) => (
                      <button className="button glass" key={q} onClick={() => setQuery(q)}>
                        <Clock3 size={15} />
                        {q}
                      </button>
                    ))}
                    <button className="text-link" onClick={library.clearSearch}>
                      Clear history
                    </button>
                  </div>
                )}

                {view !== 'history' && (
                  <div className="filters">
                    <SlidersHorizontal size={16} />
                    <select
                      aria-label="Genre"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                    >
                      <option>All genres</option>
                      {Array.from(new Set(sourceFilms.map((f) => f.genre)))
                        .sort()
                        .map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                    </select>
                    <select
                      aria-label="Release year"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                    >
                      <option>All years</option>
                      {Array.from(new Set(sourceFilms.map((f) => f.year)))
                        .sort((a, b) => b - a)
                        .map((y) => (
                          <option key={y}>{y}</option>
                        ))}
                    </select>
                    <select
                      aria-label="Language"
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                    >
                      <option>All languages</option>
                      {Array.from(new Set(sourceFilms.map((f) => f.language)))
                        .sort()
                        .map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                    </select>
                    <div className="filter-spacer" />
                    <label className="sort-label">
                      Sort by{' '}
                      <select
                        aria-label="Sort titles"
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                      >
                        <option value="featured">Featured</option>
                        <option value="newest">Release year</option>
                        <option value="title">Title A–Z</option>
                        {remote.length > 0 && <option value="popular">Popularity</option>}
                      </select>
                    </label>
                  </div>
                )}

                {loading && (
                  <>
                    <p className="loading-status" role="status">
                      Searching the live catalogue…
                    </p>
                    <div className="skeleton-grid" aria-hidden="true">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="skeleton-card" />
                      ))}
                    </div>
                  </>
                )}

                {notice && (
                  <p className="notice" role="status">
                    {notice} Showing the curated library.
                  </p>
                )}

                {results.length ? (
                  <div className="film-grid">
                    {results.map((f, i) => (
                      <Card
                        key={`${f.id}-${i}`}
                        rowKey={`grid-${view}`}
                        film={f}
                        onSelect={
                          view === 'history'
                            ? (filmItem) => {
                                const item = continueItems.find((p) => p.film.id === filmItem.id);
                                play(filmItem, item?.episode);
                              }
                            : (filmItem, sid) => openFilm(filmItem, sid)
                        }
                        progress={view === 'history' ? profile.history[f.id] : undefined}
                      />
                    ))}
                  </div>
                ) : (
                  !loading && (
                    <div className="empty">
                      {view === 'list' ? (
                        <Bookmark size={36} />
                      ) : view === 'history' ? (
                        <Clock3 size={36} />
                      ) : (
                        <Search size={36} />
                      )}
                      <h2>
                        {view === 'list'
                          ? 'Save something for later.'
                          : view === 'history'
                            ? 'Your next chapter starts here.'
                            : 'No titles found.'}
                      </h2>
                      <p>
                        {view === 'list'
                          ? 'Use the + on any film to make it yours.'
                          : view === 'history'
                            ? 'Start an open film and your progress will appear here.'
                            : 'Try another title or clear your filters.'}
                      </p>
                      <button
                        className="button glass"
                        onClick={() => {
                          setQuery('');
                          setGenre('All genres');
                          setYear('All years');
                          setLanguage('All languages');
                          if (view === 'list' || view === 'history') navigate('movies');
                        }}
                      >
                        {view === 'list' || view === 'history' ? 'Explore movies' : 'Clear filters'}
                      </button>
                    </div>
                  )
                )}
              </motion.div>
            )}
        </main>

        <footer className="site-footer">
          <div>
            <a href="#home" className="wordmark">
              cinemaze<span className="brand-period">.</span>
            </a>
            <p>A good night in.</p>
          </div>
          <nav aria-label="More">
            <a href="#history">Continue watching</a>
            <a href="#settings">
              <Settings2 size={15} /> Settings & account
            </a>
            {cloud.admin && <a href="#admin">Manage library</a>}
            <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">
              Film information by TMDB <ArrowUpRight size={13} />
            </a>
          </nav>
          <p className="attribution">
            Curated preview catalogue. Commercial titles are metadata or trailers only. Open films
            © Blender Foundation, shared under their respective Creative Commons licenses. This
            product uses the TMDB API but is not endorsed or certified by TMDB.
          </p>
        </footer>

        <nav className="mobile-nav glass" aria-label="Mobile navigation">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'search', label: 'Search', icon: Search },
              { id: 'popular', label: 'Discover', icon: Sparkles },
              { id: 'list', label: 'My List', icon: Bookmark },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                className={active ? 'active' : ''}
                aria-current={active ? 'page' : undefined}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={SPRINGS.tabIndicator}
                    className="mobile-nav-pill"
                    aria-hidden="true"
                  />
                )}
                <Icon size={20} />
                <span>{label}</span>
              </a>
            );
          })}
          <button onClick={() => setProfilesOpen(true)}>
            <UserRound size={20} />
            <span>Profile</span>
          </button>
        </nav>

        <CommandSearch
          open={commandOpen}
          films={all}
          onClose={() => setCommandOpen(false)}
          onSelect={(f) => openFilm(f)}
          onPlayOpen={(f) => play(f)}
        />

        {selected && (
          <Details
            film={selected}
            sharedLayoutId={selectedSharedId}
            startTrailer={startTrailer}
            onClose={() => {
              setSelected(null);
              setSelectedSharedId(undefined);
              setStartTrailer(false);
            }}
            onPlay={play}
          />
        )}

        {playback && (
          <Player
            key={`${playback.film.id}:${playback.episode?.id || ''}`}
            film={playback.film}
            episode={playback.episode}
            onClose={() => setPlayback(null)}
          />
        )}

        {profilesOpen && <Profiles onClose={() => setProfilesOpen(false)} />}

        {library.storageError && (
          <p className="storage-warning" role="alert">
            Browser storage is unavailable. Your changes may not survive a refresh.
          </p>
        )}
      </LayoutGroup>
    </MotionConfig>
  );
}
