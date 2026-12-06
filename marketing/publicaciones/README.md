# Publicaciones

Cada archivo `.json` de esta carpeta es un carrusel de Instagram. Para generarlo:

```bash
npm run publicacion amigo-secreto-30k          # usa publicaciones/amigo-secreto-30k.json
npm run publicacion                            # lista las publicaciones que hay
npm run publicacion amigo-secreto-30k -- --listar   # solo muestra qué productos entran
```

Para una publicación nueva, copia `ejemplo.json` con otro nombre y cámbialo.

## Claves

Todas son opcionales, salvo `titulo` si la publicación lleva portada.

| Clave | Ejemplo | Qué hace |
| --- | --- | --- |
| `titulo` | `"Amigo secreto\|hasta $30.000"` | Título de la portada. `\|` es salto de línea |
| `subtitulo` | `"Regalos que..."` | Texto debajo del título |
| `sinPortada` | `true` | No genera portada |
| `tituloPost` | `"¡Combo\|del mes!"` | Título de todos los posts. Si no está: "¡Producto nuevo!" / "¡Oferta de la semana!" / "¡Top de la semana!" según el producto |
| `productos` | `["2638", "2340"]` | Lista fija de productos, en ese orden (el `vc-` es opcional). Si está, los filtros de abajo no aplican (solo `limite`) |
| `categoria` | `"cocina"` o `["hogar", "cocina"]` | Una o varias categorías. Sin importar mayúsculas ni tildes, y basta parte del nombre (`"jugueteria"`) |
| `filtro` | `"oferta"` o `["semana", "oferta"]` | `semana`, `nuevo`, `oferta`, `destacado`. Si pones varios, debe cumplir todos |
| `buscar` | `"termo"` | Que el nombre contenga ese texto |
| `precioMin` / `precioMax` | `30000` | Rango del precio final (el de oferta si hay) |
| `incluirAgotados` | `true` | Por defecto se excluyen los productos agotados |
| `orden` | `"precio"` | `descuento` (por defecto), `precio`, `-precio`, `nombre`, `aleatorio` |
| `limite` | `10` | Máximo de productos (Instagram admite 20 imágenes contando la portada) |
| `carpeta` | `"amigo-secreto"` | Carpeta de salida en `salida/` (por defecto `<fecha>-<nombre del archivo>`) |

| `tema` | `"violeta"` | Paleta de colores de la portada y de los posts. Ver abajo |
| `colores` | `{ "titulo": "#FFFFFF" }` | Cambia colores puntuales encima del tema |

Si escribes mal una clave (ej. `"precioMaximo"`), el script te avisa.

**Truco:** arma la publicación con filtros, corre `--listar`, y te imprime la
línea `"productos": [...]` lista para pegar en el JSON si quieres fijar esa
selección y quitar o reordenar productos a mano.

## Colores (tema)

Para que no todas las publicaciones se vean iguales, cada una puede llevar su
`tema`. El tema pinta la portada, los textos y el marco de la foto de los
posts, y la franja de abajo; así el carrusel se ve como una sola pieza. El
fondo de los posts es siempre blanco. Los temas están en `config.json` → `temas`:

`naranja` (el de siempre, por defecto), `violeta`, `noche`, `crema`,
`mostaza`, `navidad`.

Para verlos todos con el título de tu publicación antes de escoger:

```bash
npm run publicacion amigo-secreto-pobre -- --temas
```

Eso deja, por cada tema, la portada y un post de muestra (con el primer
producto de la publicación) en `salida/<fecha>-<nombre>-temas/`. También
puedes probar uno sin tocar el JSON con `-- --tema noche`.

Si quieres cambiar solo un color del tema, usa `colores` (formato hex):

```json
{
  "tema": "navidad",
  "colores": { "titulo": "#FFFFFF", "circulo": "#F2B935" }
}
```

| Color | Qué pinta |
| --- | --- |
| `fondo` / `fondoAbajo` | Fondo de la portada (arriba / abajo, para el degradado; si son iguales queda plano) |
| `titulo` | Título grande de la portada |
| `subtitulo` | Texto debajo del título |
| `circulo` | Círculo detrás de la mascota |
| `pie` | Franja de abajo (portada y posts) |
| `pieTexto` | "DESLIZA" y el número de WhatsApp |
| `pieAcento` | Flecha, "WHATSAPP" y el dominio |
| `postTitulo` | Título de arriba de cada post |
| `postMarco` | Borde y sombra de la foto |
| `postCategoria` | Categoría y precio anterior tachado |
| `postNombre` | Nombre del producto |
| `postPrecio` | Precio |

Para crear un tema nuevo que puedas reusar, cópialo en `config.json` →
`temas` con otro nombre. Si a un tema le faltan los colores `post...`, los
posts quedan con los colores originales. Si pones un color de texto que casi
no se ve sobre blanco (blanco, crema, amarillo muy claro), el script te avisa
y usa el original.
