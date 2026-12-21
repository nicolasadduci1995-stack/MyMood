# MyMood — contexto del proyecto

App que recomienda películas y series según el estado de ánimo del día. El usuario responde 5 preguntas, la app detecta un mood y devuelve 3 películas + 3 series, con poster, rating y plataformas disponibles en Argentina.

- Dueño: Nicolas (no es desarrollador de profesión; explicar los pasos de forma simple y pedir confirmación antes de cambios grandes)
- Idioma: español rioplatense (UI y comunicación)
- Repo: github.com/nicolasadduci1995-stack/MyMood (público, rama `main`)
- Online: https://my-mood-chi.vercel.app (Vercel, conectado al repo; cada commit a `main` redeploya solo)
- Tagline: "Mirá lo que sentís"

## Objetivo y métricas

- Problema: la gente pierde 10-20 min scrolleando sin saber qué ver. Las plataformas recomiendan por historial, no por cómo estás hoy.
- Métrica de éxito: el usuario elige algo del PRIMER set de recomendaciones.
- Métrica de no-éxito: el usuario regenera varias veces sin encontrar nada.
- Otras: tasa de regeneración, tiempo hasta decidir, abandono por pregunta, retorno a 3 y 7 días.
- Monetización: gratis por ahora. Luego afiliados. Freemium solo si hay tracción. Nicolas pidió seguir gratis por el momento.

## Stack y estructura

```
/
├── index.html      App completa (HTML + CSS + JS en un solo archivo)
├── api/claude.js   Proxy serverless (Node) hacia la API de Anthropic
├── api/tmdb.js     Proxy serverless (Node) hacia TMDb (agrega TMDB_API_KEY)
├── privacidad.html Política de privacidad (ruta /privacidad), responsable Nicolas Adduci, contacto mymood.ayuda@gmail.com
├── manifest.webmanifest  Datos de la app instalable (nombre, íconos, colores)
├── sw.js           Service worker (app instalable, abre sin internet). Si se cambia, subir VERSION
├── icons/          Ícono de la app (icon.svg + PNG 32/180/192/512, icon-maskable-512 para Android), og.jpg (imagen al compartir, 1200×630)
├── vercel.json     Config de Vercel (builds + routes explícitos; icons/ tiene su propia ruta)
└── README.md
```

- Frontend: HTML/CSS/JS vanilla en `index.html`. Destino futuro: React Native + Expo.
- IA: Claude API, modelo `claude-haiku-4-5-20251001` (barato, ~USD 0.0003 por consulta).
- Datos de contenido: TMDb API v3 (búsqueda, poster, rating, `watch/providers` región AR).
- Proxy: el browser llama a `/api/claude`; el servidor agrega `ANTHROPIC_API_KEY` (variable de entorno en Vercel). La key NUNCA va en el HTML ni en el repo.
- Hosting: Vercel. GitHub Pages NO sirve (no soporta backend, da 404 en `/api/claude`).
- Cuentas y datos: Supabase, proyecto `mymood` (id `xucbawphhdedwcsqijxu`, región São Paulo, plan gratis). La URL y la clave publicable (`sb_publishable_…`) van en el código a propósito: son públicas por diseño. La clave secreta/service_role NUNCA va en el código.

### Cuentas y límite de consultas (desde el 04/12/2026)

- Login con Google vía Supabase (librería `@supabase/supabase-js@2.45.4` por CDN). Apple queda para cuando vayamos a las stores (requiere Apple Developer, USD 99/año).
- Sin cuenta: 1 consulta (se marca en el navegador con `localStorage` `mymood_gratis`; borrando datos del navegador se puede saltear, es un empujón, no una barrera).
- Con cuenta: 10 consultas por día (día de Argentina). Lo controla el servidor: `api/claude.js` llama a las funciones de la base `consultas_restantes()` antes y `registrar_consulta()` después, con la sesión del usuario. Las consultas que fallan no cuentan.
- Cuenta como consulta cada llamada a Claude: primera recomendación, "Otras recomendaciones" y cambio de época.
- Tabla `consultas` (user_id, fecha, tipo, mood, respuestas, titulos, posters, elegido): base para el límite y para el perfil. Cada usuario solo puede leer las suyas; nadie escribe directo, solo vía funciones:
  - `registrar_consulta()` (desde `api/claude.js`, guarda los 6 títulos y devuelve `{restantes, id}`)
  - `guardar_posters()` (desde el navegador, cuando termina de buscar en TMDb)
  - `registrar_eleccion()` (al tocar "Ver en…" o una etiqueta de plataforma)
  - `borrar_historial()` (borra lo de más de 2 días y deja lo reciente solo con la fecha, que hace falta para el límite diario)

### Perfil "Mi perfil" (desde el 17/12/2026, opción C del boceto)

- Se entra desde el botón del inicio "Hola, [nombre] · Mi perfil". Ahí también están "Borrar mi historial" y "Cerrar sesión".
- Moodi resume cómo sos (con 3 o más consultas): las 2 necesidades más elegidas y con quién solés ver.
- Pestañas: "Mis moods" (anillos con los 4 moods más frecuentes del mes) y "Qué busco" (radar de 8 ejes: necesidad + universo, este mes contra el anterior).
- "Tu semana": un círculo por día con el color del mood. Colores por mood en `MOOD_STYLE`.
- Números del mes: consultas, días que vino y "% elegiste del primer set" (consultas iniciales donde tocó "Ver en…").
- Historial: mood, fecha, los 6 posters y cuál eligió (borde naranja). Las consultas anteriores al 17/12/2026 no tienen títulos guardados.
- Si pide login a mitad de camino, se guardan las respuestas (`sessionStorage`) y al volver de Google se retoma lo que quería hacer.
- Pantalla `screen-auth`: pedido de login / límite alcanzado / sesión vencida, con Moodi.
- Métricas: tablero "Métricas MyMood" en Supabase (SQL Editor / notebooks del proyecto): resumen, usuarios y consultas por día, moods, horarios, tipo de consulta y lista de usuarios. Usuarios sueltos: Authentication → Users. La consulta gratis sin cuenta no se guarda.
- Ventana de Google dentro de la app (Google Identity Services + `signInWithIdToken` con nonce), para que Google muestre "my-mood-chi.vercel.app" y no la dirección de Supabase. Se activa solo si `GOOGLE_CLIENT_ID` (público) está cargado y en `GIS_HOSTS` (producción). En las versiones de prueba, o si no carga, se usa el login por redirección de Supabase.
- Para que Google muestre "MyMood" con logo hace falta dominio propio + verificación de marca en Google (pendiente). La política de privacidad ya está en /privacidad (18/12/2026): cargar esa URL en Google Cloud → Branding.

### Analítica y lanzamiento (desde el 19/12/2026)

- Vercel Web Analytics activado (gratis, sin cookies). Script `/_vercel/insights/script.js` en el `<head>`. Se ve en Vercel → proyecto → Analytics.
- Cada pantalla se registra como una "página" virtual con `track(path)`: `/`, `/pregunta-1` a `/pregunta-5`, `/resultados`, `/otras-recomendaciones`, `/eligio-primer-set`, `/eligio-otras`, `/perfil`, `/cuenta-<tipo>` (login, free, limit, expired). Así se ve el abandono por pregunta y la métrica de éxito también para gente sin cuenta. (Los eventos personalizados de Vercel son de pago; por eso se usan páginas virtuales.)
- Título y descripción para Google, y Open Graph/Twitter con `icons/og.jpg` (lo que se ve al compartir por WhatsApp).
- Gris `--text3` subido a `#7A7A90` (contraste 4,7:1); posters con texto alternativo (nombre del título).
- Checklist de lanzamiento revisada el 19/12/2026. Quedan para antes del lanzamiento público: términos y condiciones, sitemap + robots.txt, página 404 propia (hoy todas las rutas van a index.html).

### App instalable / PWA (desde el 21/12/2026)

- `manifest.webmanifest` + `sw.js` (con su ruta y headers en `vercel.json`). Chrome la reconoce como instalable.
- Service worker: la app se pide siempre primero a internet (los cambios se ven enseguida) y usa la copia guardada solo sin conexión. Guarda íconos y librerías de CDN. Nunca guarda `/api/*` ni la analítica.
- Botón "📲 Instalá MyMood en tu celular" en el inicio, oculto si ya está instalada:
  - Android/Chrome: abre el instalador nativo (`beforeinstallprompt`); solo aparece cuando Chrome lo ofrece.
  - iPhone: hoja con los 3 pasos (Compartir → Agregar a inicio → Agregar).
  - Instagram/Facebook/TikTok: explica que hay que abrirla en el navegador primero.
- En el iPhone, la app instalada no comparte datos con Safari: hay que volver a entrar con Google, y la consulta gratis es aparte. Ahí se usa el login por redirección (no la ventanita de Google, que en apps instaladas de iPhone no es confiable).
- Analítica: `/instalar`, `/instalada`, `/abierta-como-app` (cada vez que se abre desde el ícono: sirve para medir retorno).
- Pendiente de probar en celulares reales: instalación en Android y iPhone, y login con Google dentro de la app instalada.

## Flujo de la app

1. Splash: wordmark MYMOOD donde las dos O son ojos que miran y parpadean, boca que cambia de expresión, fondo que cambia de color y frase rotativa "Hoy estoy…" (desde el 25/11/2026; antes era un ícono de burbuja con claqueta)
2. Presentación (desde el 20/12/2026, `screen-intro`): 2 pantallas con Moodi la primera vez que tocan "¿Qué vemos hoy?" (qué hace MyMood / qué esperar sin cuenta y con Google). Se marca vista en `localStorage` `mymood_intro`. Se desliza con el dedo, tiene "Saltar" y se vuelve a ver con "¿Cómo funciona?" en el inicio. Analítica: `/intro-1`, `/intro-2`, `/intro-saltear`. Compacta en pantallas bajas (iPhone SE).
3. 5 preguntas con barra de progreso, acompañadas por Moodi (ver abajo)
4. Detección de mood (local, en JS)
5. Llamada a Claude con el mood ya resuelto
6. Resultados con tabs Todo / Películas / Series y chips de época
7. Por cada título: búsqueda en TMDb → poster, rating y plataformas AR (en segundo plano, con skeleton)

### Moodi (avatar)

- Gota de color animada (SVG generado en JS: `moodiSVG(estado)`). Elegida por Nicolas el 25/11/2026 entre tres opciones (Pochi el balde de pochoclos y Claqui la claqueta quedaron descartados).
- Acompaña cada pregunta con una burbuja de diálogo en rioplatense: una frase de introducción y una reacción a cada respuesta (`MOODI_LINES`). La introducción NO repite la pregunta (que va en el título grande): es un comentario o empujón.
- Estados: normal, agotado, energia, feliz, emocion, pensativo, miedo. Cada uno cambia colores (`MOODI_PALETTES`), ojos, boca y movimiento.
- En la pantalla de carga aparece Moodi pensando (`showLoading()`).
- Con "reducir movimiento" activado en el celular, las animaciones se apagan.
- Uso futuro: los colores de Moodi se pueden reusar en la visualización del perfil.

### Las 5 preguntas (valores internos)

1. Energía: `agotado` | `tranquilo` | `acelerado` | `nostalgico` (pensativo)
2. Necesidad: `reir` | `emocion` | `adrenalina` | `desconectar`
3. Esfuerzo: `cero` | `algo` | `full` | `visual`
4. Universo: `real` | `fantasia` | `terror` | `documental`
5. Compañía: `solo` | `pareja` | `amigos` | `familia`

### Motor de moods (`detectMood()` en index.html)

- P1 × P2 × P3 definen el mood. P4 y P5 son modificadores que afinan género y tono en el prompt (`buildContentInstructions()`).
- Mapa completo (`MOOD_MAP`, desde el 17/11/2026): cada una de las 64 combinaciones P1×P2×P3 tiene un mood propio. Catálogo de moods en `MOODS` (cada uno puede tener `contenido`, una pista de género para Claude).
- Único caso especial: terror + solo + adrenalina → "Modo miedo en soledad".
- "Familia" ya no pisa el mood: es un modificador que pide contenido apto para todos. Sin "Familia" NO se excluye contenido infantil (decisión de Nicolas, 20/12/2026: hay adultos que ven infantiles por nostalgia). "Para todos en casa" dejó de existir.
- Cuando la combinación se contradice (ej. agotado + desconectar + full), manda la energía.
- 18 moods: Reírme sin pensar, Buena onda nomás, Humor con ingenio, Sacudirme el bajón, Llorar sin culpa, Sentir algo lindo, Procesar en silencio, Bajar al fondo, Contemplar y flotar, Que me explote la cabeza, Despertame de a poco, Quiero acción ya, Modo fuga total, Épico y emocionante, Modo automático, Noche tranquila en casa, Activo pero sin drama, Modo miedo en soledad.
- Distribución sobre las 1.024 combinaciones: ninguno supera el 12% (antes "Noche tranquila" ~33% y "Para todos" ~25%). Con "Saltar", Moodi elige una opción neutra (`SKIP_DEFAULTS`: tranquilo, reír, algo, mundo real, solo) y lo avisa, así que el mood nunca sale del respaldo.
- Claude recibe el mood ya detectado, no las respuestas crudas. Se le pide diversidad dentro del mood (para que al menos una opción pegue). En regeneración se le pasan los títulos previos para no repetir.
- Cada mood pasa a Claude universo, compañía, esfuerzo y su `contenido` propio.
- Filtro de época: chips Todas / Últimos 5 años / 2010-2019 / Clásicos. Cambiar el chip re-consulta a Claude con la restricción de años dentro del prompt (`buildYearInstructions()`).

## Problemas conocidos (diagnóstico del 17/11/2026)

Ordenados por prioridad:

1. ~~Key de TMDb~~ ✅ Resuelto: vive en el servidor (`api/tmdb.js`) con `TMDB_API_KEY` en Vercel (ojo: el nombre distingue mayúsculas).
2. ~~Mapa de moods incompleto~~ ✅ Resuelto el 17/11/2026: mapa completo de 64 combinaciones, familia como modificador.
3. ~~Proxy abierto~~ ✅ Resuelto: `api/claude.js` fija modelo y `max_tokens`, solo acepta pedidos desde la app (my-mood-chi.vercel.app y previews), valida largo del prompt (6.000 caracteres) y limita a 30 consultas/hora por IP (en memoria, se reinicia con la función).
4. ~~Atribución a TMDb~~ ✅ Resuelto: está en el pie de los resultados.
5. **UX:** "Ya tengo cuenta" ahora es "Entrar con Google" (04/12/2026). Resuelto el 25/11/2026:
   - "Ver ahora" dice "Ver en [plataforma]". Netflix, Prime Video, Apple TV, YouTube y Crunchyroll abren la búsqueda del título en la plataforma; el resto (Disney+, Max, Paramount+, etc.) abre la página de TMDb "dónde ver" en Argentina, que tiene links directos. TMDb no da links directos al título. Las etiquetas de plataforma también son links.
   - "Saltar" ya no deja respuestas vacías: Moodi elige por vos.
   - "Reintentar" repite la consulta sin borrar las respuestas.
6. **Créditos de Anthropic.** La API es de pago, independiente de la suscripción a Claude.ai. Si el error dice "credit balance is too low", hay que cargar saldo en console.anthropic.com (USD 5 alcanzan para miles de consultas con Haiku).

## Licencia de TMDb

- Gratis para uso no comercial, con atribución.
- Al monetizar (publicidad, afiliados, cobro) pasa a uso comercial y requiere licencia. Un comparador de APIs menciona USD 149/mes para empresas chicas; es dato de un tercero, confirmar con TMDb antes de monetizar.

## Pendientes

- [x] Poner key real de TMDb
- [x] Completar mapa de moods
- [x] Blindar el proxy
- [x] Agregar atribución a TMDb
- [x] Perfil con historial y gráficos (opción C)
- [x] Política de privacidad (/privacidad, 18/12/2026). Pendiente: revisión de un abogado y evaluar registro de la base ante la AAIP antes de stores o monetización. Si cambia lo que se guarda o los proveedores, actualizar la página y su fecha.
- [ ] Opción "Borrar mi cuenta" en la app (hoy se pide por mail)
- [ ] Testear con 5-10 personas (amigos y familia): medir elección en primer set vs regeneración
- [ ] Corregir los detalles de UX listados arriba
- [x] Convertir en PWA (21/12/2026). Falta probarla en celulares reales
- [ ] App móvil (React Native + Expo), reutilizando mood engine, prompt e integración TMDb
- [ ] Idea futura: sección de bares/restaurantes según antojo (mismo motor, Google Places API). Falta decidir si es sección de MyMood o app separada.

## Ideas futuras (anotadas el 17/11/2026)

### Perfil de usuario (aprobada como próximo gran paso, después de testear con 5-10 personas)
- Login con Google o Apple. Le da sentido al botón "Ya tengo cuenta".
- La app arma un perfil con las consultas: ej. "Nicolas, sos más de acción y comedia, a veces drama, y solés ver solo".
- El perfil se usa para afinar el prompt de Claude (mejora la métrica de elegir en el primer set) y para retención.
- Visualización del perfil: referencias en `docs/referencias/`:
  - `perfil-anillos.png`: anillos concéntricos (estilo anillos de actividad), un anillo por género o mood.
  - `perfil-radar.png`: gráfico de radar (telaraña), un eje por género, comparando períodos (ej. este mes vs el anterior).
  - Hay que hacerlos más lindos que las referencias: colores de la marca (gradiente violeta → rosa → naranja → amarillo + celeste), fondo oscuro, tipografía Syne/DM Sans, animación suave al cargar.
- Requiere: base de datos de usuarios, autenticación y política de privacidad.

### Contador de personas por mood (aprobada, versión liviana de comunidad)
- Ej.: "Ahora hay 37 personas en modo *Llorar sin culpa*".
- Anónimo: solo números agregados, nunca quién ni dónde. Como mucho a nivel ciudad, nunca ubicación precisa.
- Da sensación de comunidad sin riesgos. Necesita un contador en el servidor (ej. Vercel KV o similar).
- Posible evolución: salas por película o mood para comentar en vivo, sin ubicación.

### Descartada: conectar personas solas cercanas (radio 1 km)
- Descartada por Nicolas el 17/11/2026. Motivos: riesgo de seguridad (expone gente sola en su casa, se puede triangular), carga legal (Ley 25.326, verificación de edad, moderación exigida por las stores), falta de densidad de usuarios (el mapa estaría vacío) y desvío del foco del producto.

## Cómo desplegar

1. Hacer commit a `main` en GitHub. Vercel redeploya en 1-2 minutos.
2. Variables de entorno requeridas en Vercel: `ANTHROPIC_API_KEY` y `TMDB_API_KEY`.
   - Login con Google: se configura en Supabase (Authentication → Sign In / Providers → Google, con el Client ID y Secret de Google Cloud) y en Authentication → URL Configuration (Site URL y Redirect URLs de producción y previews). Si se cambia el dominio, actualizar ahí también.
3. Probar SIEMPRE desde https://my-mood-chi.vercel.app, no abriendo `index.html` como archivo local (ahí `/api/claude` no existe y da 404).
4. Si se cambia el dominio de la app, actualizar `ALLOWED_ORIGINS` en `api/claude.js` (si no, el proxy responde 403).
5. Archivos nuevos que no sean `index.html` (imágenes, íconos) necesitan su entrada en `builds` y `routes` de `vercel.json`; si no, Vercel devuelve `index.html` en su lugar.
6. Si el proxy devuelve 404: verificar que `api/claude.js` esté dentro de la carpeta `api` y que `vercel.json` no esté roto.

## Identidad visual

- Fondo `#0C0C0F`, acento naranja `#FF6B35`, color de mood `#C026D3`
- Gradiente del logo: violeta → rosa → naranja → amarillo, con celeste
- Tipografías: Syne (títulos) + DM Sans (cuerpo)
- Estilo oscuro, mobile-first (ancho máximo ~390px)

## Competencia

- Moveme.tv: el más serio (base neurocientífica, UK), entrada por emoji, solo películas.
- MovieWiser: texto libre + historial, freemium.
- Movies by Mood: moods fijos, sin combinaciones.
- Diferencial de MyMood: mood compuesto por 5 preguntas (energía + necesidad + esfuerzo + universo + compañía), con series y películas, y disponibilidad en AR.

## Reglas de trabajo

- Cambios chicos y probables. Antes de tocar algo grande, explicar qué se va a hacer.
- Nunca poner API keys en el código ni en el repo.
- Después de cada cambio, verificar sintaxis del JS y probar el flujo completo (5 preguntas → resultados).
- Respuestas prácticas, concisas y directas; marcar problemas con franqueza.
