import { FollowRecipeButton } from '@/components/recipes/follow-recipe-button'
import { RecipeComments } from '@/components/recipes/recipe-comments'
import { NutritionPanel } from '@/components/recipes/nutrition-panel'
import { SpoonCard } from '@/components/recipes/spoon-card'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Clock3, Utensils, UsersRound } from 'lucide-react'
import { getRecipe, getRecipeEquipment, SpoonError } from '@/lib/spoonacular'
import type { SpoonEquipment, SpoonRecipe } from '@/lib/spoonacular'

function safeUrl(value?: string) {
  try {
    const url = new URL(value || '')
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

function catalogReturnPath(value?: string) {
  const origin = 'https://sabor-global.invalid'
  try {
    const url = new URL(value || '/recipes', origin)
    if (url.origin !== origin || url.pathname !== '/recipes') return '/recipes'
    return `${url.pathname}${url.search}`
  } catch {
    return '/recipes'
  }
}

function uniqueEquipment(items: SpoonEquipment[]) {
  const equipment = new Map<string, SpoonEquipment>()

  for (const item of items) {
    const name = item.localizedName?.trim() || item.name.trim()
    if (!name) continue

    const key = name.toLocaleLowerCase()
    if (!equipment.has(key)) equipment.set(key, { ...item, localizedName: name })
  }

  return [...equipment.values()]
}

function ingredientAmount(item: NonNullable<SpoonRecipe['extendedIngredients']>[number]) {
  if (item.original?.trim()) return item.original.trim()
  const amount = typeof item.amount === 'number' && Number.isFinite(item.amount)
    ? new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(item.amount)
    : ''

  return [amount, item.unit, item.nameClean || item.name].filter(Boolean).join(' ')
}

function metricAmount(item: NonNullable<SpoonRecipe['extendedIngredients']>[number]) {
  const metric = item.measures?.metric
  if (typeof metric?.amount !== 'number' || !Number.isFinite(metric.amount) || !metric.unitShort) return null

  return `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(metric.amount)} ${metric.unitShort}`
}

const dietLabels: Record<string, string> = {
  'gluten free': 'Sin gluten',
  'dairy free': 'Sin lácteos',
  'low fodmap': 'Bajo en FODMAP',
  'whole30': 'Whole30',
  'primal': 'Primal',
  'paleolithic': 'Paleolítica',
  'lacto ovo vegetarian': 'Ovolactovegetariana',
  'lacto vegetarian': 'Lactovegetariana',
  'ovo vegetarian': 'Ovovegetariana',
}

export default async function SpoonDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ returnTo?: string | string[] }>
}) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  const returnTo = catalogReturnPath(typeof query.returnTo === 'string' ? query.returnTo : undefined)
  let recipe: SpoonRecipe | null

  try {
    recipe = await getRecipe(id)
  } catch {
    return <main className="mx-auto max-w-5xl px-5 py-20">
      <h1 className="text-2xl font-bold">No se pudo cargar la receta</h1>
      <p className="mt-3 text-[#75685f]">Comprueba la conexión o inténtalo más tarde.</p>
      <Link href={returnTo} className="mt-5 inline-block font-bold text-[#b65316]">Volver al catálogo</Link>
    </main>
  }

  if (!recipe) notFound()

  const steps = (recipe.analyzedInstructions || [])
    .flatMap(instruction => instruction.steps || [])
    .filter(step => typeof step.step === 'string' && step.step.trim())
  let equipment = uniqueEquipment(steps.flatMap(step => step.equipment || []))
  let equipmentUnavailable = false

  if (!equipment.length) {
    try {
      equipment = uniqueEquipment(await getRecipeEquipment(id))
    } catch (error) {
      equipmentUnavailable = !(error instanceof SpoonError && error.status === 404)
    }
  }

  const source = safeUrl(recipe.sourceUrl) || safeUrl(recipe.spoonacularSourceUrl)
  const tags = Array.from(new Set([
    ...(recipe.vegetarian ? ['Vegetariana'] : []),
    ...(recipe.vegan ? ['Vegana'] : []),
    ...(recipe.glutenFree ? ['Sin gluten'] : []),
    ...(recipe.dairyFree ? ['Sin lácteos'] : []),
    ...(recipe.diets || []).map(diet => dietLabels[diet.toLowerCase()] || diet),
  ]))
  const ingredients = recipe.extendedIngredients || []

  return <main className="recipe-detail recipe-detail-spoon mx-auto max-w-6xl px-5 py-8 sm:px-7">
    <Link href={returnTo} className="inline-flex items-center gap-2 text-sm font-bold text-[#b65316] hover:underline">
      <ArrowLeft size={17}/> Volver al catálogo
    </Link>

    <section className="detail-hero mt-7 grid items-center gap-7 lg:grid-cols-[1.05fr_.95fr]">
      <div className="rounded-[30px] border border-[#ead8cf] bg-gradient-to-br from-white to-[#fff3eb] p-6 sm:p-8">
        <p className="text-xs font-extrabold uppercase tracking-[.15em] text-[#bd571a]">
          {recipe.cuisines?.join(' · ') || 'Receta internacional'}
        </p>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{recipe.title}</h1>

        <div className="mt-6 flex flex-wrap gap-3">
          {typeof recipe.readyInMinutes === 'number' && <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#6b5b52]">
            <Clock3 size={17} className="text-[#d46b25]"/> {recipe.readyInMinutes} min en total
          </span>}
          {typeof recipe.servings === 'number' && <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#6b5b52]">
            <UsersRound size={17} className="text-[#d46b25]"/> {recipe.servings} porciones
          </span>}
        </div>

        {((typeof recipe.preparationMinutes === 'number' && recipe.preparationMinutes >= 0) || (typeof recipe.cookingMinutes === 'number' && recipe.cookingMinutes >= 0)) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#75685f]">
          {typeof recipe.preparationMinutes === 'number' && recipe.preparationMinutes >= 0 && <span>Preparación: {recipe.preparationMinutes} min</span>}
          {typeof recipe.cookingMinutes === 'number' && recipe.cookingMinutes >= 0 && <span>Cocción: {recipe.cookingMinutes} min</span>}
        </div>}

        {recipe.dishTypes?.length ? <p className="mt-4 text-xs leading-6 text-[#75685f]"><span className="font-bold">Tipo de plato:</span> {recipe.dishTypes.join(', ')} (idioma original)</p> : null}
        {tags.length > 0 && <div className="mt-5 flex flex-wrap gap-2">
          {tags.map(tag => <span key={tag} className="rounded-full bg-[#fff0e6] px-3 py-1.5 text-xs font-bold text-[#a94b11]">{tag}</span>)}
        </div>}

        <p className="mt-5 text-sm leading-6 text-[#75685f]">
          Información proporcionada por Spoonacular en su idioma original. Los datos pueden estar incompletos; revisa ingredientes y alérgenos antes de cocinar.
        </p>
        {source && <a href={source} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-bold text-[#b65316] underline">
          Ver receta original{recipe.sourceName ? ` en ${recipe.sourceName}` : ''}
        </a>}
      </div>

      {recipe.image && <img src={recipe.image} alt={recipe.title} className="aspect-[5/4] w-full rounded-[30px] object-cover"/>}
    </section>

    <nav className="detail-quicklinks" aria-label="Secciones de la receta"><a href="#ingredientes">Ingredientes</a><a href="#preparacion">Preparación</a><a href="#nutricion">Nutrición</a><Link href={`/planner?recipe=spoonacular-${recipe.id}`}>Planificar receta</Link></nav>
    <div className="detail-content mt-9 grid items-start gap-6 lg:grid-cols-[.8fr_1.2fr]">
      <div className="space-y-6">
        <section id="ingredientes" className="detail-panel detail-ingredients rounded-[26px] border border-[#ead8cf] bg-white p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-extrabold">Ingredientes</h2>
            {typeof recipe.servings === 'number' && <span className="text-xs text-[#75685f]">{recipe.servings} porciones</span>}
          </div>
          {ingredients.length > 0 ? <ul className="mt-5 divide-y divide-[#f4e7e0]">
            {ingredients.map((item, index) => {
              const metric = metricAmount(item)
              return <li key={`${item.name || item.original || 'ingredient'}-${index}`} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#d46b25]"/>
                <div className="min-w-0">
                  <p className="text-sm leading-6 text-[#48352b]">{ingredientAmount(item) || 'Cantidad no indicada'}</p>
                  {metric && <p className="mt-1 text-xs text-[#8b7467]">Medida métrica reportada: {metric}</p>}
                </div>
              </li>
            })}
          </ul> : <p className="mt-4 text-sm text-[#75685f]">El proveedor no incluye ingredientes para esta receta.</p>}
        </section>

        <section className="rounded-[26px] border border-[#ead8cf] bg-white p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <Utensils size={20} className="text-[#d46b25]"/>
            <h2 className="text-xl font-extrabold">Materiales y utensilios</h2>
          </div>
          {equipment.length > 0 ? <ul className="mt-4 flex flex-wrap gap-2">
            {equipment.map(item => <li key={item.id ?? item.name} className="rounded-full bg-[#fff6f0] px-3 py-2 text-sm font-semibold text-[#6b5b52]">
              {item.localizedName || item.name}
            </li>)}
          </ul> : <p className="mt-3 text-sm leading-6 text-[#75685f]">
            {equipmentUnavailable
              ? 'No fue posible consultar los utensilios. Puedes revisar la receta original.'
              : 'Spoonacular no especifica materiales para esta receta.'}
          </p>}
        </section>
      </div>

      <div className="space-y-6">
        <section id="preparacion" className="detail-panel detail-steps rounded-[26px] border border-[#ead8cf] bg-white p-6 sm:p-7">
          <h2 className="text-2xl font-extrabold">Preparación paso a paso</h2>
          {steps.length > 0 ? <ol className="mt-5 space-y-5">
            {steps.map((step, index) => {
              const stepEquipment = uniqueEquipment(step.equipment || [])
              return <li key={`${step.number}-${index}`} className="flex gap-4 border-b border-[#f4e7e0] pb-5 last:border-0 last:pb-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff0e6] text-sm font-extrabold text-[#b65312]">{index + 1}</span>
                <div className="min-w-0">
                  <p className="text-sm leading-7 text-[#48352b]">{step.step}</p>
                  {step.ingredients?.length ? <p className="mt-2 text-xs leading-5 text-[#75685f]"><span className="font-bold">Ingredientes de este paso:</span> {step.ingredients.filter(item=>typeof item.name==='string' && item.name.trim()).map(item=>item.name).join(', ')}</p> : null}
                  {typeof step.length?.number === 'number' && step.length.number > 0 && <p className="mt-2 text-xs text-[#75685f]"><span className="font-bold">Tiempo indicado:</span> {step.length.number} {step.length.unit || ''}</p>}
                  {stepEquipment.length > 0 && <p className="mt-2 text-xs text-[#75685f]">
                    <span className="font-bold">Usa:</span> {stepEquipment.map(item => item.localizedName || item.name).join(', ')}
                  </p>}
                </div>
              </li>
            })}
          </ol> : <p className="mt-4 text-sm leading-6 text-[#75685f]">
            No hay pasos disponibles aquí. {source ? 'Consulta la receta original para ver la preparación.' : ''}
          </p>}
        </section>

        <section id="nutricion" className="detail-panel rounded-[26px] border border-[#ead8cf] bg-white p-6 sm:p-7">
          <h2 className="mb-5 text-2xl font-extrabold">Información nutricional</h2>
          <NutritionPanel nutrients={recipe.nutrition?.nutrients || []}/>
        </section>
      </div>
    </div>

    <div className="mt-7 flex flex-wrap items-center gap-3">
      <Link href={`/planner?recipe=spoonacular-${recipe.id}`} className="inline-flex rounded-full bg-[#f47b25] px-6 py-3 text-sm font-bold text-white hover:bg-[#df691b]">
        Planificar esta receta
      </Link>
      <span className="text-xs text-[#75685f]">Las cantidades y las medidas son las reportadas por el proveedor.</span>
    </div>

    <div className="mt-8 max-w-sm">
      <h2 className="mb-3 text-sm font-bold">Guardar para después</h2>
      <SpoonCard recipe={{id:recipe.id,title:recipe.title,image:recipe.image,readyInMinutes:recipe.readyInMinutes,servings:recipe.servings}}/>
    </div>

    <FollowRecipeButton recipeKey={`spoonacular-${recipe.id}`}/>
    <RecipeComments recipeKey={`spoonacular-${recipe.id}`}/>
  </main>
}
