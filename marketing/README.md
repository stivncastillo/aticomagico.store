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

## Uso

```bash
npm run semana    # productos con weeklyDeal: true  (columna promo_semanal del Excel)
npm run nuevos    # productos con isNew: true       (columna es_nuevo del Excel)

# productos puntuales, en el orden que quieras:
node generar.mjs --productos vc-2638,vc-2340

# sin la imagen de portada:
node generar.mjs --modo semana --sin-portada
```

Las imágenes quedan en `salida/<fecha>-<modo>/`, ya numeradas en el orden
del carrusel (`00-portada.png`, `01-...`, `02-...`). Solo es subirlas a
Instagram en ese orden.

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

## De dónde sale cada dato

| En el post            | Viene de                                              |
| --------------------- | ----------------------------------------------------- |
| Nombre, categoría     | `name`, `category` del producto                       |
| Precio / tachado      | `salePrice` (si es menor que `price`) y `price`       |
| Foto                  | `image` (se descarga y se guarda en `.cache/`)        |
| Título del post       | `isNew` → "¡Producto nuevo!", con oferta → "¡Oferta de la semana!", si no → "¡Top de la semana!" |
| WhatsApp              | `PUBLIC_WHATSAPP_NUMBER` de `../.env`                 |
| Dominio, textos de portada, títulos | `config.json`                           |

- Solo entran productos con `inStock` distinto de `false`.
- En modo semana/nuevos se ordenan por mayor descuento primero.
- Instagram admite 20 imágenes por carrusel: si hay más, se usan las primeras
  19 + portada (`maxPosts` en `config.json`).
- Si la foto ya tiene fondo blanco se deja limpia; si tiene fondo propio, los
  lados se rellenan con la misma foto desenfocada.

## Archivos

- `generar.mjs` — el generador de Instagram (plantillas con Satori → PNG con resvg).
- `marketplace.mjs` — el generador de Facebook Marketplace.
- `extras/<id>/` — fotos adicionales por producto para Marketplace.
- `config.json` — textos editables (portadas, títulos, dominio).
- `assets/logo1.png` (posts), `assets/mascota.png` (portada) — logo para los posts y mascota para la portada.
- `fonts/` — Archivo Black y Poppins (licencia OFL), incluidas para que se vea igual en cualquier máquina.
