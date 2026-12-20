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

## Interfaz animada (rama de prueba redesign-v2)

La animación de la portada y las tarjetas está en `site/assets/motion.css`.
`site/index.html` contiene la estructura; `site/assets/app.js` mantiene los
filtros y controla las transiciones del catálogo. No se agregan dependencias
de animación ni se modifican los documentos, el pensum o `build.mjs`.

- Portada: entrada progresiva de los títulos, pulsos en el circuito, oscilograma,
  profundidad suave con el puntero y contadores de las cifras reales.
- Documentos: vista de tarjetas y vista compacta de lista, ambas con las mismas
  acciones. Las ilustraciones de tarjetas representan el formato, no son
  capturas reales de los PDF. La vista rápida abre el PDF marcado de siempre.
- Las tarjetas existentes conservan sus nodos cuando cambia su orden; las
  transiciones de posición usan Web Animations API y las nuevas aparecen
  de forma escalonada.
- El botón junto a «Colaborar» permite pausar el movimiento. Se respeta
  `prefers-reduced-motion` del dispositivo y se recuerdan las preferencias
  de movimiento y vista en el navegador.
- La rama de prueba puede revisarse sin integrar los cambios en `main`.
  Si se habilitan deployments de vista previa por rama en Cloudflare Pages,
  se podrá consultar sin modificar el sitio de producción.

Comprobaciones recomendadas: ejecutar `npm run build`, abrir el resultado
en un servidor local, probar búsqueda, filtros, orden, vista de lista y
tarjetas, descarga y vista rápida, y repetir en pantalla pequeña y con
movimiento reducido.

## Alternativa Campus ETN (rama campus-v3)

Variante independiente de `redesign-v2`. No cambia la rama main ni la
configuración de Cloudflare. Conserva el catálogo, sus filtros, la vista rápida
y la marca de agua. La portada de `site/index.html` utiliza
`site/assets/campus.css`, y la foto original generada como ilustración de un
laboratorio está en `site/assets/campus-lab.webp` (no es una foto de la UMSA).

- Menú de semestres y fichas de materia con URL compartible, por ejemplo
  `?materia=ETN-902#catalogo`. Los datos provienen del mismo catálogo.
- Portada panorámica, oscilograma animado, entrada escalonada, seguimiento suave
  del puntero, barra de avance de lectura y transiciones en las tarjetas.
- El control de pausa conserva su preferencia en el navegador y se respeta
  `prefers-reduced-motion`. Las funciones de búsqueda y descarga siguen
  disponibles sin animaciones.
- Se enlaza al sitio histórico y al pensum de referencia, sin importar su
  material, datos de contacto ni horarios antiguos. Verifica el pensum con la
  carrera antes de usarlo como información oficial.

## Laboratorio ETN (rama campus-v4)

Variante independiente basada en campus-v3. El contenido, el sistema de
compilación y los PDF originales se conservan.

- `site/assets/lab.css`: temas Claro, Oscuro, Neón violeta, PCB verde e
  Instrumentación ámbar; estilos de panel de apariencia y vista compacta;
  encendido y barridos de circuito al navegar. El color del documento PDF
  no se modifica.
- `site/assets/app.js`: preferencias guardadas exclusivamente en localStorage
  (tema, presentación de documentos, intensidad, señal del osciloscopio).
  El oscilograma es ilustrativo, no una medición real.
- Apariencia ofrece tarjetas, lista y compacta, efectos inmersivos, suaves o
  sin movimiento, y señales senoidal, cuadrada o triangular. La interfaz
  respeta la preferencia de movimiento reducido del sistema. El encendido
  se omite para enlaces directos a materias o secciones.
- Las transiciones no requieren bibliotecas externas ni dependen del servidor.
  No se incorpora un contador global de visitas; las cifras del catálogo
  corresponden a los recursos y materias reales.
