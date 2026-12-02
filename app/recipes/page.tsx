import type { Metadata } from 'next'
import { CatalogSearch } from '@/components/recipes/catalog-search'
import { searchRecipesWithSuggestions, SpoonError } from '@/lib/spoonacular'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Explorar recetas' }

type Params = Record<string, string | string[] | undefined>

export default async function RecipesPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const read = (key: string) => typeof params[key] === 'string' ? (params[key] as string).slice(0, key === 'cuisine' ? 500 : 100) : ''
  const filters = {
    q: read('q'),
    type: read('type'),
    diet: read('diet'),
    cuisine: read('cuisine'),
    time: read('time'),
  }
  const initialIntolerances = read('intolerances').split(',').filter(Boolean).slice(0, 12)
  const rawPage = Number(read('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 83) : 1
  let result: Awaited<ReturnType<typeof searchRecipesWithSuggestions>> | null = null
  let error = ''

  try {
    result = await searchRecipesWithSuggestions({
      query: filters.q,
      type: filters.type,
      diet: filters.diet,
      cuisine: filters.cuisine,
      maxReadyTime: filters.time,
      intolerances: initialIntolerances,
      offset: (page - 1) * 12,
    })
  } catch (reason) {
    error = reason instanceof SpoonError ? reason.message : 'No se pudo cargar el catálogo.'
  }

  return <main className="recipes-page">
    <section className="recipes-intro border-b border-[#ead8cf] bg-[#fff0e6]/45">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-7 lg:px-10">
        <span className="text-xs font-extrabold uppercase tracking-widest text-[#bd571a]">Gastronomía sin fronteras</span>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-6xl">Encuentra tu próxima receta.</h1>
        <p className="mt-5 max-w-2xl leading-8 text-[#6b5b52]">
          Explora el catálogo de Spoonacular, combina filtros y descubre ingredientes, preparación y nutrición. El contenido del proveedor está principalmente en inglés.
        </p>
      </div>
    </section>
    <div className="recipes-content mx-auto max-w-7xl px-5 py-12 sm:px-7 lg:px-10">
      <CatalogSearch
        key={JSON.stringify({ filters, page, initialIntolerances })}
        initial={filters}
        initialIntolerances={initialIntolerances}
        initialResult={result}
        initialError={error}
        initialPage={page}
      />
      <p className="mt-8 text-xs text-[#75685f]">
        Las clasificaciones alimentarias y los valores nutricionales son orientativos. Comprueba siempre ingredientes y alérgenos.
      </p>
    </div>
  </main>
}
