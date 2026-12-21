# Biblioteca ETN — Configuración de la fusión v4 + v5

La rama `campus-v3` utiliza el diseño visual `campus-v4` y agrega recursos seleccionados de `campus-v5`.

## Compilación en Cloudflare Pages
- Comando: `npm run build` (o `node build.mjs`).
- Directorio de salida: `dist`.
- Raíz del proyecto: raíz del repositorio.
- Rama de producción de esta versión: `campus-v3`.
- Para el contador, las Pages Functions se detectan automáticamente desde `functions/api/visitas.js` si se compila como proyecto Pages (no sólo carga de archivos estáticos).

## Contador real (D1)
1. En Cloudflare, crea una base D1, por ejemplo `etn-visitas`.
2. En tu proyecto **Pages** → Settings → Functions → D1 database bindings, enlaza la base usando **Variable name = DB**.
3. Vincula la base tanto al entorno **Preview** como a **Production** si vas a utilizar ambos.
4. Vuelve a desplegar y entra a `/api/visitas`. La función crea la tabla `visitas` en la primera petición.
5. La función contabiliza un acceso desde cada navegador como máximo una vez al día mediante almacenamiento local; no es una medición de usuarios únicos entre navegadores.

La interfaz muestra **—** cuando D1 todavía no está conectada. No inventa visitas.

**Importante:** el PDF binario enviado por chat aún debe subirse a `horarios/horarios-I-2026.pdf` en `campus-v3` para que funcione el visor. También puedes utilizar el ZIP proporcionado en el chat para extraerlo. Hasta entonces el visor muestra una indicación para abrir el PDF, pero el archivo no estará disponible.

## Horarios I/2026
El visor carga `horarios/horarios-I-2026.pdf` sin modificar su contenido. Son 18 páginas:
- Semestres 1–6: páginas 1–6.
- Séptimo: Control 7, Computación 8, Telecomunicaciones 9.
- Octavo: Control 10, Computación 11, Telecomunicaciones 12.
- Noveno: Control 13, Computación 14, Telecomunicaciones 15.
- Décimo: Control 16, Computación 17, Telecomunicaciones 18.

Para actualizar los horarios, reemplaza el PDF con uno que conserve esa organización; si cambia el orden, actualiza el mapa `pages/tracks` en `site/assets/extras.js`.

## Diseño
- Conserva `site/assets/app.js`, `campus.css`, `lab.css` y los temas de la v4.
- Añade `site/assets/art.js` (ilustraciones procedurales de la v5), `fusion.css`, `extras.js`.
- Ilustraciones por contexto: circuitos, digital, armónicos, control, ondas, campos, chips, etc.
- Las imágenes de materias son dinámicas y no requieren archivos adicionales.
- Respeta la preferencia de movimiento reducido.
- Contribuidores: Ramiro Nina Yujra, Benjamin Gabriel Mamani Villca, Alejandra Heidi Escobar Mamani.

No se ha modificado `campus-v4`, `campus-v5` ni `main`.
