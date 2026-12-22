# Material académico · Ingeniería Electrónica UMSA

Hay una carpeta por **sigla de materia**, compartida entre todas las menciones que la cursan. Dentro de cada materia encontrarás:

- `Apuntes/`
- `Guías de laboratorio/`
- `Prácticas/`
- `Exámenes/`
- `Libros/`

## Cómo subir un recurso
1. En GitHub Desktop selecciona la rama `campus-v3`, haz Fetch origin y Pull origin si hay cambios.
2. Abre el repositorio (Repository → Show in Explorer) y localiza `material/<SIGLA - Nombre>/<categoría>/`.
3. Copia únicamente documentos propios, de libre distribución o con autorización. Usa nombres descriptivos (por ejemplo, `Parcial 1 - 2026.pdf`).
4. Haz commit y Push origin. Cloudflare Pages publica el catálogo automáticamente y marca las copias PDF con el aviso de gratuidad.
5. Comprueba la página de vista previa de campus-v3.

El archivo `.gitkeep` solo mantiene la carpeta disponible en GitHub; no aparece en la biblioteca. Puedes agregar otras categorías o poner archivos directamente dentro de la carpeta de la materia (aparecerán como Otros recursos).

**Importante:** no dupliques los recursos compartidos por varias menciones. No incluyas archivos privados o datos personales. El límite por archivo publicado en Pages es 25 MiB, también después de aplicar la marca de agua. Conviene guardar PDFs de menos de 20 MiB para tener margen; para grandes archivos o una colección extensa usaremos R2, que aún no está integrado.

Las guías originales de ETN-902 siguen en `Guias 902/` para mantener sus enlaces actuales. A partir de ahora sube los nuevos recursos a `material/ETN-902 - Sistemas de Control II/`; la página combina ambas ubicaciones.
