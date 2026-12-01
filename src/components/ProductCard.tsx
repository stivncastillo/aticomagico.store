import AddToCartButton from "@/components/cart/AddToCartButton";
import { siteConfig } from "@/lib/config";
import { getDiscountPercent } from "@/lib/product";

/**
 * Tarjeta de producto UNICA para todo el sitio (home, catalogo con
 * filtros, pagina de ofertas, relacionados en el detalle de producto).
 *
 * Antes existian DOS versiones: esta (como componente .astro, para las
 * paginas estaticas) y una copia pegada a mano dentro de ProductFilter.tsx
 * (porque el catalogo necesita React para la busqueda/filtros/paginacion,
 * y un componente .astro no se puede importar ni renderizar desde un
 * archivo .tsx - son dos "compiladores" distintos, Astro no corre en el
 * navegador). Mantener dos copias del mismo markup fue justo lo que
 * causo que una etiqueta se actualizara en un lado y se quedara vieja en
 * el otro. Ahora hay un solo archivo: este, en React, usado en todos
 * lados (en las paginas .astro se hidrata con `client:visible`).
 */

export interface ProductCardProps {
  slug: string;
  name: string;
  price: number;
  salePrice?: number | null;
  image: string;
  imageAlt?: string;
  category: string;
  inStock: boolean;
  weeklyDeal: boolean;
  isNew?: boolean;
}

const formatter = new Intl.NumberFormat(siteConfig.locale, {
  style: "currency",
  currency: siteConfig.currency,
  maximumFractionDigits: 0,
});

export default function ProductCard({
  slug,
  name,
  price,
  salePrice,
  image,
  imageAlt,
  category,
  inStock,
  isNew,
}: ProductCardProps) {
  const discount = getDiscountPercent(price, salePrice ?? null);
  const hasDiscount = !!salePrice;

  return (
    <article
      className="card relative group flex flex-col overflow-hidden"
      data-category={category}
    >
      {/* Etiquetas de la esquina superior izquierda, apiladas si hay mas
          de una: "Nuevo" (verde, siguiendo la misma convencion que el
          rojo de descuento: verde = novedad/disponible) arriba,
          descuento (rojo, contrasta mejor que el naranja de marca que ya
          usan los botones de compra) debajo. En pill, no circulo, para
          que no se vea apretada con porcentajes de 2-3 digitos
          (ej. "-100%"). */}
      {(isNew || hasDiscount) && (
        <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1">
          {isNew && (
            <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
              Nuevo
            </span>
          )}
          {hasDiscount && (
            <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
              -{discount}%
            </span>
          )}
        </div>
      )}

      <a
        href={`/producto/${slug}`}
        className="relative block aspect-square overflow-hidden bg-black/5"
      >
        <img
          src={image}
          alt={imageAlt || name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {!inStock && (
          <span className="absolute right-3 top-3 rounded-full bg-ink-900/90 px-3 py-1 text-xs font-semibold text-white">
            Agotado
          </span>
        )}
      </a>

      <div className="flex flex-1 flex-col gap-2 p-4 justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {category}
          </p>
          <a
            href={`/producto/${slug}`}
            className="font-semibold text-ink-900 hover:text-brand-600"
          >
            {name}
          </a>

          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-bold text-ink-900">
              {formatter.format(salePrice ?? price)}
            </span>
            {salePrice && (
              <span className="text-sm text-slate-400 line-through">
                {formatter.format(price)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <AddToCartButton
            product={{ slug, name, price, image, inStock, salePrice }}
            variant="block"
          />
        </div>
      </div>
    </article>
  );
}
