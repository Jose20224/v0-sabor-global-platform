'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/use-user'

const KEY = 'sabor-global:favorites:v1'

type FavoritesContextValue = {
  favorites: string[]
  loaded: boolean
  error: boolean
  toggle: (slug: string) => Promise<void>
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null)

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, ready } = useUser()
  const [favorites, setFavorites] = useState<string[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const pending = useRef(new Set<string>())
  const syncId = useRef(0)

  useEffect(() => {
    if (!ready) return
    let active = true

    async function sync() {
      const currentSync = ++syncId.current
      setLoaded(false)
      setError(false)

      if (user && supabase) {
        const { data, error: loadError } = await supabase
          .from('sg_favorites')
          .select('recipe_slug')
          .eq('user_id', user.id)
        if (!active || currentSync !== syncId.current) return

        if (loadError) {
          setFavorites([])
          setError(true)
        } else {
          setFavorites((data || []).map(item => item.recipe_slug))
        }
      } else {
        try {
          const saved = JSON.parse(localStorage.getItem(KEY) || '[]')
          if (!active || currentSync !== syncId.current) return
          setFavorites(Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string') : [])
        } catch {
          if (!active || currentSync !== syncId.current) return
          setFavorites([])
          setError(true)
        }
      }

      if (active && currentSync === syncId.current) setLoaded(true)
    }

    setFavorites([])
    sync()
    window.addEventListener('sg:favorites', sync)
    window.addEventListener('storage', sync)
    return () => {
      active = false
      window.removeEventListener('sg:favorites', sync)
      window.removeEventListener('storage', sync)
    }
  }, [user?.id, ready])

  async function toggle(slug: string) {
    if (!ready || pending.current.has(slug)) return
    pending.current.add(slug)

    try {
      if (user && supabase) {
        const exists = favorites.includes(slug)
        const result = exists
          ? await supabase.from('sg_favorites').delete().eq('user_id', user.id).eq('recipe_slug', slug)
          : await supabase.from('sg_favorites').upsert({ user_id: user.id, recipe_slug: slug })
        if (result.error) throw result.error
      } else {
        const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
        const current: string[] = Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : []
        localStorage.setItem(KEY, JSON.stringify(current.includes(slug) ? current.filter(item => item !== slug) : [...current, slug]))
      }
      window.dispatchEvent(new Event('sg:favorites'))
    } catch {
      alert('No se pudo guardar el cambio. Inténtalo nuevamente.')
    } finally {
      pending.current.delete(slug)
    }
  }

  return <FavoritesContext.Provider value={{ favorites, loaded, error, toggle }}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
  const value = useContext(FavoritesContext)
  if (!value) throw new Error('FavoritesProvider missing')
  return value
}
