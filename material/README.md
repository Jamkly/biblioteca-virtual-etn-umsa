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

El archivo `.gitkeep` solo mantiene la carpeta disponible en GitHub; no aparece en la biblioteca. Los programas analíticos se reservan para la raíz de cada materia; otros archivos sin categoría aparecerán como Otros recursos.

**Importante:** no dupliques recursos compartidos por varias menciones. No incluyas archivos privados o datos personales. El máximo por archivo publicado en Pages es 25 MiB, también después de aplicar la marca de agua. Conviene guardar PDFs de menos de 20 MiB para tener margen; para una colección extensa usaremos R2, que aún no está integrado.

Para ETN-902 sube los recursos a `material/ETN-902 - Sistemas de Control II/`. Si se vuelven a añadir archivos en la ubicación antigua `Guias 902/`, también se reconocerán como material.

## Programas analíticos

Copia un PDF llamado `Plan de estudios.pdf` en la raíz de la carpeta de la materia, junto a Libros, Apuntes, Exámenes y Laboratorio (si corresponde). El build lo reconoce automáticamente, lo muestra en su desplegable sin contarlo como recurso y publica el PDF intacto. También admite `Programa analítico.pdf` y sufijos con guion (por ejemplo, `Plan de estudios - Laboratorio.pdf`, `Plan de estudios - Control.pdf`, `Plan de estudios - Telecomunicaciones.pdf` o `Plan de estudios - Sistemas de Computación.pdf`). Si la materia tiene variantes, el selector de programa prioriza la mención elegida. Convierte Word a PDF antes de publicar.

Los originales recibidos están en `planes-originales/`; no se publican como materiales. Consulta [el registro de importación](../planes-importacion.md) para conocer los pendientes y las erratas detectadas.
