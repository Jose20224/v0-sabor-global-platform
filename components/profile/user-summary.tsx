'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Bookmark, CalendarDays, Heart } from 'lucide-react'
import { localDate, formatDay, recipeHref } from '@/lib/planner-date'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/use-user'

type Entry = { id: string; recipe_key: string; recipe_title: string; scheduled_date: string; scheduled_time: string | null }
type Result<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; value: T }
type Calendar = { count: number; entries: Entry[] }
const loading = { state: 'loading' } as const
const failed = { state: 'error' } as const
const guestKeys = { favorites: 'sabor-global:favorites:v1', followed: 'sabor-global:followed:v1', calendar: 'sabor-global:calendar:v2' }

function readArray(key: string): unknown[] {
  const value: unknown = JSON.parse(localStorage.getItem(key) || '[]')
  if (!Array.isArray(value)) throw new Error('Datos no válidos')
  return value
}
function validEntry(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') return false
  const e = value as Record<string, unknown>
  return typeof e.id === 'string' && typeof e.recipe_key === 'string' && typeof e.recipe_title === 'string' && typeof e.scheduled_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.scheduled_date) && (e.scheduled_time == null || typeof e.scheduled_time === 'string')
}
function sortEntries(a: Entry, b: Entry) {
  return a.scheduled_date.localeCompare(b.scheduled_date) || (a.scheduled_time || '99:99').localeCompare(b.scheduled_time || '99:99') || a.id.localeCompare(b.id)
}

export function UserSummary() {
  const { user, ready } = useUser()
  return <SummaryContent key={ready ? user?.id || 'guest' : 'loading'} ready={ready} identity={user?.id}/>
}

function SummaryContent({ready, identity}:{ready:boolean; identity:string | undefined}) {
  const [favorites, setFavorites] = useState<Result<number>>(loading)
  const [followed, setFollowed] = useState<Result<number>>(loading)
  const [calendar, setCalendar] = useState<Result<Calendar>>(loading)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!ready) return
    let active = true
    let generation = 0
    async function refresh() {
      const current = ++generation
      setFavorites(loading); setFollowed(loading); setCalendar(loading)
      const today = localDate(new Date())
      if (!identity) {
        try { const value = readArray(guestKeys.favorites).filter(x => typeof x === 'string'); if (active && current === generation) setFavorites({ state: 'ready', value: new Set(value).size }) } catch { if (active && current === generation) setFavorites(failed) }
        try { const value = readArray(guestKeys.followed).filter(x => typeof x === 'string'); if (active && current === generation) setFollowed({ state: 'ready', value: new Set(value).size }) } catch { if (active && current === generation) setFollowed(failed) }
        try { const entries = readArray(guestKeys.calendar).filter(validEntry).filter(e => e.scheduled_date >= today).sort(sortEntries); if (active && current === generation) setCalendar({ state: 'ready', value: { count: entries.length, entries: entries.slice(0, 3) } }) } catch { if (active && current === generation) setCalendar(failed) }
        return
      }
      if (!supabase) { setFavorites(failed); setFollowed(failed); setCalendar(failed); return }
      try {
        const [favoriteResult, followedResult, calendarResult] = await Promise.all([
          supabase.from('sg_favorites').select('recipe_slug', { count: 'exact', head: true }).eq('user_id', identity),
          supabase.from('sg_followed_recipes').select('recipe_slug', { count: 'exact', head: true }).eq('user_id', identity),
          supabase.from('sg_calendar_entries').select('id,recipe_key,recipe_title,scheduled_date,scheduled_time', { count: 'exact' }).eq('user_id', identity).gte('scheduled_date', today).order('scheduled_date').order('scheduled_time', { nullsFirst: false }).order('id').limit(3),
        ])
        if (!active || current !== generation) return
        setFavorites(favoriteResult.error || favoriteResult.count === null ? failed : { state: 'ready', value: favoriteResult.count })
        setFollowed(followedResult.error || followedResult.count === null ? failed : { state: 'ready', value: followedResult.count })
        setCalendar(calendarResult.error || calendarResult.count === null ? failed : { state: 'ready', value: { count: calendarResult.count, entries: (calendarResult.data || []).filter(validEntry) } })
      } catch {
        if (active && current === generation) { setFavorites(failed); setFollowed(failed); setCalendar(failed) }
      }
    }
    refresh()
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    window.addEventListener('storage', refresh)
    window.addEventListener('sg:favorites', refresh)
    window.addEventListener('sg:followed', refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => { active = false; generation++; window.removeEventListener('storage', refresh); window.removeEventListener('sg:favorites', refresh); window.removeEventListener('sg:followed', refresh); document.removeEventListener('visibilitychange', onVisible) }
  }, [ready, identity, retry])

  const cards = [
    { label: identity ? 'Recetas favoritas' : 'Favoritos', value: favorites, icon: Heart, href: '/my-recipes', description: identity ? 'Tu colección de favoritas' : 'Revisa y gestiona tus recetas favoritas.' },
    { label: 'Recetas seguidas', value: followed, icon: Bookmark, href: '/my-recipes?tab=seguidas', description: identity ? 'Recetas para volver a consultar' : 'Encuentra las recetas que sigues.' },
    { label: identity ? 'Comidas programadas' : 'Calendario de comidas', value: calendar.state === 'ready' ? { state: 'ready' as const, value: calendar.value.count } : calendar, icon: CalendarDays, href: '/planner', description: identity ? 'Desde hoy en tu calendario' : 'Planifica tus comidas de la semana.' },
  ]
  const hasError = favorites.state === 'error' || followed.state === 'error' || calendar.state === 'error'
  return <section aria-labelledby="user-summary-title" className="profile-summary mb-10 rounded-lg border border-[#ead8cf] bg-white p-6 sm:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="user-summary-title" className="text-2xl font-extrabold">{ready && !identity ? "Accesos rápidos" : "Tu resumen"}</h2><p className="mt-2 text-sm leading-6 text-[#75685f]">{!ready ? 'Preparando tu espacio…' : identity ? 'Un vistazo a las recetas y comidas guardadas en tu cuenta.' : 'Un vistazo a los datos guardados en este navegador.'}</p></div>{ready && !identity && <Link href="/login" className="text-sm font-bold text-[#b65316] hover:underline">Iniciar sesión</Link>}</div>
    <div className="mt-6 grid gap-4 sm:grid-cols-3">{cards.map(({label,value,icon:Icon,href,description})=><Link key={label} href={href} className="rounded-2xl border border-[#f1e2d9] bg-[#fffaf7] p-5 transition hover:border-[#f47b25]"><div className="flex items-center justify-between gap-3"><Icon size={20} className="text-[#b65316]"/><ArrowRight size={16} className="text-[#b65316]"/></div><p className="mt-4 text-3xl font-extrabold" aria-label={value.state === 'ready' ? `${value.value} ${label}` : `${label}: ${value.state === 'error' ? 'no disponible' : 'cargando'}`}>{value.state === 'ready' ? value.value : value.state === 'error' ? '—' : '…'}</p><p className="mt-1 text-sm font-bold">{label}</p><p className="mt-1 text-xs leading-5 text-[#75685f]">{description}</p></Link>)}</div>
    {hasError && <p role="alert" className="mt-5 text-sm text-[#b65316]">No se pudieron cargar algunos datos. <button type="button" onClick={()=>setRetry(x=>x+1)} className="font-bold underline">Volver a intentar</button></p>}
    <div className={`profile-calendar mt-7 border-t border-[#ead8cf] pt-6 ${ready && !identity && calendar.state === "ready" && calendar.value.entries.length === 0 ? "guest-calendar-empty" : ""}`}><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-base font-extrabold">En tu calendario</h3><Link href="/planner" className="text-sm font-bold text-[#b65316] hover:underline">Ver calendario</Link></div>{calendar.state === 'loading' ? <p role="status" className="mt-4 text-sm text-[#75685f]">Cargando comidas programadas…</p> : calendar.state === 'error' ? <p className="mt-4 text-sm text-[#75685f]">El calendario no está disponible en este momento.</p> : calendar.value.entries.length === 0 ? <p className="mt-4 text-sm leading-6 text-[#75685f]">Aún no tienes comidas programadas desde hoy. <Link href="/planner" className="font-bold text-[#b65316] hover:underline">Planifica una comida</Link>.</p> : <ul className="mt-3 divide-y divide-[#f1e5de]">{calendar.value.entries.map(entry=><li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><Link href={recipeHref(entry.recipe_key)} className="font-bold text-[#48352b] hover:text-[#b65316]">{entry.recipe_title}</Link><span className="text-sm capitalize text-[#75685f]">{formatDay(entry.scheduled_date)}{entry.scheduled_time ? ` · ${entry.scheduled_time.slice(0,5)}` : ' · Sin hora'}</span></li>)}</ul>}</div>
  </section>
}
