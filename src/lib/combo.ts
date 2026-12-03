import { getCollection, getEntry, type CollectionEntry } from "astro:content";

type Combo = CollectionEntry<"combos">;
type Product = CollectionEntry<"products">;

export interface ResolvedComboItem {
  product: Product;
  qty: number;
}

/**
 * Resuelve las referencias a producto de un combo (combo.data.items trae
 * {product: {collection, id}, qty} - hay que pedirle a Astro el producto
 * real). Es async porque getEntry lo es - se llama con await desde el
 * frontmatter de una pagina .astro, nunca desde un componente cliente.
 * Si algun producto referenciado no existe, tira un error claro (no
 * deberia pasar nunca gracias a reference() en el schema, pero por las
 * dudas).
 */
export async function resolveComboItems(combo: Combo): Promise<ResolvedComboItem[]> {
  return Promise.all(
    combo.data.items.map(async ({ product, qty }) => {
      const resolved = await getEntry(product);
      if (!resolved) {
        throw new Error(
          `El combo "${combo.data.name}" referencia un producto que no existe: ${product.id}`
        );
      }
      return { product: resolved, qty };
    })
  );
}

/** Suma lo que costarian los productos del combo comprados sueltos, al precio de lista (no el de oferta - el combo compite contra el precio normal del catalogo). */
export function getComboLoosePrice(items: ResolvedComboItem[]): number {
  return items.reduce((sum, { product, qty }) => sum + product.data.price * qty, 0);
}

/** % de ahorro del combo contra la suma de precios sueltos (0 si el combo no es mas barato). */
export function getComboDiscountPercent(loosePrice: number, comboPrice: number): number {
  if (loosePrice <= 0 || comboPrice >= loosePrice) return 0;
  return Math.ceil(((loosePrice - comboPrice) / loosePrice) * 100);
}

/** Lista de nombres para mostrar en la tarjeta, el carrito y el mensaje de WhatsApp (ej: "Molino Para Cafe x2"). */
export function getComboIncludesList(items: ResolvedComboItem[]): string[] {
  return items.map(({ product, qty }) =>
    qty > 1 ? `${product.data.name} x${qty}` : product.data.name
  );
}

/**
 * OJO: el sitio es 100% estatico (sin backend) - startDate/endDate solo
 * se evaluan en el momento de correr `npm run build`. Un combo vencido
 * sigue visible en produccion hasta el proximo build+deploy, no
 * desaparece solo a medianoche. Si Stiven quiere que un combo se apague
 * en una fecha exacta sin tocar nada, va a necesitar un deploy
 * automatico programado del lado de su hosting (todavia sin elegir) -
 * mientras tanto, lo mas simple es acordarse de re-deployar el sitio
 * cuando cambie de temporada, igual que ya hace con el catalogo.
 */
export function isComboActive(combo: Combo, now: Date = new Date()): boolean {
  const { startDate, endDate } = combo.data;
  if (startDate && now < startDate) return false;
  if (endDate && now > endDate) return false;
  return true;
}

/**
 * Texto corto para mostrarle al usuario desde cuando el combo deja de
 * estar disponible. Es solo informativo para el usuario - lo que
 * realmente decide si el combo sigue publicado es isComboActive() en el
 * momento del build (ver la nota de arriba). undefined si el combo no
 * tiene endDate.
 */
export function formatComboEndDate(endDate: Date | undefined, locale: string): string | undefined {
  if (!endDate) return undefined;
  const formatter = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" });
  return `Disponible hasta el ${formatter.format(endDate)}`;
}

/** Lo que una tarjeta de combo necesita, ya con todo resuelto/calculado. */
export interface ComboCardData {
  slug: string;
  name: string;
  price: number;
  description?: string;
  freeShipping: boolean;
  loosePrice: number;
  discountPercent: number;
  includes: string[];
  collageImages: string[];
  endDate?: Date;
}

/**
 * Trae todos los combos vigentes (ver isComboActive) con sus productos ya
 * resueltos y los numeros ya calculados - lo que necesitan tanto la
 * pagina /combos como la seccion del home, en un solo lugar para no
 * duplicar esta logica en los dos.
 */
export async function getActiveCombos(now: Date = new Date()): Promise<ComboCardData[]> {
  const allCombos = await getCollection("combos");
  const active = allCombos.filter((combo) => isComboActive(combo, now));

  return Promise.all(
    active.map(async (combo) => {
      const items = await resolveComboItems(combo);
      const loosePrice = getComboLoosePrice(items);
      return {
        slug: combo.id,
        name: combo.data.name,
        price: combo.data.price,
        description: combo.data.description,
        freeShipping: combo.data.freeShipping,
        loosePrice,
        discountPercent: getComboDiscountPercent(loosePrice, combo.data.price),
        includes: getComboIncludesList(items),
        collageImages: items.map(({ product }) => product.data.image),
        endDate: combo.data.endDate,
      };
    })
  );
}
