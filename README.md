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
