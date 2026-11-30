'use client'

import Link from 'next/link'
import { Clock3, Heart, UsersRound } from 'lucide-react'
import { useFavorites } from '@/lib/favorites'
import type { SpoonRecipe } from '@/lib/spoonacular'

export function SpoonCard({ recipe, returnTo }: { recipe: SpoonRecipe; returnTo?: string }) {
  const { favorites, toggle } = useFavorites()
  const key = `spoonacular-${recipe.id}`
  const saved = favorites.includes(key)
  const recipeUrl = `/recipes/spoonacular/${recipe.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`

  return <article className="overflow-hidden rounded-[26px] border border-[#ead8cf] bg-white shadow-sm">
    <div className="relative aspect-[5/3] bg-[#f6e6dd]">
      <Link href={recipeUrl} aria-label={`Ver ${recipe.title}`}>
        {recipe.image && <img src={recipe.image} alt={recipe.title} loading="lazy" className="h-full w-full object-cover"/>}
      </Link>
      <button
        type="button"
        onClick={() => toggle(key)}
        aria-pressed={saved}
        aria-label={saved ? 'Quitar de favoritos' : 'Guardar en favoritos'}
        className="absolute right-4 top-4 rounded-full bg-white p-3 shadow"
      >
        <Heart size={19} className={saved ? 'fill-[#f47b25] text-[#f47b25]' : 'text-[#6f625b]'}/>
      </button>
    </div>
    <div className="p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-[#bd571a]">{recipe.dishTypes?.[0] || 'Receta'} · Spoonacular</p>
      <Link href={recipeUrl} className="mt-2 block text-xl font-extrabold hover:text-[#c25712]">{recipe.title}</Link>
      <div className="mt-5 flex gap-4 text-sm text-[#75685f]">
        {typeof recipe.readyInMinutes === 'number' && <span className="flex items-center gap-1"><Clock3 size={16}/>{recipe.readyInMinutes} min</span>}
        {typeof recipe.servings === 'number' && <span className="flex items-center gap-1"><UsersRound size={16}/>{recipe.servings} porciones</span>}
      </div>
    </div>
  </article>
}
