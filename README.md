# Biblioteca virtual ETN · UMSA

Material académico gratuito de Ingeniería Electrónica.

## Rama campus-v3

- [Guía para subir material](material/README.md)
- `material/`: una carpeta por sigla con las categorías de documentos; las menciones comparten los recursos de una misma asignatura.
- `catalog.config.json`: pensum y semestre de cada materia por mención.
- `site/`: interfaz.
- `planes-originales/`: respaldo de Word; los PDF se organizan en la raíz de cada materia. [Registro de importación](planes-importacion.md).
- `horarios/`: horario en PDF.
- `build.mjs`: genera el catálogo y las copias públicas de los recursos con marca de agua en los PDF.

Para probar localmente: `npm install` y `npm run build`.

## Herramientas académicas

- `site/herramientas/pensum/`: mapa curricular interactivo, progreso local y conexión con el catálogo.
- `site/herramientas/horarios/`: planificador semanal, cruces, combinaciones y exportación.
- `site/herramientas/datos/requisitos.json`: requisitos del pensum oficial. Las condiciones especiales y las excepciones se documentan aquí.
- `site/herramientas/datos/horarios.json`: bloques transcritos del PDF oficial I/2026, con referencia de página. Los minutos se cuentan desde las 00:00 y el día 0 es lunes. `kind` distingue teoría, práctica estimada y auxiliar. Para actualizar el período, reemplazar este JSON (IDs únicos, código del catálogo, paralelo, día, inicio, fin, docente, aula, modalidad y páginas) junto con el PDF y sus referencias a continuación. No se extraen automáticamente los horarios de un PDF nuevo en el build; revisar la modalidad y posibles alternativas de laboratorio al actualizar.
- `build.mjs` genera `herramientas/datos/materias.json` desde el mismo catálogo, sin cargar los documentos de la biblioteca.
- Pruebas de reglas y lógica: `node test-tools.mjs`. El avance y horarios se guardan en el navegador del estudiante, sin cuentas ni D1.

### Navegación y boceto automático

Inicio, Semestres, Documentos y Colaborar son secciones de la misma página (`#inicio`, `#materias`, `#catalogo` y `#colabora`). Solo `#horarios` y `#pensum` son vistas independientes. Los enlaces `#mi-horario` y `#pensum-interactivo` bajan directamente a las herramientas integradas debajo del PDF correspondiente. Se cargan cuando se visita esa vista; los enlaces a las herramientas independientes siguen funcionando.

Mi horario calcula el boceto desde las materias aprobadas, las confirmaciones especiales y la mención del pensum. Incluye materias no aprobadas cuyos requisitos están cumplidos; los correquisitos deben poder cursarse simultáneamente. Primero intenta una combinación sin cruces. Si no existe, conserva todas las materias con horarios disponibles, seleccionando los bloques para reducir los solapamientos; los cruces se muestran en el calendario y en las tarjetas. Si no existen bloques de clase utilizables, mantiene la materia como pendiente de asignar y la destaca con una advertencia. Los cambios manuales se conservan como horario personalizado y no son sustituidos por el avance: al aplicar el boceto se guarda una copia recuperable del horario de trabajo. Las propuestas guardadas por nombre permanecen intactas.

En el mapa curricular, los colores y etiquetas de las conexiones distinguen prerrequisitos, materias que habilita la seleccionada y correquisitos; el borde izquierdo conserva el color del estado académico. La etiqueta «Flotante» identifica asignaturas con condiciones especiales de avance (cantidad de materias aprobadas o áreas de formación), sin modificar sus reglas.
