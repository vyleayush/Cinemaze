export function filterFilms(films, { query = '', genre = 'All genres', year = 'All years', language = 'All languages', sort = 'featured' } = {}) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const result = films.filter(f => terms.every(term => [f.title, f.description, f.genre, f.director, ...(f.cast || [])].filter(Boolean).join(' ').toLowerCase().includes(term)) && (genre === 'All genres' || f.genre === genre) && (year === 'All years' || String(f.year) === year) && (language === 'All languages' || f.language === language));
  if (sort === 'newest') result.sort((a,b) => b.year-a.year);
  if (sort === 'title') result.sort((a,b) => a.title.localeCompare(b.title));
  if (sort === 'popular') result.sort((a,b) => (b.popularity || 0)-(a.popularity || 0));
  return result;
}
export function unfinished(history) { return Object.values(history).filter(p => p.seconds > 3 && p.duration > 0 && p.seconds / p.duration < .95).sort((a,b) => b.updated-a.updated); }
export function recommend(films, list, history) {
  const interests = [...list, ...Object.values(history).map(p => p.film)];
  if (!interests.length) return [];
  const genres = interests.map(f => f.genre);
  const watched = new Set(Object.values(history).map(p => p.film.id));
  return films.filter(f => genres.includes(f.genre) && !watched.has(f.id) && !list.some(s => s.id === f.id)).sort((a,b) => genres.filter(g=>g===b.genre).length-genres.filter(g=>g===a.genre).length);
}
