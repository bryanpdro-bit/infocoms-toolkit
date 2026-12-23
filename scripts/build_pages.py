"""Build the project's public demonstration and interactive Studio reproducibly."""
from __future__ import annotations

import argparse
import html
import json
import shutil
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from infocoms_toolkit.config import load_config
from infocoms_toolkit.feeds import collect, parse_date
from infocoms_toolkit.site import publish

CLOCK = "2026-12-22T00:00:00Z"
STORIES = (
    ("taller", "Un laboratorio comunitario abre un taller solar", "Ejemplo RSS ficticio para demostrar la eliminación de parámetros de seguimiento y enlaces duplicados."),
    ("mapa", "Voluntarios cartografían la accesibilidad del barrio", "Ejemplo RSS ficticio que aparece en la categoría Tecnología."),
    ("club", "Una biblioteca inaugura un club de programación gratuito", "Ejemplo Atom ficticio que aparece en la categoría Comunidad."),
    ("antigua", "Entrada antigua ficticia", "Ejemplo RSS ficticio que permite comprobar cómo se excluyen titulares antiguos con los filtros."),
)


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []

    def handle_starttag(self, tag, attrs):
        self.hrefs.extend(value for key, value in attrs if key in {"href", "src"} and value)


def build(output: Path) -> None:
    config = load_config(ROOT / "examples/pages/config.json")
    clock = parse_date(CLOCK)
    result = collect(config, clock, offline=True)
    if result.failed_sources or len(result.entries) != 3:
        raise RuntimeError("demonstration input did not produce three unique recent entries")
    publish(config, result.entries, clock, output)
    folder = output / "fuentes"
    folder.mkdir()
    for slug, title, description in STORIES:
        (folder / f"{slug}.html").write_text(
            f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)} · Ejemplo ficticio</title><link rel="stylesheet" href="../style.css"><meta name="robots" content="noindex"></head>
<body><header><div class="wrap"><a class="brand" href="../index.html">InfoComs Toolkit</a><p>Fuente de muestra ficticia</p></div></header><main class="wrap"><p><a href="../index.html">Volver a la demostración</a></p><h1>{html.escape(title)}</h1><p>{html.escape(description)} No describe un hecho real.</p><p><a href="../studio/">Probar Studio</a> · <a href="https://github.com/bryanpdro-bit/infocoms-toolkit">Ver código fuente y documentación en GitHub</a></p></main></body></html>''', encoding="utf-8"
        )
    for page in [output / "index.html", *(output / "categories").glob("*.html")]:
        prefix = "./" if page.parent == output else "../"
        content = page.read_text(encoding="utf-8")
        content = content.replace("</header>", f'<div class="wrap"><a class="studio-link" href="{prefix}studio/">Probar con tus propias fuentes RSS y Atom →</a></div></header>')
        content = content.replace("<p>Creado con InfoComs Toolkit</p>", '<p><a href="https://github.com/bryanpdro-bit/infocoms-toolkit">Código fuente, instalación y documentación (MIT)</a> · Demo con datos ficticios</p>')
        content = content.replace("Los titulares enlazan a sus fuentes originales. Lee los artículos completos en el medio de origen.", "Los titulares de esta demo enlazan a páginas ficticias de muestra.")
        page.write_text(content, encoding="utf-8")
    with (output / "style.css").open("a", encoding="utf-8") as handle:
        handle.write("\n.studio-link{display:inline-block;margin-top:1.2rem;background:#e1f6ea;color:#123d30;padding:.65rem 1rem;border-radius:6px;font-weight:700;text-decoration:none}.studio-link:hover{text-decoration:underline}\n")
    studio = output / "studio"
    studio.mkdir()
    for filename in ("index.html", "styles.css", "app.mjs", "core.mjs"):
        shutil.copyfile(ROOT / "web" / filename, studio / filename)
    (output / ".nojekyll").write_text("", encoding="utf-8")
    # Include Studio in the sitemap, but not mock source pages.
    tree = ET.parse(output / "sitemap.xml")
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("",ns)
    url = ET.SubElement(tree.getroot(), f"{{{ns}}}url")
    ET.SubElement(url, f"{{{ns}}}loc").text = config.base_url + "studio/"
    tree.write(output / "sitemap.xml", encoding="utf-8", xml_declaration=True)
    for page in output.rglob("*.html"):
        parser = Links()
        parser.feed(page.read_text(encoding="utf-8"))
        for href in parser.hrefs:
            link = urlsplit(href)
            if href.startswith(config.base_url):
                candidate = output / unquote(link.path.removeprefix(urlsplit(config.base_url).path))
            elif link.scheme or href.startswith("#"):
                continue
            else:
                candidate = page.parent / unquote(link.path)
            if not candidate.exists():
                raise RuntimeError(f"Broken demo link: {page}: {href}")
    data = json.loads((output / "entries.json").read_text(encoding="utf-8"))
    assert len(data["entries"]) == 3
    print(f"Built and checked {len(list(output.rglob('*.html')))} HTML pages, plus Studio assets at {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist/pages")
    build(parser.parse_args().output.resolve())
