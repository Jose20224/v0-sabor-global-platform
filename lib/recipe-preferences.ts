export const cuisineOptions = [
  ['Italian','Italiana'],['Mexican','Mexicana'],['Japanese','Japonesa'],['Mediterranean','Mediterránea'],['Indian','India'],['French','Francesa'],['Spanish','Española'],['Chinese','China'],['Thai','Tailandesa'],['American','Estadounidense'],
  ['African','Africana'],['Asian','Asiática'],['British','Británica'],['Cajun','Cajún'],['Caribbean','Caribeña'],['Eastern European','Europea del Este'],['European','Europea'],['German','Alemana'],['Greek','Griega'],['Irish','Irlandesa'],['Jewish','Judía'],['Korean','Coreana'],['Latin American','Latinoamericana'],['Middle Eastern','Oriente Medio'],['Nordic','Nórdica'],['Southern','Sureña'],['Vietnamese','Vietnamita'],
] as const
export const intoleranceOptions = [['Gluten','Gluten'],['Dairy','Lácteos'],['Tree Nut','Frutos de árbol'],['Peanut','Maní'],['Egg','Huevo'],['Seafood','Mariscos'],['Shellfish','Crustáceos'],['Soy','Soja'],['Sesame','Sésamo'],['Wheat','Trigo'],['Grain','Cereales'],['Sulfite','Sulfitos']] as const
export const dietOptions = [['vegan','Vegano'],['vegetarian','Vegetariano'],['pescetarian','Pescetariano'],['ketogenic','Cetogénico'],['paleo','Paleo'],['whole30','Whole30']] as const
export const profileIntolerances = [
  ['Sin gluten',['Gluten']],['Sin lácteos',['Dairy']],['Sin frutos secos',['Tree Nut','Peanut']],['Sin frutos de árbol',['Tree Nut']],['Sin maní',['Peanut']],['Sin huevo',['Egg']],['Sin mariscos',['Seafood']],['Sin crustáceos',['Shellfish']],['Sin soja',['Soy']],['Sin sésamo',['Sesame']],['Sin trigo',['Wheat']],['Sin cereales',['Grain']],['Sin sulfitos',['Sulfite']],
] as const
export const cuisineMap: Record<string,string> = Object.fromEntries(cuisineOptions.map(([value,label])=>[label,value]))
const restrictionMap: Record<string,readonly string[]> = Object.fromEntries(profileIntolerances)
export const profileDiets: readonly string[] = dietOptions.map(([,label])=>label)
export type ProfilePreferences = { cuisine: string[]; restrictions: string[] }
export function mapPreferences(profile: ProfilePreferences) {
  const selected = Array.isArray(profile.restrictions) ? profile.restrictions.filter(x=>typeof x==='string') : []
  const cuisines = Array.isArray(profile.cuisine) ? profile.cuisine.filter(x=>typeof x==='string') : []
  const diets = dietOptions.filter(([,label])=>selected.includes(label))
  return {
    diet: diets[0]?.[0] || '',
    ignoredDiets: diets.slice(1).map(([,label])=>label),
    cuisines: Array.from(new Set(cuisines.flatMap(x=>cuisineMap[x]?[cuisineMap[x]]:[]))),
    intolerances: Array.from(new Set(selected.flatMap(x=>restrictionMap[x]||[]))),
    unknown: [...cuisines.filter(x=>!cuisineMap[x]), ...selected.filter(x=>!restrictionMap[x]&&!profileDiets.includes(x))],
  }
}
