import type { Film, Progress } from './types';
export function filterFilms(films: Film[], options?: {query?:string; genre?:string; year?:string; language?:string; sort?:string}): Film[];
export function unfinished(history: Record<string,Progress>): Progress[];
export function recommend(films: Film[], list: Film[], history: Record<string,Progress>): Film[];
