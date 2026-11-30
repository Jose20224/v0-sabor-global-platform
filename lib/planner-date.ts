export function localDate(date:Date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
export function parseDate(value:string){const [y,m,d]=value.split('-').map(Number);return new Date(y,m-1,d,12)}
export function addDays(value:string,days:number){const d=parseDate(value);d.setDate(d.getDate()+days);return localDate(d)}
export function monday(value:string){const d=parseDate(value);return addDays(value,-((d.getDay()+6)%7))}
export function formatDay(value:string,options:Intl.DateTimeFormatOptions={weekday:'long',day:'numeric',month:'short'}){return new Intl.DateTimeFormat('es',{...options}).format(parseDate(value))}
export function recipeHref(key:string){if(/^spoonacular-\d+$/.test(key))return '/recipes/spoonacular/'+key.slice(12);if(/^mealdb-\d+$/.test(key))return '/recipes/mealdb/'+key.slice(7);return '/recipes/'+encodeURIComponent(key)}

export function legacyCandidates(plan:Record<string,string>,week:string,existingRefs:(string|null)[]){const days=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];const known=new Set(existingRefs);return days.flatMap((day,i)=>{const key=plan[day];const ref='weekly-v1:'+week+':'+i;return typeof key==='string'&&key&&!known.has(ref)?[{key,ref,date:addDays(week,i)}]:[]})}
