import { mkdir, writeFile } from 'node:fs/promises';
import { rawCatalog as catalog } from '../src/lib/catalog.ts';
await mkdir('public/art',{recursive:true});
const map={}, credits=[];
for (const film of catalog) {
  for (const [kind,url] of [['backdrop',film.image],['poster',film.poster]]) {
    let response=await fetch(url);let origin=url;
    if(!response.ok){console.log(`${film.title} ${kind}: ${response.status}; using verified poster`);origin=film.poster;response=await fetch(origin);}
    if(!response.ok)throw new Error(`${film.title}: no artwork available (${response.status})`);
    const file=`art/${film.id}-${kind}.jpg`;await writeFile(`public/${file}`,Buffer.from(await response.arrayBuffer()));
    map[url]=`./${file}`;credits.push({file,origin,credit:film.credit||`TMDB promotional artwork for ${film.title}`});
  }
}
await writeFile('src/lib/artwork.json',JSON.stringify(map,null,2)+'\n');
await writeFile('public/art/credits.json',JSON.stringify(credits,null,2)+'\n');
console.log(`Cached ${credits.length} verified images.`);
