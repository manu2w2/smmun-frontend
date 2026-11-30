# SMMUN 2027 · Our Spark

Sitio web del Modelo de Naciones Unidas del Sureste Mexicano para la edición 2027. El frontend se genera con SvelteKit y se publica como un sitio estático.

- [Sitio institucional](https://smmun.com)
- [Registro de delegaciones de prueba](https://manu2w2.github.io/smmun-frontend/registro/delegaciones/)
- [Registro de faculty de prueba](https://manu2w2.github.io/smmun-frontend/registro/faculty/)

## Formularios y backend

| Ruta | Función en `smmun-register` |
| --- | --- |
| `/registro/delegaciones/` | `delegation-registration` consulta el catálogo y recibe inscripciones. |
| `/registro/faculty/` | `faculty-registration` recibe altas y ampliaciones de delegaciones oficiales. |

[SMMUN Register](https://github.com/manu2w2/smmun-register) mantiene las API, el catálogo en Supabase, la recepción de comprobantes y el panel interno. Los formularios consultan en la API el estado de apertura y las condiciones vigentes. Cada formulario se muestra cerrado si falta su URL.

Los formularios anteriores se conservan como `page.old.svelte` bajo `src/routes/registro/`. [Infraestructura del sistema anterior](https://github.com/brunoanc/smmun-gcp).

## Desarrollo local

Usa Node.js `^20.19.0` o `>=22.12.0`. La publicación de staging usa Node.js `24.18.0`.

```bash
npm ci
npm run dev
```

Para probar los formularios con un backend local, inicia Supabase y configura las funciones según sus guías. Define ambas URLs como variables de proceso antes de iniciar Vite o compilar, de modo que SvelteKit incluya sus orígenes en la política de seguridad de contenido. [Guía de delegaciones](https://github.com/manu2w2/smmun-register/blob/stage/docs/delegation-registration.md) · [Guía de faculty](https://github.com/manu2w2/smmun-register/blob/stage/docs/faculty-registration.md)

```powershell
$env:VITE_DELEGATION_API_URL = 'http://127.0.0.1:54321/functions/v1/delegation-registration'
$env:VITE_FACULTY_API_URL = 'http://127.0.0.1:54321/functions/v1/faculty-registration'
npm run dev
```

Configura en cada API el origen exacto que imprime Vite. Usa datos y comprobantes ficticios durante el desarrollo.

```bash
npm run check
npm run build
npm run preview
```

## GitHub Pages de staging

La rama `stage` de [manu2w2/smmun-frontend](https://github.com/manu2w2/smmun-frontend) compila y publica en GitHub Pages. El [workflow](.github/workflows/pages.yml) configura `PAGES_BASE_PATH=/smmun-frontend`, fija `VITE_STAGING=true` y conecta ambos formularios con el proyecto aislado `smmun-staging`. La compilación se guarda en `build/`.

Los formularios publicados muestran un aviso de prueba y devuelven folios de staging. Los correos automáticos del ensayo están desactivados.

## Código y recursos

- `src/routes/` contiene las páginas del sitio y los formularios.
- `src/lib/registration/` contiene los clientes de las API y la validación del frontend.
- `src/lib/data/registro.ts` y `src/lib/data/comites.ts` contienen la información editorial de la edición y los comités que muestra el sitio.
- `static/assets/` y `static/brand/` contienen imágenes, fuentes y recursos de la identidad visual.
