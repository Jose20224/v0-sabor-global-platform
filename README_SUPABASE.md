# Integración de Supabase

La URL y la clave publicable se configuran mediante `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Copia `.env.example` a `.env.local` y completa ambos valores si no están configurados. Nunca uses una clave secreta o service_role en variables públicas.

El esquema remoto tiene una migración llamada `sabor_global_private_user_data` que crea `sg_profiles`, `sg_favorites` y `sg_planner`, con RLS por usuario. Los datos del invitado permanecen en el navegador, separados de los de las cuentas; no se transfieren automáticamente al iniciar sesión.

En Supabase Auth, configura la URL del sitio y permite las URLs de redirección de cada entorno, incluyendo `/profile` para confirmación y `/update-password` para recuperación. En desarrollo normalmente serán `http://localhost:3000/profile` y `http://localhost:3000/update-password`. Antes de producción configura un proveedor SMTP y el dominio público. Comprueba registro, confirmación, inicio y recuperación usando una dirección de correo real.

El catálogo actual sigue siendo de demostración. La publicación de recetas por usuarios, gestión de imágenes y moderación todavía no están implementadas.

## Catálogo de recetas

El catálogo utiliza TheMealDB. En desarrollo usa la clave de prueba pública 1; para una instalación de producción se debe configurar MEALDB_API_KEY con una clave propia autorizada por el proveedor. Sin ella el catálogo mostrará un mensaje de servicio no configurado. Los datos se muestran en su idioma original y se mantienen separados de la comunidad. Las recetas de demostración anteriores se conservan para no romper favoritos ni planes existentes.

## Spoonacular

Configura `SPOONACULAR_API_KEY` en `.env.local` para desarrollo y como variable privada de servidor en producción; nunca la publiques ni uses el prefijo NEXT_PUBLIC. El catálogo consulta Spoonacular desde el servidor, almacena las respuestas temporalmente y puede alcanzar la cuota del plan. El contenido está principalmente en inglés. Los favoritos de TheMealDB se conservan y requieren su configuración anterior para mostrarse. Las etiquetas y nutrientes son orientativos y no sustituyen la revisión de ingredientes y alérgenos.

## Catálogo de recetas

El catálogo utiliza TheMealDB. En desarrollo usa la clave de prueba pública 1; para una instalación de producción se debe configurar MEALDB_API_KEY con una clave propia autorizada por el proveedor. Sin ella el catálogo mostrará un mensaje de servicio no configurado. Los datos se muestran en su idioma original y se mantienen separados de la comunidad. Las recetas de demostración anteriores se conservan para no romper favoritos ni planes existentes.

## Spoonacular

Configura `SPOONACULAR_API_KEY` en `.env.local` para desarrollo y como variable privada de servidor en producción; nunca la publiques ni uses el prefijo NEXT_PUBLIC. El catálogo consulta Spoonacular desde el servidor, almacena las respuestas temporalmente y puede alcanzar la cuota del plan. El contenido está principalmente en inglés. Los favoritos de TheMealDB se conservan y requieren su configuración anterior para mostrarse. Las etiquetas y nutrientes son orientativos y no sustituyen la revisión de ingredientes y alérgenos.

## Calendario por fecha y hora

La migración remota `20261130145611_calendar_and_private_community_drafts` crea `sg_calendar_entries` con seguridad por usuario. El calendario guarda fecha y hora local por separado; no aplica conversión de zona horaria. Las personas sin sesión usan `sabor-global:calendar:v2` en el navegador. Los datos de invitado y cuenta permanecen separados.

La plantilla semanal anterior (`sg_planner` o `sabor-global:planner:v1`) se conserva. El usuario puede copiarla explícitamente a la semana visible; las comidas se importan sin hora y no se duplican si se repite la operación para la misma semana.

La misma migración crea `sg_community_recipes`, `sg_community_ingredients` y `sg_community_steps` como borradores con RLS, sin permisos para `anon` ni `authenticated`. No hay publicación ni acceso público habilitado. La migración figura en el historial remoto de Supabase; todavía no existe un archivo de migración local en el repositorio.

## Preferencias aplicadas a la búsqueda

En Explorar recetas, «Usar mis preferencias» carga las cocinas y restricciones guardadas en la cuenta o, como invitado, en este navegador. Los filtros se muestran para revisión y solo se aplican al seleccionar «Buscar recetas». Las cocinas compatibles se combinan como alternativas; las preferencias no admitidas se informan. Si el perfil contiene Vegano y Vegetariano se usa Vegano. «Sin frutos secos» activa tanto Tree Nut como Peanut, que el usuario puede ajustar por separado.

Las búsquedas personalizadas se envían mediante POST al servidor y no se guardan en URL ni en la caché de Next.js; los filtros seleccionados se transmiten a Spoonacular. Las etiquetas no garantizan la ausencia de alérgenos ni contaminación cruzada.

## Comentarios en recetas

Las migraciones remotas `20261130152912_recipe_comments` y `20261130153827_recipe_comments_validate_text` crean y validan los comentarios de recetas. Los comentarios son públicos; solo las cuentas autenticadas pueden escribir y modificar o borrar sus propios mensajes. El texto admite hasta 1000 caracteres y el nombre mostrado se guarda al publicar. La moderación y los reportes aún no están implementados. Las migraciones están registradas en Supabase, pero todavía no cuentan con archivos locales en el repositorio.

## Foto de perfil y recetas seguidas

La migración remota `profile_photos_and_followed_recipes` crea `sg_followed_recipes` con acceso exclusivo a su propietario. Las recetas seguidas son independientes de `sg_favorites`; los datos de invitado se guardan por separado en el navegador. Seguir una receta permite encontrarla de nuevo y no genera notificaciones.

El bucket privado `sg-profile-photos` permite únicamente a cada cuenta gestionar su propio archivo `avatar.webp`. Las imágenes se reducen y convierten a WebP en el navegador; se admiten archivos JPG, PNG y WebP de hasta 5 MB. La foto se muestra mediante una URL temporal y se puede eliminar desde el perfil. La migración está registrada en Supabase; todavía no tiene un archivo local.

## Preferencias y detalle ampliados

El perfil admite las cocinas disponibles en el catálogo, además de Nicaragüense como preferencia personal sin filtro equivalente. Puede elegirse una dieta y varias intolerancias. Si un perfil anterior contiene varias dietas, se aplica la primera compatible y se informa de las demás; no se borran automáticamente. Las opciones se almacenan en las columnas existentes del perfil y se comparten con el buscador.

El detalle de Spoonacular muestra los nutrientes, tipos de plato y datos de cada paso cuando el proveedor los entrega. Los filtros y valores nutricionales son orientativos; revisa siempre los ingredientes y la receta original.
