# InfoComs Toolkit Studio — español

Una herramienta gratuita en el navegador para acompañar al generador de Python. Permite importar RSS y Atom, filtrar y revisar titulares, y descargar HTML autónomo o JSON. No utiliza cuentas, dependencias de JavaScript en ejecución, analítica, API propia ni almacenamiento persistente.

[Abre la herramienta pública](https://bryanpdro-bit.github.io/infocoms-toolkit/studio/)

## Uso
1. Carga los datos ficticios para explorar las funciones o introduce el nombre y la categoría de tu fuente.
2. Selecciona un archivo XML UTF-8, pega el contenido XML o ingresa una URL HTTPS pública con permisos CORS.
3. Revisa la vista previa, cambia la antigüedad, el máximo de titulares y la categoría.
4. Personaliza el nombre y la descripción del portal y descarga el HTML o JSON.

Si una URL no se puede descargar debido a CORS, redirecciones u otras restricciones, descarga el archivo XML directamente desde una fuente autorizada e impórtalo. La herramienta no utiliza proxies ni evade restricciones de acceso. Usa solamente contenido que tengas permiso de reutilizar.

## Privacidad
Los archivos y el XML pegado se procesan localmente en la memoria del navegador. Recargar la página elimina tus fuentes de la sesión. El modo URL solo contacta al proveedor cuando pulsas «Añadir fuente»; omite credenciales y referente. Los enlaces de los titulares permiten visitar el origen. El programa no copia cuerpos de noticias ni imágenes.

## Ejecutar y contribuir
```sh
python -m http.server 8000 --bind 127.0.0.1 --directory web
```
Abre http://127.0.0.1:8000. Lee la [guía de pruebas y límites](README.md) (en inglés). La licencia es MIT.
