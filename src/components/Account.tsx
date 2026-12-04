'use client';
import { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Check, Plus, LogOut, Cloud, Monitor, Upload } from 'lucide-react';
import { supabase } from '@/lib/services';
import { defaults, useLibrary } from '@/lib/store';
import type { Film, Profile } from '@/lib/types';
import Dialog from './Dialog';

export function useCloud() {
  const [user,setUser]=useState<User|null>(null);const [ready,setReady]=useState(false);const [status,setStatus]=useState('Saved on this device');const [admin,setAdmin]=useState(false);const identity=useRef<string|null>(null);
  useEffect(()=>{if(!supabase)return;const client=supabase;const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{setUser(session?.user??null);});return()=>subscription.unsubscribe();},[]);
  useEffect(()=>{setReady(false);setAdmin(false);let live=true;if(!supabase||!user){if(identity.current){useLibrary.getState().setProfiles([{id:'local',name:'You',color:'#a56b4c',list:[],history:{},preferences:{...defaults}}]);identity.current=null;}setStatus('Saved on this device');return;}
    identity.current=user.id;const client=supabase;setStatus('Loading your profiles…');
    async function load(){const {data,error}=await client.from('profiles').select('*').eq('owner_id',user!.id).order('created_at');if(!live)return;if(error){setStatus('Cloud profiles could not load. Sign out and retry.');return;}
      const profiles:Profile[]=data?.map(row=>({...row.state,id:row.id,name:row.name,color:row.color,preferences:{...defaults,...row.state?.preferences},list:row.state?.list||[],history:row.state?.history||{}}))||[];
      if(!profiles.length)profiles.push({id:crypto.randomUUID(),name:'You',color:'#a56b4c',list:[],history:{},preferences:{...defaults}});
      useLibrary.getState().setProfiles(profiles);setReady(true);setStatus('Synced with your account');
      const role=await client.rpc('is_admin');if(live)setAdmin(role.data===true);
    }void load();return()=>{live=false;};
  },[user?.id]);
  useEffect(()=>{if(!ready||!user||!supabase)return;const client=supabase;const owner=user.id;let timer:ReturnType<typeof setTimeout>;let alive=true;let pending:Profile[]|null=null;
    const flush=()=>{if(!pending)return;const batch=pending;pending=null;void client.from('profiles').upsert(batch.map(p=>({id:p.id,owner_id:owner,name:p.name,color:p.color,state:{list:p.list,history:p.history,preferences:p.preferences}}))).then(({error})=>{if(alive)setStatus(error?'Sync failed. Changes are still saved on this device.':'Synced with your account');});};
    const unsubscribe=useLibrary.subscribe((state,previous)=>{if(state.profiles===previous.profiles)return;pending=state.profiles;setStatus('Saving…');clearTimeout(timer);timer=setTimeout(flush,700);});
    pending=useLibrary.getState().profiles;flush();
    return()=>{unsubscribe();clearTimeout(timer);flush();alive=false;};
  },[ready,user?.id]);
  return {user,admin,status,cloudReady:ready};
}

export function Profiles({onClose}:{onClose:()=>void}) {
  const library=useLibrary();const [name,setName]=useState('');
  return <Dialog title="Choose a profile" onClose={onClose}><div className="settings-dialog"><h2>Who’s watching?</h2><p className="muted">A list and a little world of your own.</p><div className="profile-grid">{library.profiles.map(p=><button key={p.id} className="profile-choice" onClick={()=>{library.select(p.id);onClose();}}><span className="profile-face" style={{background:p.color}}>{p.name.slice(0,1).toUpperCase()}{p.id===library.active&&<Check className="profile-check" size={18}/>}</span><span>{p.name}</span></button>)}</div>{library.profiles.length<5&&<form onSubmit={e=>{e.preventDefault();if(name.trim()){library.addProfile(name);onClose();}}}><label htmlFor="new-profile">Add a profile</label><div className="inline-form"><input id="new-profile" value={name} onChange={e=>setName(e.target.value)} maxLength={30} placeholder="Profile name" required/><button className="button glass" type="submit"><Plus size={18}/> Add</button></div></form>}<p className="small muted">Profiles share this device or account. They are not password-protected.</p></div></Dialog>;
}

export default function Account({user,status,cloudReady,onImport}:{user:User|null;status:string;cloudReady:boolean;onImport:(f:Film)=>void}) {
  const library=useLibrary();const profile=library.profiles.find(p=>p.id===library.active)!;
  const [mode,setMode]=useState<'login'|'signup'|'reset'|'password'>('login');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [name,setName]=useState(profile.name);
  useEffect(()=>setName(profile.name),[profile.id,profile.name]);
  useEffect(()=>{if(!supabase)return;const {data:{subscription}}=supabase.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY')setMode('password');});return()=>subscription.unsubscribe();},[]);
  async function submit(e:React.FormEvent<HTMLFormElement>) {e.preventDefault();if(!supabase)return;setBusy(true);setMessage('');const data=new FormData(e.currentTarget);const email=String(data.get('email')||'');const password=String(data.get('password')||'');try{
    const redirect=location.origin+location.pathname;
    const result=mode==='signup'?await supabase.auth.signUp({email,password,options:{emailRedirectTo:redirect}}):mode==='reset'?await supabase.auth.resetPasswordForEmail(email,{redirectTo:redirect}):mode==='password'?await supabase.auth.updateUser({password}):await supabase.auth.signInWithPassword({email,password});
    setMessage(result.error?result.error.message:mode==='signup'?'Check your email to confirm your account.':mode==='reset'?'If this email has an account, a reset link is on its way.':mode==='password'?'Password updated.':'Signed in.');if(!result.error&&mode==='password')setMode('login');
  }catch{setMessage('Could not connect. Check your connection and try again.');}finally{setBusy(false);}}
  return <div className="settings-page"><h1>Make yourself at home.</h1><p className="page-intro">Your profile, playback, and preferences.</p><section className="settings-section"><div><h2>Profile</h2><p>{status}</p></div><form className="inline-form" onSubmit={e=>{e.preventDefault();if(name.trim())library.update({name:name.trim()});}}><input aria-label="Profile name" value={name} onChange={e=>setName(e.target.value)} maxLength={30} required/><button className="button glass">Save name</button></form></section>
    <section className="settings-section"><div><h2>Playback & display</h2><p>These preferences apply to {profile.name}.</p></div><div className="setting-options">{([{key:'autoplay',label:'Start playback when opening a film',description:'Off by default. Your browser may still require a click.'},{key:'subtitles',label:'Prefer subtitles',description:'Enable subtitle tracks when you import them.'},{key:'reducedMotion',label:'Reduce motion',description:'Keep transitions quiet and remove movement.'},{key:'largeScreen',label:'Large-screen mode',description:'Larger cards and controls for viewing at a distance.'}] as const).map(o=><label key={o.key} className="setting"><span><strong>{o.label}</strong><small>{o.description}</small></span><input type="checkbox" role="switch" checked={profile.preferences[o.key]} onChange={e=>library.update({preferences:{...profile.preferences,[o.key]:e.target.checked}})}/></label>)}</div></section>
    <section className="settings-section"><div><h2>Your own cinema</h2><p>Play a video from your device. Files stay on your device.</p></div><label className="button glass file-control"><Upload size={18}/> Open a video<input type="file" accept="video/mp4,video/webm,video/ogg" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(!['video/mp4','video/webm','video/ogg'].includes(file.type)){setMessage('Choose an MP4, WebM, or Ogg video.');return;}onImport({id:`local-${file.name}-${file.size}`,title:file.name.replace(/\.[^.]+$/,''),year:new Date(file.lastModified).getFullYear(),genre:'Your videos',type:'movie',description:'A video opened from your device.',image:'',poster:'',language:'Original audio',source:URL.createObjectURL(file),credit:'Local file. Reopen the file to resume after leaving this session.'});}}/></label></section>
    <section className="settings-section"><div><h2>Account</h2><p><Cloud size={15}/> {supabase?'Keep your profiles across devices.':'Cloud accounts are not connected in this preview.'}</p></div><div className="account-form">{!supabase?<p className="muted"><Monitor size={18}/> Your watchlist and progress are saved in this browser. Cloud sign-in becomes available after Supabase is configured.</p>:user&&mode!=='password'?<><p>{user.email}</p><p className="small muted">{cloudReady?'Your profiles are connected.':status}</p><button className="button glass" onClick={async()=>{const {error}=await supabase!.auth.signOut();if(error)setMessage(error.message);}}><LogOut size={17}/> Sign out</button></>:<form onSubmit={submit}><h3>{mode==='login'?'Sign in':mode==='signup'?'Create an account':mode==='password'?'Set a new password':'Reset your password'}</h3>{mode!=='password'&&<label>Email<input name="email" type="email" autoComplete="email" required/></label>}{mode!=='reset'&&<label>Password<input name="password" type="password" minLength={8} autoComplete={mode==='login'?'current-password':'new-password'} required/></label>}<button className="button primary" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':mode==='signup'?'Create account':mode==='password'?'Update password':'Send reset link'}</button><div className="auth-links">{mode!=='login'&&<button type="button" className="text-link" onClick={()=>setMode('login')}>Sign in instead</button>}{mode==='login'&&<><button type="button" className="text-link" onClick={()=>setMode('signup')}>Create account</button><button type="button" className="text-link" onClick={()=>setMode('reset')}>Forgot password?</button></>}</div></form>}</div></section>{message&&<p role="status" className="notice">{message}</p>}
  </div>;
}
