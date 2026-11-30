'use client'
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/use-user'
const KEY='sabor-global:followed:v1'
type FollowedContextValue={followed:string[];toggle:(slug:string)=>Promise<void>}
const FollowedContext=createContext<FollowedContextValue|null>(null)
export function FollowedProvider({children}:{children:React.ReactNode}){const {user,ready}=useUser();const [followed,setFollowed]=useState<string[]>([]);const pending=useRef(new Set<string>())
 useEffect(()=>{if(!ready)return;let active=true;async function sync(){if(user&&supabase){const {data,error}=await supabase.from('sg_followed_recipes').select('recipe_slug').eq('user_id',user.id);if(active&&!error)setFollowed((data||[]).map(x=>x.recipe_slug))}else{try{const saved=JSON.parse(localStorage.getItem(KEY)||'[]');if(active)setFollowed(Array.isArray(saved)?saved.filter((x):x is string=>typeof x==='string'):[])}catch{if(active)setFollowed([])}}}setFollowed([]);sync();window.addEventListener('sg:followed',sync);window.addEventListener('storage',sync);return()=>{active=false;window.removeEventListener('sg:followed',sync);window.removeEventListener('storage',sync)}},[user?.id,ready])
 async function toggle(slug:string){if(!ready||pending.current.has(slug))return;pending.current.add(slug);try{if(user&&supabase){const exists=followed.includes(slug);const result=exists?await supabase.from('sg_followed_recipes').delete().eq('user_id',user.id).eq('recipe_slug',slug):await supabase.from('sg_followed_recipes').insert({user_id:user.id,recipe_slug:slug});if(result.error)throw result.error}else{const raw=JSON.parse(localStorage.getItem(KEY)||'[]');const current:string[]=Array.isArray(raw)?raw.filter(x=>typeof x==='string'):[];localStorage.setItem(KEY,JSON.stringify(current.includes(slug)?current.filter(x=>x!==slug):[...current,slug]))}window.dispatchEvent(new Event('sg:followed'))}catch{alert('No se pudo guardar el cambio. Inténtalo nuevamente.')}finally{pending.current.delete(slug)}}
 return <FollowedContext.Provider value={{followed,toggle}}>{children}</FollowedContext.Provider>}
export function useFollowed(){const value=useContext(FollowedContext);if(!value)throw new Error('FollowedProvider missing');return value}
