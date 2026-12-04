import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterFilms, unfinished, recommend } from '../src/lib/library.mjs';
const films=[{id:'a',title:'Dune',genre:'Science Fiction',year:2024,language:'English',director:'Denis Villeneuve'},{id:'b',title:'Arrival',genre:'Science Fiction',year:2016,language:'English'},{id:'c',title:'Sintel',genre:'Animation',year:2010,language:'English'}];
test('search matches all query terms across title, genre and director',()=>{assert.deepEqual(filterFilms(films,{query:'dune denis'}).map(f=>f.id),['a']);assert.equal(filterFilms(films,{query:'none'}).length,0);});
test('genre, year and language filters compose',()=>{assert.deepEqual(filterFilms(films,{genre:'Science Fiction',year:'2016',language:'English'}).map(f=>f.id),['b']);assert.equal(filterFilms(films,{language:'French'}).length,0);});
test('sort does not mutate the catalogue',()=>{assert.deepEqual(filterFilms(films,{sort:'title'}).map(f=>f.id),['b','a','c']);assert.deepEqual(films.map(f=>f.id),['a','b','c']);});
test('continue watching excludes completed, unstarted and invalid progress',()=>{const history={a:{seconds:20,duration:100,updated:1},b:{seconds:99,duration:100,updated:2},c:{seconds:1,duration:100,updated:3},d:{seconds:4,duration:0,updated:4},e:{seconds:80,duration:100,updated:5}};assert.deepEqual(unfinished(history).map(p=>p.updated),[5,1]);});
test('recommendations require actual interests and exclude watched or saved films',()=>{assert.deepEqual(recommend(films,[],{}),[]);assert.deepEqual(recommend(films,[films[0]],{}).map(f=>f.id),['b']);assert.deepEqual(recommend(films,[films[0]],{b:{film:films[1]}}),[]);});
