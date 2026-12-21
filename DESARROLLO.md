# Desarrollo

```sh
npm install
node build.mjs
python -m http.server 8000 --directory dist
```

- `build.mjs`: lee las carpetas, marca los PDF de `material/` como gratuitos y crea `dist/assets/catalog.js`.
- `catalog.config.json`: nombres, requisitos y menciones del pensum. No decide qué materias aparecen; eso lo hacen las carpetas.
- `site/assets/app.js`: interfaz y visor de PDF. `art.js`: ilustraciones por materia y fondo. `styles.css`: colores.
- `functions/api/visitas.js`: contador de visitas.

## Cloudflare Pages

Build command `node build.mjs`, directorio de salida `dist`, sin framework.

## Activar el contador

El contador no se muestra hasta tener una base de datos:

1. En Cloudflare, crear una base D1 (por ejemplo `biblioteca-visitas`).
2. En el proyecto de Pages: Settings, Bindings, agregar una D1 database con el nombre de variable `DB`. Hacerlo en Production y en Preview.
3. Volver a desplegar.

Guarda solo un número. Cada navegador cuenta una vez.
