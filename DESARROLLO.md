# Biblioteca virtual ETN — primera versión

El sitio utiliza HTML, CSS y JavaScript sin dependencias. El proceso de compilación
genera el catálogo automáticamente a partir de las carpetas autorizadas del
repositorio y copia los documentos a `dist/materiales/`. No hace falta editar HTML
para añadir documentos.

## Probar localmente

1. Instalar Node.js 20 o superior.
2. Abrir una terminal en la carpeta del repositorio.
3. Ejecutar `node build.mjs`.
4. Abrir `dist/index.html` en el navegador. También puede servirse `dist` con un servidor
   HTTP local (por ejemplo, `python -m http.server 8000 --directory dist`).
   No abrir directamente `site/index.html`, porque todavía no tiene el catálogo generado.

## Publicar en Cloudflare Pages

En el panel de Cloudflare, entrar en **Workers & Pages**, seleccionar la opción
para crear una aplicación y continuar a **Pages**. Importar el repositorio de GitHub.
Elegir:
- Rama de producción: `main`
- Framework preset: None
- Build command: `node build.mjs`
- Build output directory: `dist`
- Root directory: raíz del repositorio (dejar predeterminado).

Guardar y desplegar. Al hacer push a main, Cloudflare vuelve a generar el sitio
y su catálogo.

## Añadir recursos

Las guías existentes de `Guias 902/` se incorporan mediante `catalog.config.json`.
Por ahora se muestran como ETN-902 / Guías 902; cuando se confirme el nombre de la
materia se puede modificar el campo `name`.

Para nuevas materias, usar la estructura:

```
material/
  ETN-506 - Señales y Sistemas/
    Guías de laboratorio/
      Practica 1.pdf
    Apuntes/
      Transformada de Fourier.pdf
```

Los tipos son los nombres de las subcarpetas (un archivo directamente dentro de
la materia se clasifica como Otros recursos). Cada documento nuevo se indexa
durante la compilación. Se admiten formatos habituales como PDF, ZIP, DOCX, XLSX,
PPTX y TXT. Para evitar despliegues fallidos, el script rechaza archivos que superen
25 MiB. Usar solamente materiales propios, autorizados o con licencia compatible;
todo el contenido de este repositorio público y de la web será accesible a terceros.

## Próximas etapas

- Almacenamiento R2 para material grande.
- Base de datos D1 para materias, metadatos y relaciones.
- API con Pages Functions para listar y descargar objetos R2.
- Autenticación y panel de administración para subir recursos de manera segura.

Esta versión todavía no incluye R2, D1, autenticación ni un panel de subida. El
enlace de colaboración permite proponer recursos mediante una incidencia de GitHub,
si las incidencias están habilitadas.
