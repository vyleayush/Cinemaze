import { createClient } from '@supabase/supabase-js';
import type { Film, Episode } from './types';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url,key) : null;
export const metadataConfigured = Boolean(supabase);
type TMDBFilm = {id:number;title?:string;name?:string;release_date?:string;first_air_date?:string;overview:string;backdrop_path?:string;poster_path?:string;media_type?:string;genre_ids?:number[];genres?:{name:string}[];runtime?:number;original_language:string;popularity?:number;vote_average?:number;number_of_seasons?:number;credits?:{cast:{name:string}[];crew:{name:string;job:string}[]};videos?:{results:{site:string;key:string;type:string;official:boolean}[]}};
const genres: Record<number,string>={28:'Action',12:'Adventure',16:'Animation',35:'Comedy',18:'Drama',99:'Documentary',878:'Science Fiction',53:'Thriller',10765:'Science Fiction',10759:'Action'};
export function fromTMDB(f:TMDBFilm, type:'movie'|'tv'='movie'):Film {
  const image = f.backdrop_path ? `https://image.tmdb.org/t/p/w1280${f.backdrop_path}` : '';
  return {id:`tmdb-${type}-${f.id}`,tmdb:f.id,title:f.title||f.name||'Untitled',year:Number((f.release_date||f.first_air_date||'').slice(0,4)),genre:f.genres?.[0]?.name||genres[f.genre_ids?.[0]||0]||'Other',type,description:f.overview,image,poster:f.poster_path?`https://image.tmdb.org/t/p/w500${f.poster_path}`:image,language:f.original_language,minutes:f.runtime,popularity:f.popularity,rating:f.vote_average,seasons:f.number_of_seasons,director:f.credits?.crew.find(c=>c.job==='Director')?.name,cast:f.credits?.cast.slice(0,6).map(c=>c.name),trailer:f.videos?.results.find(v=>v.site==='YouTube'&&v.type==='Trailer'&&v.official)?.key};
}
export async function metadata(path:string, query='') {
  if(!supabase) throw new Error('Live catalogue is not connected. You can still browse the curated library.');
  const {data,error}=await supabase.functions.invoke('metadata',{body:{path,query}});
  if(error || data?.error) throw new Error('The live catalogue is unavailable. Please try again.');
  return data;
}
export async function loadDetails(film:Film):Promise<Film> {
  if(!film.tmdb || !supabase) return film;
  const data=await metadata(`${film.type}/${film.tmdb}`);
  return {...film,...fromTMDB(data,film.type),id:film.id,source:film.source,license:film.license};
}
export async function loadSeason(film:Film, season:number):Promise<Episode[]> {
  if(!film.tmdb) return film.episodes?.filter(e=>e.season===season)||[];
  const data=await metadata(`tv/${film.tmdb}/season/${season}`);
  return data.episodes.map((e:{id:number;name:string;overview:string;still_path?:string;episode_number:number;runtime?:number})=>({id:String(e.id),title:e.name,description:e.overview,image:e.still_path?`https://image.tmdb.org/t/p/w500${e.still_path}`:film.image,season,number:e.episode_number,minutes:e.runtime}));
}
