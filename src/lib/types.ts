export type Episode = { id: string; title: string; description: string; image: string; season: number; number: number; minutes?: number; source?: string };
export type Film = {
  id: string; title: string; year: number; genre: string; type: 'movie' | 'tv';
  description: string; image: string; poster: string; minutes?: number; classification?: string;
  director?: string; cast?: string[]; language: string; source?: string; trailer?: string;
  license?: string; credit?: string; tmdb?: number; episodes?: Episode[]; seasons?: number;
  popularity?: number; rating?: number;
};
export type Progress = { seconds: number; duration: number; updated: number; film: Film; episode?: Episode };
export type Preferences = { reducedMotion: boolean; largeScreen: boolean; autoplay: boolean; subtitles: boolean };
export type Profile = { id: string; name: string; color: string; list: Film[]; history: Record<string, Progress>; preferences: Preferences };
export type View = 'home' | 'movies' | 'tv' | 'popular' | 'list' | 'search' | 'history' | 'settings' | 'admin';
