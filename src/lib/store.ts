import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Film, Profile, Progress } from './types';
export const defaults = { reducedMotion: false, largeScreen: false, autoplay: false, subtitles: false };
const first: Profile = { id: 'local', name: 'You', color: '#a56b4c', list: [], history: {}, preferences: defaults };
type Library = {
  profiles: Profile[]; active: string; recent: string[]; storageError: boolean;
  setProfiles: (profiles: Profile[]) => void; select: (id: string) => void;
  addProfile: (name: string) => void; update: (patch: Partial<Profile>) => void;
  toggle: (film: Film) => void; progress: (key:string, progress:Progress) => void;
  forget: (key:string) => void; search: (query:string) => void; clearSearch:()=>void;
};
export const useLibrary = create<Library>()(persist((set,get) => ({
  profiles:[first], active:'local', recent:[], storageError:false,
  setProfiles: profiles => set({profiles: profiles.length ? profiles : [first], active:profiles[0]?.id ?? 'local'}),
  select: active => set({active}),
  addProfile: name => { const id=crypto.randomUUID(); set(s=>({profiles:[...s.profiles,{...first,id,name:name.trim().slice(0,30),color:['#a56b4c','#557c78','#6c729c','#96764a'][s.profiles.length%4],list:[],history:{},preferences:{...defaults}}],active:id})); },
  update: patch => set(s=>({profiles:s.profiles.map(p=>p.id===s.active?{...p,...patch}:p)})),
  toggle: film => { const p=get().profiles.find(p=>p.id===get().active); if(p) get().update({list:p.list.some(f=>f.id===film.id)?p.list.filter(f=>f.id!==film.id):[film,...p.list]}); },
  progress: (key,progress) => { const p=get().profiles.find(p=>p.id===get().active); if(p) get().update({history:{...p.history,[key]:progress}}); },
  forget: key => { const p=get().profiles.find(p=>p.id===get().active); if(p) {const history={...p.history};delete history[key];get().update({history});} },
  search: query => set(s=>({recent:[query,...s.recent.filter(q=>q!==query)].slice(0,6)})),
  clearSearch:()=>set({recent:[]}),
}),{name:'cinemaze-library-v2',storage:createJSONStorage(()=>({
  getItem:key=>typeof window==='undefined'?null:window.localStorage.getItem(key),
  setItem:(key,value)=>{try{localStorage.setItem(key,value);}catch{queueMicrotask(()=>{if(!useLibrary.getState().storageError)useLibrary.setState({storageError:true});});}},
  removeItem:key=>localStorage.removeItem(key),
})),partialize:s=>({profiles:s.profiles,active:s.active,recent:s.recent}),onRehydrateStorage:()=> (_state,error)=>{if(error) setTimeout(()=>useLibrary.setState({storageError:true}),0);}}));
