import { defineCollection, z } from "astro:content";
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

export const collections = { products };
