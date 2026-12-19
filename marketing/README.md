# Marketing — carruseles de Instagram

Genera las imágenes de Instagram (1080×1350) de El Paquetote leyendo
directamente el catálogo de Astro (`../src/content/products/*.json`).
No hay que armar ningún JSON a mano: lo que marques en el Excel/catálogo
es lo que sale en el carrusel.

## Instalación (una sola vez)

```bash
cd marketing
npm install
```

## Uso — Instagram

Cada carrusel es un archivo JSON en `publicaciones/` (ej:
`publicaciones/amigo-secreto-30k.json`) con toda su configuración: productos o
filtros, título, subtítulo, límite, etc. Las claves están explicadas en
[`publicaciones/README.md`](publicaciones/README.md).

```bash
npm run publicacion                         # lista las publicaciones que hay
npm run publicacion amigo-secreto-30k       # genera esa publicación
npm run publicacion amigo-secreto-30k -- --listar   # solo muestra qué productos entran
npm run semana                              # atajo de: npm run publicacion semana
npm run nuevos                              # atajo de: npm run publicacion nuevos
```

Para una nueva, copia `publicaciones/ejemplo.json` con otro nombre y cámbialo.
Las imágenes quedan en `salida/<fecha>-<nombre>/`, numeradas en el orden del
carrusel (`00-portada.png`, `01-...`). La carpeta se limpia en cada corrida.

Para pruebas rápidas sin crear archivo, las mismas opciones existen por
consola y le ganan al JSON (ver el encabezado de `generar.mjs`), por ejemplo:
`npm run publicacion semana -- --limite 3` o
`npm run generar -- --categoria cocina --filtro oferta --titulo "Cocina|en oferta"`.

## Facebook Marketplace

```bash
npm run marketplace -- vc-2638          # un producto
npm run marketplace -- 2638 2340        # varios (el "vc-" es opcional)
```

Genera en `salida/marketplace/<id>/` las fotos cuadradas (1080×1080, JPG)
de la publicación, más `publicacion.txt` con título, precio, categoría y
descripción listos para copiar y pegar en Marketplace. Al final de la
descripción de todos los productos se agrega el texto de pedidos/envíos que
está en `config.json` → `marketplace.textoPedidos` (edítalo ahí).

- `01-portada.jpg`: foto grande centrada (sin marco ni relleno) + nombre +
  precio (+ precio anterior tachado si hay oferta) + logo. Es la miniatura que
  se ve en el feed.
- `02.jpg`, `03.jpg`...: el resto de las fotos centradas sobre blanco, con el
  logo pequeño en la esquina y el WhatsApp abajo a la izquierda.
- Máximo 10 fotos (el límite de Marketplace).

**Fotos extra:** crea la carpeta `extras/<id>/` (ej: `extras/vc-2638/`) y
mete ahí las fotos que descargues que se ven mejor (jpg, png, webp o avif).
Entran **antes** que las del catálogo, ordenadas por nombre de archivo
(`1.jpg`, `2.jpg`, ...), así que la primera de esa carpeta es la que sale
en la portada. Después van las fotos del catálogo (`images`).

El WhatsApp (de `PUBLIC_WHATSAPP_NUMBER` en `../.env`) sale en una franja
al pie de la portada y en una píldora pequeña en las demás fotos.

## Otro número de WhatsApp

Por defecto las imágenes llevan el WhatsApp de `PUBLIC_WHATSAPP_NUMBER` en
`../.env`. Si una publicación necesita otro número, pásalo con `--whatsapp`
(solo cambia en esa corrida; el `.env` no se toca):

```bash
npm run publicacion semana -- --whatsapp 3001234567
npm run marketplace -- 2638 --whatsapp 3001234567
```

Acepta el número como lo escribas (`3001234567`, `"300 123 4567"`,
`+573001234567`) y lo muestra como `300 123 4567`. Si no tiene 10 dígitos,
el script te avisa y no genera nada. `--wp` funciona igual.

## De dónde sale cada dato

| En el post            | Viene de                                              |
| --------------------- | ----------------------------------------------------- |
| Nombre, categoría     | `name`, `category` del producto                       |
| Precio / tachado      | `salePrice` (si es menor que `price`) y `price`       |
| Foto                  | `image` (se descarga y se guarda en `.cache/`)        |
| Título del post       | `tituloPost` del JSON, o si no: `isNew` → "¡Producto nuevo!", con oferta → "¡Oferta de la semana!", si no → "¡Top de la semana!" |
| WhatsApp              | `--whatsapp` si lo pasas; si no, `PUBLIC_WHATSAPP_NUMBER` de `../.env` |
| Dominio, títulos automáticos de los posts, texto de Marketplace | `config.json` |

- Si la foto ya tiene fondo blanco se deja limpia; si tiene fondo propio, los
  lados se rellenan con la misma foto desenfocada.

## Archivos

- `generar.mjs` — el generador de Instagram (plantillas con Satori → PNG con resvg).
- `marketplace.mjs` — el generador de Facebook Marketplace.
- `extras/<id>/` — fotos adicionales por producto para Marketplace.
- `config.json` — dominio, títulos automáticos de los posts y texto de pedidos de Marketplace.
- `publicaciones/` — un JSON por carrusel de Instagram.
- `assets/logo1.png` (posts), `assets/mascota.png` (portada) — logo para los posts y mascota para la portada.
- `fonts/` — Archivo Black y Poppins (licencia OFL), incluidas para que se vea igual en cualquier máquina.
