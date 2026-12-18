# Postcard

Cartas digitales en 3D: creas un buzón, lo personalizas, compartes el enlace y la gente te deja cartas (con fotos) que se abren el día y la hora que se configure. Backend real en Supabase.

## Estructura

```
index.html            página
css/style.css         estilos (incluye el tema de Navidad)
js/app.js             interfaz, escena 3D (three.js), animaciones, tema y panel de administración
js/api.js             ÚNICO archivo que habla con Supabase
js/config.js          URL del proyecto y clave publishable de Supabase
supabase/schema.sql   tablas, RLS, funciones, bucket de imágenes
.nojekyll
```

## Puesta en marcha (en este orden)

1. **Base de datos.** Supabase → SQL Editor → ejecuta primero `supabase/schema.sql` y después `supabase/devices.sql` (reconocimiento de dispositivo). Crea tablas, políticas RLS, funciones y el bucket `letter-images`. Se puede repetir sin problema.
2. **Administrador (correo + contraseña).** Ejecuta `supabase/admin-email.sql` y, en una consulta aparte, pon tu correo (y, si quieres, cambia la contraseña) con las líneas que trae al final. No usa cuentas de Supabase Auth.
3. **Config.** `js/config.js` ya lleva la URL y la clave publishable del proyecto. Esa clave es pública por diseño; la seguridad está en las políticas RLS y en las funciones del SQL. No pongas nunca aquí la clave `secret` / `service_role`.
4. **GitHub Pages.** Sube todo a la raíz de `main` → Settings → Pages → Deploy from a branch → `main` / root.

## Cómo funciona

- **Buzones y cartas** se guardan en Supabase (`boxes`, `letters`). Las fotos van a Storage (`letter-images`), se comprimen en el navegador (máx. 3 por carta).
- **Seguridad.** Las tablas tienen RLS activada y sin políticas para el público: no se puede leer ni escribir directamente. Todo pasa por funciones que comprueban la clave del buzón (se guarda solo su hash) y la fecha de apertura con la hora del servidor. Antes de la apertura, ni el texto ni el remitente ni las fotos salen del servidor.
- **Acceso de dueño.** El enlace normal (`#nombre-ab12`) siempre es vista de visitante. El enlace de acceso (`#nombre-ab12-código`) o el código en «Tengo un código» abren tu buzón como dueño. Si pierdes el código no se puede recuperar.
- **Apertura.** Fecha y hora global (zona Europe/Madrid), editable desde administración. Al llegar el momento, el dueño ve sus cartas en una cuadrícula y cada sobre se abre con animación.
- **Tema de Navidad.** Automático el día y las horas configurados (por defecto 25-12, 00:00–23:59, hora de Madrid), o forzado desde administración.
- **Administración.** En la portada, escribe `981423matteo981423` como nombre y pulsa «Crear mi buzón»: pide el correo y la contraseña de administrador. Ambos se comprueban en la base de datos (la contraseña va cifrada con bcrypt) cada vez que se guarda un cambio, así que no se puede saltar desde el navegador; un intento fallido tarda 1 segundo en responder. Usa una contraseña larga.

## Reconocimiento del dispositivo

- Al entrar, el navegador crea un identificador aleatorio de 256 bits (Device ID) y lo guarda en `localStorage` e IndexedDB (y pide almacenamiento persistente). Supabase solo guarda su hash.
- Al crear un buzón se vincula a ese dispositivo. También se vincula si entras con el código o el enlace de acceso (hay que conocer la clave). No existe forma de vincular un buzón ajeno.
- Al volver, la portada muestra «Abrir mi buzón»; el botón «Mis buzones» de la cabecera lleva a él directamente o lista los de este dispositivo. El enlace de dueño por dispositivo es `#slug-mine` (solo funciona en dispositivos vinculados).
- Límites: el ID vive en el navegador. Otro navegador, el modo incógnito o borrar los datos del sitio crean un dispositivo nuevo; en Safari/iOS el sistema puede borrar datos de webs sin usar durante 7 días (añadirla a la pantalla de inicio lo evita). En esos casos se recupera con el código de acceso. No se usan huellas del navegador ni la IP porque no son fiables ni respetuosas con la privacidad.

## Enlaces

No hay enlaces a GitHub escritos en el código: todos los enlaces de la web se construyen a partir de la dirección donde esté alojada. Los únicos recursos externos son los CDN de `index.html` (fuentes de Google, three.js y supabase-js, con versión fija).

## Límites conocidos

- Sin límite de envío: cualquiera con el enlace de un buzón puede dejar cartas y subir imágenes (solo `.jpg`, hasta 3 MB). Si hay abuso, añade límites en Supabase.
- Las rutas de las fotos son públicas pero imposibles de adivinar; solo las recibe quien abre la carta.
- Si supabase-js responde 401 con la clave `sb_publishable_…`, sube la versión de `supabase-js` en `index.html`.
