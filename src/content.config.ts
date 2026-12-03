import { defineCollection, reference, z } from "astro:content";
import { glob } from "astro/loaders";

const products = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/products" }),
  schema: z.object({
    name: z.string(),
    price: z.number().positive(),
    salePrice: z.number().positive().optional().nullable(),
    description: z.string(),
    category: z.string(),
    // Ruta de imagen: por defecto usamos un placeholder.
    // Cuando tengas fotos reales, ponlas en /public/images/productos/
    // y cambia este valor a algo como "/images/productos/mi-producto.jpg"
    image: z.string().default("https://placehold.co/600x600/1a1a1a/ffffff?text=El+Paquetote"),
    // Fotos adicionales para el carousel de la pagina de producto (la
    // primera suele repetir `image`, la portada). Si no hay, el carousel
    // muestra solo `image`.
    images: z.array(z.string()).optional(),
    imageAlt: z.string().optional(),
    featured: z.boolean().default(false),
    inStock: z.boolean().default(true),
    weeklyDeal: z.boolean().default(true),
    // Producto nuevo: muestra la etiqueta "Nuevo" y lo sube al principio
    // del catalogo. Se marca con la columna "es_nuevo" del Excel (ver
    // scripts/import-excel.mjs) - acordate de desmarcarlo cuando el
    // producto deje de ser una novedad.
    isNew: z.boolean().default(false),
  }),
});

/**
 * Combos armados a mano por Stiven (no vienen del Excel del proveedor -
 * ver el doc de estrategia de combos/temporadas para el proceso real:
 * calculadora de margen en Sheets, regla de ~10% max de descuento sobre
 * la suma de precios sueltos, etc). Cada combo referencia productos que
 * YA existen en el catalogo por su slug (`reference("products")`) - si
 * algun dia ese producto se despublica o el slug esta mal escrito, el
 * build falla con un error claro en vez de mostrar un combo roto en el
 * sitio.
 */
const combos = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/combos" }),
  schema: z.object({
    name: z.string(),
    // Precio final del combo, el que ya paso por la calculadora de
    // margen - no se recalcula en el sitio, se muestra tal cual.
    price: z.number().positive(),
    // Texto largo para la pagina de detalle del combo (/combos/<slug>).
    // Opcional: si no esta, la pagina simplemente no muestra esa seccion.
    description: z.string().optional(),
    items: z
      .array(
        z.object({
          product: reference("products"),
          qty: z.number().int().positive().default(1),
        })
      )
      .min(2),
    freeShipping: z.boolean().default(false),
    // Vigencia opcional (ej: un combo solo para diciembre). Si se omite
    // alguna, no hay limite en ese extremo - ver isComboActive() en
    // src/lib/combo.ts, incluye una nota importante sobre que esto se
    // evalua solo en el momento del build (el sitio es estatico).
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  }),
});

export const collections = { products, combos };
