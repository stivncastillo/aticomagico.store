import { useEffect, useMemo, useRef, useState } from "react";
import ProductCard from "@/components/ProductCard";

export interface ProductItem {
  slug: string;
  name: string;
  price: number;
  image: string;
  imageAlt?: string;
  category: string;
  inStock: boolean;
  salePrice?: number | null;
  weeklyDeal: boolean;
  isNew?: boolean;
}

interface Props {
  products: ProductItem[];
}

const PAGE_SIZE = 24;
const CATEGORY_PARAM = "categoria";
const QUERY_PARAM = "q";

function computeCategories(products: ProductItem[]): string[] {
  const unique = Array.from(new Set(products.map((p) => p.category)));
  return ["Todos", "Nuevos", "Descuentos", ...unique];
}

// Lee la categoria desde ?categoria=... en la URL (si existe y es valida)
// para que un link compartido abra el catalogo ya filtrado. Comparacion
// sin distinguir mayusculas/minusculas por si alguien edita el link a mano.
function readCategoryFromUrl(validCategories: string[]): string | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get(CATEGORY_PARAM);
  if (!raw) return null;
  return validCategories.find((c) => c.toLowerCase() === raw.toLowerCase()) ?? null;
}

// Lee la busqueda desde ?q=... en la URL (si existe) para que un link
// compartido abra el catalogo ya con el mismo texto buscado.
function readQueryFromUrl(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get(QUERY_PARAM) ?? "";
}

export default function ProductFilter({ products }: Props) {
  const [query, setQuery] = useState<string>(() => readQueryFromUrl());
  const [category, setCategory] = useState<string>(() => {
    const initialCategories = computeCategories(products);
    return readCategoryFromUrl(initialCategories) ?? "Todos";
  });
  const [page, setPage] = useState(1);
  const topRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(() => computeCategories(products), [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return products.filter((p) => {
      const matchesCategory =
        category === "Todos" ||
        (category === "Nuevos"
          ? p.isNew
          : category === "Descuentos"
            ? p.salePrice
            : p.category === category);

      const matchesQuery = p.name.toLowerCase().includes(q);

      return matchesCategory && matchesQuery;
    });
  }, [products, query, category]);

  // Cada vez que cambia la busqueda o la categoria, volvemos a la primera pagina.
  useEffect(() => {
    setPage(1);
  }, [query, category]);

  // Reflejamos categoria y busqueda en la URL (?categoria=Hogar&q=termo) para
  // que se pueda copiar y compartir el link tal cual con los dos filtros
  // aplicados - replaceState en vez de pushState para no llenar el
  // historial de "atras" con cada tecla o click. "Todos" y busqueda vacia
  // son el estado por defecto, asi que se dejan sin parametro para que el
  // link del catalogo general siga siendo limpio.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);

    if (category === "Todos") {
      url.searchParams.delete(CATEGORY_PARAM);
    } else {
      url.searchParams.set(CATEGORY_PARAM, category);
    }

    const trimmedQuery = query.trim();
    if (trimmedQuery === "") {
      url.searchParams.delete(QUERY_PARAM);
    } else {
      url.searchParams.set(QUERY_PARAM, trimmedQuery);
    }

    window.history.replaceState({}, "", url);
  }, [category, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  // Si el filtro deja menos paginas que la actual (ej: se borro un producto
  // de la ultima pagina), no nos quedamos varados en una pagina vacia.
  const currentPage = Math.min(page, totalPages);

  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  function goToPage(next: number) {
    const clamped = Math.min(Math.max(next, 1), totalPages);
    setPage(clamped);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div ref={topRef}>
      <div className="flex flex-col gap-4 sm:flex-col sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="¿Que se te antoja hoy?"
          className="w-full rounded-full border border-black/10 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-400"
        />

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={
                "rounded-full px-4 py-1.5 text-sm font-medium transition " +
                (category === cat
                  ? "bg-ink-900 text-white"
                  : "bg-black/5 text-ink-700 hover:bg-black/10")
              }
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-16 text-center text-sm text-ink-700">
          No encontramos nada asi. Prueba con otra palabra.
        </p>
      ) : (
        <>
          <p className="mt-6 text-sm text-ink-700">
            {filtered.length} producto{filtered.length === 1 ? "" : "s"}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {paginated.map((product) => (
              <ProductCard key={product.slug} {...product} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Paginacion del catalogo"
              className="mt-10 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="rounded-full bg-black/5 px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-black/5"
              >
                ← Anterior
              </button>

              <span className="text-sm font-medium text-ink-700">
                Pagina {currentPage} de {totalPages}
              </span>

              <button
                type="button"
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="rounded-full bg-black/5 px-4 py-2 text-sm font-medium text-ink-700 transition hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-black/5"
              >
                Siguiente →
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
