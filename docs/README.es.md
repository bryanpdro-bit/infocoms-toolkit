# InfoComs Toolkit — español

Herramienta de código abierto e independiente para generar portales estáticos de titulares a partir de RSS y Atom. Está pensada para comunidades, pequeños medios y desarrolladores que no quieren mantener una base de datos, contratar una API ni instalar un framework.

[English](../README.md)

**[Ver demostración en línea](https://bryanpdro-bit.github.io/infocoms-toolkit/)** — portal de ejemplo con entradas ficticias de RSS y Atom.

**[Probar Studio en tu navegador](https://bryanpdro-bit.github.io/infocoms-toolkit/studio/)** — importa XML, filtra titulares y exporta HTML o JSON, sin instalar nada ni crear cuentas. [Guía de Studio en español](../web/README.es.md).

## Funciones

- Lectura de RSS 2.0 y Atom 1.0 desde archivos locales en UTF-8 o URLs configuradas.
- Filtrado por antigüedad, deduplicación y eliminación de parámetros de seguimiento comunes.
- Portada y páginas por categoría, con diseño adaptable y navegación accesible.
- Generación de sitemap.xml, robots.txt, URLs canónicas y un archivo JSON de entradas.
- Atribución al medio original: muestra solo titulares, fechas, fuente y enlaces. No descarga artículos completos ni imágenes.
- Generación en un directorio temporal, para no sustituir un sitio válido si la construcción falla.

No se utiliza el repositorio privado ni los datos de producción de InfoComs. Los ejemplos son ficticios.

## Inicio rápido

Instala Python 3.10 o posterior. No hay dependencias externas de ejecución.

```sh
git clone https://github.com/bryanpdro-bit/infocoms-toolkit.git
cd infocoms-toolkit
python -m venv .venv
# Linux o macOS:
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -e .
infocoms-toolkit validate --config examples/config.json
infocoms-toolkit build --config examples/config.json --output dist/demo --offline --as-of 2026-12-22T00:00:00Z
python -m http.server 8000 --bind 127.0.0.1 --directory dist/demo
```

Abre http://127.0.0.1:8000. Verás tres noticias ficticias, ordenadas por fecha. La fecha fija hace que la demostración sea reproducible.

## Personaliza tu portal

Crea `config.json` y reemplaza los ejemplos por fuentes que tengas permiso de usar.

```json
{
  "title": "Noticias de mi comunidad",
  "description": "Selección de noticias locales",
  "base_url": "https://noticias.example.org/",
  "language": "es-PE",
  "max_age_days": 7,
  "max_items": 60,
  "sources": [
    {"name": "Comunidad", "category": "Local", "url": "https://noticias.example.org/rss.xml"}
  ]
}
```

```sh
infocoms-toolkit validate --config config.json
infocoms-toolkit build --config config.json --output dist/site
```

El contenido de `dist/site` se puede publicar directamente en un alojamiento estático. Consulta la [guía de despliegue](deployment.md) y la [referencia de configuración](configuration.md) (en inglés).

No utilices fuentes cuya reutilización esté prohibida. El hecho de que un RSS sea público no autoriza automáticamente la reproducción de sus contenidos. El programa usa URLs configuradas por el operador; no está diseñado para aceptar URLs de usuarios anónimos en un servicio web.

## Pruebas

Tras instalar el paquete, ejecuta:

```sh
python -m unittest discover -s tests -v
```

Las pruebas funcionan sin Internet. También se pueden ejecutar desde el código fuente con la variable de entorno PYTHONPATH=src.

## Limitaciones

Versión alfa. Solo se admiten RSS 2.0 y Atom 1.0 en UTF-8 y entradas con una fecha válida y zona horaria. No es un CMS, no recopila artículos completos, no verifica licencias y no mantiene un histórico de entradas no presentes en las fuentes. Cada nueva ejecución reconstruye el portal. El directorio de salida generado puede ser reemplazado: no almacenes archivos de trabajo en él.

## Participa

Comunica errores, propone mejoras o envía pull requests siguiendo la [guía de contribución](../CONTRIBUTING.md). No publiques credenciales ni información privada en las incidencias.

Licencia MIT.
