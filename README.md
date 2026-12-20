# KAIRA Widget

Un widget de accesibilidad para que cada persona adapte la lectura y navegación de tu web a sus necesidades.

![KAIRA Widget abierto sobre la página de prueba](demo/widget-preview.png)

## Instalación rápida

**1.** Pega este script justo antes de `</body>`:

```html
<script src="https://kaira-widget.pages.dev/kaira.js" async></script>
```

El botón del widget aparecerá automáticamente en la página.

**2. Opcional:** añade la clave de tu sitio para cargar su tema personalizado:

```html
<script src="https://kaira-widget.pages.dev/kaira.js" data-site-key="TU_CLAVE" async></script>
```

Sin clave, KAIRA usa su tema azul predeterminado.

## Funciones

Ajuste de texto, contraste, espaciado, fuente OpenDyslexic, guía de lectura, cursor grande, pausa de animaciones, descripciones de imágenes y navegación por teclado. Incluye perfiles rápidos e interfaz en español e inglés.

## Opciones básicas

| Atributo | Uso |
| :--- | :--- |
| `data-site-key` | Clave opcional para cargar la configuración visual del sitio. |

El idioma se detecta automáticamente y también puede cambiarse desde el widget.

## Licencia

KAIRA Widget usa licencia MIT. La fuente OpenDyslexic se distribuye bajo SIL Open Font License 1.1.
