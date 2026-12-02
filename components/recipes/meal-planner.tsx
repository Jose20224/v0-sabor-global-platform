'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Pencil,
  Plus,
  Search,
  Trash2,
  Utensils,
} from 'lucide-react'
import { recipes } from '@/lib/recipes'
import { useUser } from '@/lib/use-user'
import { supabase } from '@/lib/supabase'
import { useFavorites } from '@/lib/favorites'
import { addDays, formatDay, localDate, monday, recipeHref, legacyCandidates } from '@/lib/planner-date'

const GUEST_KEY = 'sabor-global:calendar:v2'
const LEGACY_KEY = 'sabor-global:planner:v1'
const types = {
  breakfast: 'Desayuno',
  lunch: 'Almuerzo',
  dinner: 'Cena',
  snack: 'Merienda',
  other: 'Otra comida',
} as const

type MealType = keyof typeof types
type Entry = {
  id: string
  recipe_key: string
  recipe_title: string
  scheduled_date: string
  scheduled_time: string | null
  meal_type: MealType
  legacy_ref: string | null
}
type Option = { key: string; title: string; image?: string; unavailable?: boolean }
type Form = { id: string; date: string; time: string; type: MealType; recipe: string }

const empty = (date: string): Form => ({ id: '', date, time: '', type: 'other', recipe: '' })
const demoKeys = new Set(recipes.map(recipe => recipe.slug))

function readGuest(): Entry[] {
  try {
    const value = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]')
    return Array.isArray(value)
      ? value.filter(item =>
        item &&
        typeof item.id === 'string' &&
        typeof item.scheduled_date === 'string' &&
        typeof item.recipe_key === 'string',
      )
      : []
  } catch {
    return []
  }
}

function readLegacy(): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch {
    return {}
  }
}

function recipeTitle(key: string) {
  return recipes.find(recipe => recipe.slug === key)?.title || key
}

function externalRecipeKey(key: string) {
  return /^(spoonacular|mealdb)-(\d+)$/.exec(key)
}

function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase()
}

export function MealPlanner({ initialRecipe = '' }: { initialRecipe?: string }) {
  const { user, ready } = useUser()
  const { favorites, loaded: favoritesLoaded, error: favoritesError } = useFavorites()
  const identity = user?.id || 'guest'
  const currentIdentity = useRef(identity)
  currentIdentity.current = identity

  const [week, setWeek] = useState(() => monday(localDate(new Date())))
  const [entries, setEntries] = useState<Entry[]>([])
  const [legacy, setLegacy] = useState<Record<string, string>>({})
  const [options, setOptions] = useState<Option[]>([])
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [optionsLoaded, setOptionsLoaded] = useState(false)
  const [savedSearch, setSavedSearch] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const formRef = useRef<HTMLElement>(null)
  const initialHandled = useRef(false)

  useEffect(() => {
    if (!form || !formRef.current) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    formRef.current.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })
  }, [!!form, form?.id])

  const dates = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(week, index)), [week])
  const savedKeys = useMemo(
    () => favorites.filter(key => !demoKeys.has(key)),
    [favorites],
  )

  const refresh = useCallback(async () => {
    if (!ready) return
    setLoaded(false)
    setError('')

    if (user && supabase) {
      const [calendar, old] = await Promise.all([
        supabase
          .from('sg_calendar_entries')
          .select('id,recipe_key,recipe_title,scheduled_date,scheduled_time,meal_type,legacy_ref')
          .eq('user_id', user.id)
          .order('scheduled_date'),
        supabase.from('sg_planner').select('plan').eq('user_id', user.id).maybeSingle(),
      ])
      if (currentIdentity.current !== identity) return
      if (calendar.error) {
        setEntries([])
        setError('No se pudo cargar el calendario. Inténtalo de nuevo.')
      } else {
        setEntries((calendar.data || []) as Entry[])
      }
      setLegacy(!old.error && old.data?.plan && typeof old.data.plan === 'object' ? old.data.plan : {})
    } else {
      if (currentIdentity.current !== identity) return
      setEntries(readGuest())
      setLegacy(readLegacy())
    }

    if (currentIdentity.current === identity) setLoaded(true)
  }, [ready, user, identity])

  useEffect(() => {
    let active = true
    if (!ready) return

    setEntries([])
    setLegacy({})
    setForm(null)
    setDeleting(null)
    setLoaded(false)

    async function load() {
      if (user && supabase) {
        const [calendar, old] = await Promise.all([
          supabase
            .from('sg_calendar_entries')
            .select('id,recipe_key,recipe_title,scheduled_date,scheduled_time,meal_type,legacy_ref')
            .eq('user_id', user.id)
            .order('scheduled_date'),
          supabase.from('sg_planner').select('plan').eq('user_id', user.id).maybeSingle(),
        ])
        if (!active) return
        if (calendar.error) {
          setError('No se pudo cargar el calendario. Inténtalo de nuevo.')
          setEntries([])
        } else {
          setError('')
          setEntries((calendar.data || []) as Entry[])
        }
        setLegacy(!old.error && old.data?.plan && typeof old.data.plan === 'object' ? old.data.plan : {})
      } else {
        if (!active) return
        setError('')
        setEntries(readGuest())
        setLegacy(readLegacy())
      }
      setLoaded(true)
    }

    load()
    return () => {
      active = false
    }
  }, [ready, user?.id])

  const keys = useMemo(() => {
    const currentEntry = form?.id ? entries.find(entry => entry.id === form.id) : undefined
    const legacyKeys = Object.values(legacy).filter(
      (key): key is string => typeof key === 'string' && key.length > 0 && !demoKeys.has(key),
    )
    return Array.from(new Set([
      ...savedKeys,
      ...legacyKeys,
      ...(initialRecipe ? [initialRecipe] : []),
      ...(currentEntry ? [currentEntry.recipe_key] : []),
    ])).sort().join(',')
  }, [savedKeys, legacy, initialRecipe, form?.id, entries])

  useEffect(() => {
    let active = true
    if (!favoritesLoaded) {
      setOptions([])
      setOptionsLoaded(false)
      return
    }

    setOptionsLoaded(false)
    async function loadOptions() {
      const keysToLoad = keys ? keys.split(',') : []
      const result = await Promise.all(keysToLoad.map(async key => {
        const existing = entries.find(entry => entry.recipe_key === key)
        const external = externalRecipeKey(key)

        if (!external) {
          if (existing) return { key, title: existing.recipe_title }
          const knownRecipe = recipes.find(recipe => recipe.slug === key)
          return { key, title: knownRecipe?.title || key, unavailable: !knownRecipe }
        }

        try {
          const response = await fetch(`/api/${external[1]}?id=${encodeURIComponent(external[2])}`)
          if (!response.ok) throw new Error('Recipe details unavailable')
          const data = await response.json()
          if (typeof data.title !== 'string' || !data.title.trim()) throw new Error('Recipe title unavailable')
          return {
            key,
            title: data.title.trim(),
            image: typeof data.image === 'string' ? data.image : undefined,
          }
        } catch {
          return {
            key,
            title: existing?.recipe_title || `${external[1] === 'spoonacular' ? 'Spoonacular' : 'TheMealDB'} · ${external[2]}`,
            unavailable: !existing,
          }
        }
      }))

      if (active) {
        setOptions(result)
        setOptionsLoaded(true)
      }
    }

    loadOptions()
    return () => {
      active = false
    }
  }, [keys, entries, favoritesLoaded])

  useEffect(() => {
    if (
      initialRecipe &&
      favoritesLoaded &&
      loaded &&
      optionsLoaded &&
      !initialHandled.current &&
      options.some(option => option.key === initialRecipe && !option.unavailable)
    ) {
      initialHandled.current = true
      setForm({ ...empty(localDate(new Date())), recipe: initialRecipe })
    }
  }, [initialRecipe, favoritesLoaded, loaded, optionsLoaded, options])

  const allOptions = useMemo(() => {
    const map = new Map<string, Option>()
    for (const option of options) map.set(option.key, option)

    const currentEntry = form?.id ? entries.find(entry => entry.id === form.id) : undefined
    if (form?.recipe && !map.has(form.recipe)) {
      map.set(form.recipe, {
        key: form.recipe,
        title: currentEntry?.recipe_title || recipeTitle(form.recipe),
      })
    }

    return Array.from(map.values()).sort((a, b) => a.title.localeCompare(b.title))
  }, [options, form?.recipe, form?.id, entries])

  const savedOptions = useMemo(() => {
    const query = normalizeText(savedSearch.trim())
    return allOptions.filter(option =>
      savedKeys.includes(option.key) &&
      (!query || normalizeText(option.title).includes(query)),
    )
  }, [allOptions, savedKeys, savedSearch])

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form || !ready || !loaded || busy || error) return

    const selected = allOptions.find(option => option.key === form.recipe)
    if (!selected || selected.unavailable || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setError('Selecciona una receta guardada y una fecha válidas.')
      return
    }

    setBusy(true)
    setError('')
    setMessage('')
    const old = entries.find(entry => entry.id === form.id)
    const entry: Entry = {
      id: form.id || crypto.randomUUID(),
      recipe_key: form.recipe,
      recipe_title: selected.title,
      scheduled_date: form.date,
      scheduled_time: form.time || null,
      meal_type: form.type,
      legacy_ref: old?.legacy_ref || null,
    }

    try {
      if (user && supabase) {
        const { error: saveError } = await supabase
          .from('sg_calendar_entries')
          .upsert({ ...entry, user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: 'id' })
        if (saveError) throw saveError
      } else {
        const next = [...readGuest().filter(item => item.id !== entry.id), entry]
        localStorage.setItem(GUEST_KEY, JSON.stringify(next))
      }

      if (currentIdentity.current === identity) {
        setForm(null)
        setWeek(monday(form.date))
        await refresh()
        if (currentIdentity.current === identity) setMessage('Comida guardada en tu semana.')
      }
    } catch {
      setError('No se pudo guardar la comida. Revisa tu conexión e inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(entry: Entry) {
    if (!ready || !loaded || busy || error) return
    setBusy(true)
    setError('')

    try {
      if (user && supabase) {
        const { error: removeError } = await supabase
          .from('sg_calendar_entries')
          .delete()
          .eq('id', entry.id)
          .eq('user_id', user.id)
        if (removeError) throw removeError
      } else {
        localStorage.setItem(GUEST_KEY, JSON.stringify(readGuest().filter(item => item.id !== entry.id)))
      }

      if (currentIdentity.current === identity) {
        setDeleting(null)
        await refresh()
        if (currentIdentity.current === identity) setMessage('Comida eliminada del calendario.')
      }
    } catch {
      setError('No se pudo quitar la comida. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function importWeek() {
    if (!ready || !loaded || !optionsLoaded || busy || error) return

    const candidates = legacyCandidates(legacy, week, entries.map(entry => entry.legacy_ref))
      .filter(({ key }) => !demoKeys.has(key))
      .map(({ key, ref, date }) => {
        const option = allOptions.find(item => item.key === key)
        return {
          id: crypto.randomUUID(),
          recipe_key: key,
          recipe_title: option?.title || recipeTitle(key),
          scheduled_date: date,
          scheduled_time: null,
          meal_type: 'other' as MealType,
          legacy_ref: ref,
          unavailable: !option || option.unavailable,
        }
      })

    if (candidates.some(candidate => candidate.unavailable)) {
      setError('No se pudieron verificar algunas recetas de la plantilla. Inténtalo de nuevo más tarde.')
      return
    }
    if (!candidates.length) {
      setMessage('La plantilla no tiene comidas pendientes para esta semana.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const validCandidates = candidates.map(({ unavailable, ...entry }) => entry)
      if (user && supabase) {
        const rows = validCandidates.map(entry => ({ ...entry, user_id: user.id }))
        const { error: importError } = await supabase
          .from('sg_calendar_entries')
          .upsert(rows, { onConflict: 'user_id,legacy_ref', ignoreDuplicates: true })
        if (importError) throw importError
      } else {
        const current = readGuest()
        const refs = new Set(current.map(entry => entry.legacy_ref))
        localStorage.setItem(
          GUEST_KEY,
          JSON.stringify([...current, ...validCandidates.filter(entry => !refs.has(entry.legacy_ref))]),
        )
      }

      if (currentIdentity.current === identity) {
        await refresh()
        if (currentIdentity.current === identity) setMessage('Plantilla copiada a la semana seleccionada.')
      }
    } catch {
      setError('No se pudo importar la plantilla. No se modificaron los datos anteriores.')
    } finally {
      setBusy(false)
    }
  }

  const mealsThisWeek = entries.filter(entry => dates.includes(entry.scheduled_date))
  const today = localDate(new Date())
  const buttonClass = 'rounded-full border border-[#ead8cf] bg-white px-4 py-2.5 text-sm font-bold text-[#6b4a37] transition hover:border-[#f47b25] disabled:cursor-not-allowed disabled:opacity-50'
  const inputClass = 'mt-2 w-full rounded-xl border border-[#ead8cf] bg-[#fffaf7] px-4 py-3 text-sm'

  function scheduleRecipe(option: Option) {
    if (option.unavailable) return
    const date = week === monday(today) ? today : week
    setMessage('')
    setForm({ ...empty(date), recipe: option.key })
  }

  return <div className="planner-workspace">
    <section className="planner-overview mb-7 overflow-hidden rounded-[26px] border border-[#ead8cf] bg-gradient-to-br from-white to-[#fff3eb] p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#e4742a] shadow-sm">
          <CalendarDays size={23}/>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold">Tu semana, organizada</h2>
              <p className="mt-1 text-sm leading-6 text-[#75685f]">
                Programa recetas guardadas con fecha, hora y tipo de comida.
                {user ? ' Tu calendario se guarda en tu cuenta.' : ' Tu calendario se guarda en este navegador.'}
              </p>
            </div>
            <div className="rounded-full bg-white px-4 py-2 text-sm font-bold text-[#8b5a3c]">
              {mealsThisWeek.length} {mealsThisWeek.length === 1 ? 'comida' : 'comidas'}
            </div>
          </div>
          <p className="mt-3 text-xs text-[#8b7467]">Las fechas y horas se muestran tal como las eliges, sin ajustes de zona horaria.</p>
          {favoritesError && <p role="status" className="mt-3 text-sm text-[#9a4600]">
            No se pudieron cargar tus recetas guardadas. Recarga la página para volver a intentarlo.
          </p>}
        </div>
      </div>
    </section>

    <div className="planner-layout grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
    <div className="planner-toolbar mb-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={() => setWeek(addDays(week, -7))} aria-label="Semana anterior">
          <ChevronLeft size={18}/>
        </button>
        <div className="min-w-[210px] px-2 text-center" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-wider text-[#a95725]">Semana del</p>
          <p className="font-extrabold">
            {formatDay(week, { day: 'numeric', month: 'short' })} – {formatDay(addDays(week, 6), { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <button type="button" className={buttonClass} onClick={() => setWeek(addDays(week, 7))} aria-label="Semana siguiente">
          <ChevronRight size={18}/>
        </button>
        <button type="button" className={buttonClass} onClick={() => setWeek(monday(today))}>Hoy</button>
      </div>
      <button
        type="button"
        disabled={!loaded || !favoritesLoaded || busy || !!error}
        onClick={() => setForm(empty(week === monday(today) ? today : week))}
        className="inline-flex items-center gap-2 rounded-full bg-[#f47b25] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#df691b] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus size={18}/> Agregar comida
      </button>
    </div>

    {Object.values(legacy).some(value => typeof value === 'string' && value && !demoKeys.has(value)) && <section className="mb-6 rounded-2xl border border-[#ead8cf] bg-[#fff7f1] p-5">
      <p className="text-sm font-bold">Tienes una plantilla semanal anterior</p>
      <p className="mt-1 text-sm leading-6 text-[#75685f]">
        Puedes copiar sus recetas guardadas a la semana actual. El plan anterior se conservará y las horas quedarán sin definir.
      </p>
      <button
        type="button"
        disabled={!loaded || !optionsLoaded || busy || !!error}
        onClick={importWeek}
        className={`${buttonClass} mt-3`}
      >
        Copiar plantilla a esta semana
      </button>
    </section>}

    {deleting && <section role="alert" className="mb-5 rounded-2xl border border-[#ead8cf] bg-white p-5">
      <p className="text-sm font-bold">¿Quitar {deleting.recipe_title} del calendario?</p>
      <div className="mt-3 flex gap-3">
        <button type="button" disabled={busy} onClick={() => remove(deleting)} className={buttonClass}>Sí, quitar</button>
        <button type="button" disabled={busy} onClick={() => setDeleting(null)} className={buttonClass}>Cancelar</button>
      </div>
    </section>}

    {error && <div role="alert" className="mb-5 rounded-xl bg-[#fff0e6] p-4 text-sm text-[#9a4600]">
      {error} <button type="button" onClick={() => { setError(''); refresh() }} className="font-bold underline">Reintentar</button>
    </div>}
    {message && <p role="status" className="mb-5 text-sm font-semibold text-[#79543e]">{message}</p>}

    {!loaded
      ? <p role="status" className="py-10 text-center text-sm text-[#75685f]">Cargando calendario…</p>
      : <div className="planner-week grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {dates.map(date => {
          const items = entries
            .filter(entry => entry.scheduled_date === date)
            .sort((a, b) => (a.scheduled_time || '99:99').localeCompare(b.scheduled_time || '99:99'))
          const isToday = date === today

          return <section
            key={date}
            className={`planner-day min-h-44 rounded-[24px] border p-5 transition ${isToday ? 'border-[#f2a16b] bg-[#fffaf6] shadow-[0_8px_24px_rgba(36,25,19,.055)]' : 'border-[#ead8cf] bg-white'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#a95725]">
                  {formatDay(date, { weekday: 'long' })}
                  {isToday && <span className="ml-2 rounded-full bg-[#fff0e6] px-2 py-1 text-[10px]">HOY</span>}
                </p>
                <h3 className="mt-1 text-lg font-extrabold">{formatDay(date, { day: 'numeric', month: 'long' })}</h3>
              </div>
              <button
                type="button"
                disabled={busy || !!error}
                onClick={() => setForm(empty(date))}
                aria-label={`Agregar comida al ${formatDay(date)}`}
                className="rounded-full p-2 text-[#b65316] transition hover:bg-[#fff0e6] disabled:opacity-50"
              >
                <Plus size={19}/>
              </button>
            </div>

            {items.length > 0
              ? <ul className="mt-4 space-y-3">
                {items.map(item => <li key={item.id} className="rounded-2xl bg-[#fff8f4] p-3.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#a95725]">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={13}/>{item.scheduled_time ? item.scheduled_time.slice(0, 5) : 'Hora sin definir'}
                    </span>
                    <span>{types[item.meal_type] || 'Otra comida'}</span>
                  </div>
                  <Link href={recipeHref(item.recipe_key)} className="mt-2 block text-sm font-bold leading-5 text-[#48352b] hover:underline">
                    {item.recipe_title}
                  </Link>
                  <div className="mt-3 flex gap-4 border-t border-[#f1e5de] pt-2.5">
                    <button
                      type="button"
                      disabled={busy || !!error}
                      onClick={() => setForm({
                        id: item.id,
                        date: item.scheduled_date,
                        time: item.scheduled_time?.slice(0, 5) || '',
                        type: item.meal_type,
                        recipe: item.recipe_key,
                      })}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#b65316] disabled:opacity-50"
                    >
                      <Pencil size={14}/> Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy || !!error}
                      onClick={() => setDeleting(item)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#8b6251] disabled:opacity-50"
                    >
                      <Trash2 size={14}/> Quitar
                    </button>
                  </div>
                </li>)}
              </ul>
              : <button
                type="button"
                disabled={busy || !!error}
                onClick={() => setForm(empty(date))}
                className="mt-4 flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#ead8cf] px-3 text-sm text-[#8b7467] transition hover:border-[#f2a16b] hover:bg-white disabled:opacity-50"
              >
                <Plus size={16}/> Sin comidas; agrega una
              </button>}
          </section>
        })}
      </div>}

    {form && <section ref={formRef} aria-labelledby="calendar-form-title" className="planner-form mt-8 scroll-mt-24 rounded-[26px] border border-[#ead8cf] bg-white p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fff0e6] text-[#c25712]">
          <Utensils size={19}/>
        </span>
        <div>
          <h2 id="calendar-form-title" className="text-xl font-extrabold">{form.id ? 'Editar comida' : 'Agregar a tu semana'}</h2>
          <p className="mt-1 text-sm text-[#75685f]">Elige una receta guardada y cuándo quieres prepararla.</p>
        </div>
      </div>

      {favoritesError && <p role="alert" className="mt-4 rounded-xl bg-[#fff0e6] p-3 text-sm text-[#9a4600]">
        Hubo un problema al leer tus favoritos. Recarga la página antes de guardar.
      </p>}
      {!favoritesLoaded
        ? <p role="status" className="mt-5 text-sm text-[#75685f]">Cargando tus recetas guardadas…</p>
        : <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold sm:col-span-2">
            Receta
            <select
              required
              value={form.recipe}
              onChange={event => setForm({ ...form, recipe: event.target.value })}
              className={inputClass}
            >
              <option value="">Selecciona una receta guardada</option>
              {allOptions.map(option => <option key={option.key} value={option.key} disabled={option.unavailable}>
                {option.title}{option.unavailable ? ' (no disponible ahora)' : ''}
              </option>)}
            </select>
          </label>

          {optionsLoaded && !savedKeys.length && !form.recipe && <div className="rounded-xl bg-[#fff8f4] p-4 text-sm leading-6 text-[#75685f] sm:col-span-2">
            Aún no tienes recetas guardadas disponibles. Explora el catálogo, guarda una en favoritos y aparecerá aquí.
            <Link href="/recipes" className="ml-1 font-bold text-[#b65316] underline">Explorar recetas</Link>
          </div>}
          {options.some(option => option.unavailable) && <p role="status" className="text-xs leading-5 text-[#8b6251] sm:col-span-2">
            Algunas recetas guardadas no se pudieron consultar. No se podrán programar hasta que vuelvan a estar disponibles.
          </p>}
          {!optionsLoaded && <p role="status" className="text-xs text-[#75685f] sm:col-span-2">Cargando nombres de recetas…</p>}

          <label className="text-sm font-bold">
            Fecha
            <input required type="date" value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} className={inputClass}/>
          </label>
          <label className="text-sm font-bold">
            Hora opcional
            <input type="time" value={form.time} onChange={event => setForm({ ...form, time: event.target.value })} className={inputClass}/>
          </label>
          <label className="text-sm font-bold">
            Tipo de comida
            <select value={form.type} onChange={event => setForm({ ...form, type: event.target.value as MealType })} className={inputClass}>
              {Object.entries(types).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={busy || !!error || favoritesError || !optionsLoaded || !form.recipe || allOptions.find(option => option.key === form.recipe)?.unavailable}
              className="inline-flex items-center gap-2 rounded-full bg-[#f47b25] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#df691b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check size={17}/>{busy ? 'Guardando…' : form.id ? 'Guardar cambios' : 'Agregar a la semana'}
            </button>
            <button type="button" disabled={busy} onClick={() => setForm(null)} className={buttonClass}>Cancelar</button>
            <Link href="/recipes" className="text-sm font-bold text-[#b65316]">Buscar recetas para guardar</Link>
          </div>
        </form>}
    </section>}
      </div>

      <aside className="planner-saved xl:sticky xl:top-6 xl:self-start">
        <section className="rounded-[26px] border border-[#ead8cf] bg-white p-5 shadow-[0_8px_24px_rgba(36,25,19,.045)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[.13em] text-[#bd571a]">Tu colección</p>
              <h2 className="mt-1 text-lg font-extrabold">Recetas guardadas</h2>
            </div>
            {favoritesLoaded && !favoritesError && <span className="rounded-full bg-[#fff0e6] px-3 py-1 text-xs font-bold text-[#a94b11]">
              {savedKeys.length}
            </span>}
          </div>
          <p className="mt-2 text-sm leading-6 text-[#75685f]">Busca una favorita y agrégala a la semana sin volver al catálogo.</p>

          <label className="relative mt-4 block">
            <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9b887d]"/>
            <input
              type="search"
              value={savedSearch}
              onChange={event => setSavedSearch(event.target.value)}
              disabled={!favoritesLoaded || favoritesError || !savedKeys.length}
              placeholder="Buscar receta..."
              aria-label="Buscar en recetas guardadas"
              className="w-full rounded-full border border-[#ead8cf] bg-[#fffaf7] py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-[#f47b25] disabled:opacity-60"
            />
          </label>

          {!favoritesLoaded && <p role="status" className="mt-5 text-sm text-[#75685f]">Cargando tus recetas guardadas…</p>}
          {favoritesLoaded && favoritesError && <p role="alert" className="mt-5 rounded-xl bg-[#fff0e6] p-3 text-sm leading-5 text-[#9a4600]">
            No se pudieron cargar tus favoritas. Recarga la página para volver a intentarlo.
          </p>}
          {favoritesLoaded && !favoritesError && !savedKeys.length && <div className="mt-5 rounded-2xl bg-[#fff8f4] p-4 text-center">
            <Utensils size={22} className="mx-auto text-[#d46b25]"/>
            <p className="mt-2 text-sm font-bold text-[#48352b]">Tu colección está vacía</p>
            <p className="mt-1 text-xs leading-5 text-[#75685f]">Guarda recetas en favoritos para programarlas rápidamente.</p>
            <Link href="/recipes" className="mt-3 inline-flex rounded-full bg-[#f47b25] px-4 py-2 text-xs font-bold text-white hover:bg-[#df691b]">
              Explorar recetas
            </Link>
          </div>}
          {favoritesLoaded && !favoritesError && savedKeys.length > 0 && !optionsLoaded && <p role="status" className="mt-5 text-sm text-[#75685f]">
            Cargando recetas…
          </p>}
          {favoritesLoaded && !favoritesError && optionsLoaded && savedOptions.length > 0 && <ul className="mt-4 divide-y divide-[#f1e5de]">
            {savedOptions.map(option => <li key={option.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#fff0e6]">
                {option.image
                  ? <img src={option.image} alt="" loading="lazy" className="h-full w-full object-cover"/>
                  : <div className="flex h-full w-full items-center justify-center text-[#c76a30]"><Utensils size={18}/></div>}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-bold leading-5 text-[#48352b]" title={option.title}>{option.title}</p>
                {option.unavailable && <p className="mt-1 text-xs text-[#8b6251]">No disponible ahora</p>}
              </div>
              <button
                type="button"
                disabled={option.unavailable || !loaded || !!error}
                onClick={() => scheduleRecipe(option)}
                aria-label={`Programar ${option.title}`}
                title="Programar esta receta"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#ead8cf] text-[#b65316] transition hover:border-[#f47b25] hover:bg-[#fff0e6] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus size={17}/>
              </button>
            </li>)}
          </ul>}
          {favoritesLoaded && !favoritesError && optionsLoaded && savedKeys.length > 0 && savedOptions.length === 0 && <p className="mt-5 rounded-xl bg-[#fff8f4] p-3 text-sm text-[#75685f]">
            No encontramos recetas que coincidan con “{savedSearch}”.
          </p>}
          {savedKeys.length > 4 && <Link href="/my-recipes" className="mt-4 inline-flex text-sm font-bold text-[#b65316] hover:underline">
            Ver todas mis recetas
          </Link>}
        </section>
      </aside>
    </div>
  </div>
}
