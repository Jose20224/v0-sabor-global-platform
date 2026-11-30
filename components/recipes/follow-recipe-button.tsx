'use client'
import { Bookmark } from 'lucide-react'
import { useFollowed } from '@/lib/followed'
export function FollowRecipeButton({recipeKey}:{recipeKey:string}) {
 const {followed,toggle}=useFollowed(); const active=followed.includes(recipeKey)
 return <div className="mt-8"><button type="button" aria-pressed={active} onClick={()=>toggle(recipeKey)} className="inline-flex items-center gap-2 rounded-full border border-[#e7cbb9] bg-white px-6 py-3 text-sm font-bold text-[#a94b11] hover:bg-[#fff0e6]"><Bookmark size={18} className={active?'fill-current':''}/>{active?'Dejar de seguir receta':'Seguir receta'}</button><p className="mt-2 text-xs text-[#75685f]">Seguir guarda esta receta en una lista independiente de tus favoritas.</p></div>
}
