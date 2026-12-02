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

- `generar.mjs` — el generador (plantillas con Satori → PNG con resvg).
- `config.json` — textos editables (portadas, títulos, dominio).
- `assets/logo1.png` (posts), `assets/mascota.png` (portada) — logo para los posts y mascota para la portada.
- `fonts/` — Archivo Black y Poppins (licencia OFL), incluidas para que se vea igual en cualquier máquina.
