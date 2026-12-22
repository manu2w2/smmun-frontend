<div align="center">
  <img src="static/brand/logos/primary.png" alt="Logo de SMMUN" width="84">
  <h1>SMMUN 2027 · Our Spark</h1>
  <p>Sitio institucional y formularios del Modelo de Naciones Unidas del Sureste Mexicano.</p>
  <p><strong>SvelteKit</strong> · <strong>TypeScript</strong> · <strong>GitHub Pages</strong></p>
  <p>
    <a href="https://smmun.com">Sitio institucional</a> ·
    <a href="#formularios-de-prueba">Formularios de prueba</a> ·
    <a href="#desarrollo-local">Desarrollo local</a>
  </p>
</div>

## Formularios de prueba

| Formulario | Qué permite | API |
| --- | --- | --- |
| [Delegaciones](https://manu2w2.github.io/smmun-frontend/registro/delegaciones/) | Inscripción individual o en codelegación y selección de preferencias. | `delegation-registration` |
| [Faculty](https://manu2w2.github.io/smmun-frontend/registro/faculty/) | Alta y ampliación de delegaciones oficiales. | `faculty-registration` |

El sitio consulta la apertura y las condiciones de cada registro a través de [SMMUN Register](https://github.com/manu2w2/smmun-register/blob/dev/README.md). Ese repositorio mantiene las API, el catálogo de Supabase, los comprobantes privados y el panel interno. Cada formulario se muestra cerrado si falta la URL de su API.

## Publicación en GitHub Pages

![Flujo de publicación. SvelteKit genera el sitio de GitHub Pages y los formularios se conectan a las API de SMMUN Register.](assets/flujo-frontend.svg)

El [workflow de staging](.github/workflows/pages.yml) publica la rama `stage` de `manu2w2/smmun-frontend`. Configura `PAGES_BASE_PATH=/smmun-frontend`, activa `VITE_STAGING=true` y apunta ambos formularios a `smmun-staging`. La compilación se guarda en `build/`.

> [!NOTE]
> Los formularios de staging muestran un aviso de prueba y devuelven folios sintéticos. Usa datos y comprobantes ficticios. Los correos automáticos están desactivados.

## Desarrollo local

Usa Node.js `^20.19.0` o `>=22.12.0`. El workflow de staging usa Node.js `24.18.0`.

```bash
npm ci
npm run dev
```

### Conectar los formularios

Inicia Supabase local y configura las dos funciones. Define sus URLs como variables de proceso antes de iniciar Vite o compilar. SvelteKit añade sus orígenes a la política de seguridad de contenido. [Guía de delegaciones](https://github.com/manu2w2/smmun-register/blob/stage/docs/delegation-registration.md) · [Guía de faculty](https://github.com/manu2w2/smmun-register/blob/stage/docs/faculty-registration.md)

```powershell
$env:VITE_DELEGATION_API_URL = 'http://127.0.0.1:54321/functions/v1/delegation-registration'
$env:VITE_FACULTY_API_URL = 'http://127.0.0.1:54321/functions/v1/faculty-registration'
npm run dev
```

Configura cada API para aceptar el origen exacto que imprime Vite.

### Verificar la compilación

```bash
npm run check
npm run build
npm run preview
```

## Mapa del repositorio

| Ruta | Contenido |
| --- | --- |
| [`src/routes/`](src/routes/) | Páginas institucionales y formularios. Los archivos `page.old.svelte` conservan el código anterior. |
| [`src/lib/registration/`](src/lib/registration/) | Clientes de las API y validación de formularios. |
| [`src/lib/data/`](src/lib/data/) | Información editorial de la edición, los comités y sus recursos. |
| [`static/assets/`](static/assets/) · [`static/brand/`](static/brand/) | Imágenes, fuentes y recursos de marca del sitio. |

[Repositorio del sitio institucional](https://github.com/brunoanc/smmun-frontend) · [Infraestructura heredada](https://github.com/brunoanc/smmun-gcp)
