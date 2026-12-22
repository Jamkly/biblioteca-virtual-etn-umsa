# Material académico · Ingeniería Electrónica UMSA

Hay una carpeta por **sigla de materia**, compartida entre las menciones que la cursan.

- `Libros/`
- `Apuntes/`
- `Exámenes/`
- `Laboratorio/`: únicamente en las 23 materias con horas de práctica indicadas en el pensum original (columna «Práctica»).

## Cómo subir un recurso
1. En GitHub Desktop selecciona la rama `campus-v3`, haz Fetch origin y Pull origin si hay cambios.
2. Abre el repositorio (Repository → Show in Explorer) y localiza `material/<SIGLA - Nombre>/<categoría>/`.
3. Copia únicamente documentos propios, de libre distribución o con autorización. Usa nombres descriptivos (por ejemplo, `Parcial 1 - 2026.pdf`).
4. Haz commit y Push origin. Cloudflare Pages publica el catálogo automáticamente y marca las copias PDF con el aviso de gratuidad.
5. Comprueba la página de vista previa de campus-v3.

El archivo `.gitkeep` solo mantiene la carpeta disponible en GitHub; no aparece en la biblioteca. Si un archivo no encaja en las categorías, puede ir directamente dentro de la carpeta de la materia (aparecerá como Otros recursos).

**Importante:** no dupliques recursos compartidos por varias menciones. No incluyas archivos privados o datos personales. El máximo por archivo publicado en Pages es 25 MiB, también después de aplicar la marca de agua. Conviene guardar PDFs de menos de 20 MiB para tener margen; para una colección extensa usaremos R2, que aún no está integrado.

Las guías originales de ETN-902 siguen en `Guias 902/` para mantener sus enlaces actuales. A partir de ahora sube los nuevos recursos a `material/ETN-902 - Sistemas de Control II/`; el sitio combina ambas ubicaciones.
