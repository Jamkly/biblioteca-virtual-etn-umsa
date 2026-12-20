# Biblioteca virtual ETN — versión 2

Portal estudiantil de Ingeniería Electrónica UMSA. HTML, CSS y JavaScript con un
catálogo generado durante la compilación. El plan de 54 materias (10 semestres,
mención Control) se encuentra en `catalog.config.json`.

## Desarrollo local

Con Node.js 20 o superior y npm instalado:

```sh
npm install
node build.mjs
```

Abre `dist/index.html` o, para previsualizaciones PDF en el navegador, sirve
`dist` localmente (por ejemplo, `python -m http.server 8000 --directory dist`).

## Cloudflare Pages

Se conservan las opciones: rama `main`, Framework preset: None, Build command:
`node build.mjs`, Build output directory: `dist`, directorio raíz predeterminado.
Cloudflare instala la dependencia `pdf-lib` de package.json antes del build.
No cambies el comando de compilación ni es necesario configurar R2/D1 todavía.

## Añadir materiales

El catálogo conoce las 54 materias del pensum. Las guías existentes de
`Guias 902/` pertenecen a ETN-902, Sistemas de Control II. Para otras materias,
crea carpetas con esta estructura (el código debe coincidir con el pensum):

```
material/
  ETN-506 - Análisis de Sistemas Lineales/
    Guías de laboratorio/
      Practica 1.pdf
    Apuntes/
      Transformada de Fourier.pdf
```

Los tipos son los nombres de las subcarpetas. Al hacer push a main, Cloudflare
reconstruye el catálogo y copia los recursos a dist. Solo publica contenido
propio, autorizado o con licencia compatible. Los repositorios públicos y los
archivos publicados son accesibles a terceros.

## Marca de agua

Cada PDF de la carpeta de salida recibe una marca diagonal de gratuidad en
todas sus páginas. Los PDFs originales en GitHub se conservan sin cambios.
En formatos que no son PDF, la advertencia aparece en la interfaz. La marca
no impide técnicamente eliminarla, ni el acceso al original en GitHub.
No se publican automáticamente PDF protegidos o inválidos: el build informa
el archivo que necesita revisión. Se comprueba el límite de 25 MiB por archivo
antes y después de marcarlo.

## Vista rápida

El hover abre una vista previa con el visor PDF nativo del navegador. También
se puede abrir mediante el botón Vista rápida, incluido en dispositivos táctiles.
Si el navegador no admite PDF embebidos, el panel permite abrir o descargar el
archivo completo.

## Próximas etapas

R2 para archivos grandes, D1 para metadatos y un panel de carga autenticado.
