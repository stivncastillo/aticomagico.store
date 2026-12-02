import { useEffect, useRef, useState } from "react";
import { addToCart } from "@/lib/cart";
import { BagIcon, CheckIcon } from "./icons";

export interface ComboCartInput {
  slug: string;
  name: string;
  price: number;
  image: string;
  includes: string[];
}

interface Props {
  combo: ComboCartInput;
}

/**
 * Agrega el combo ENTERO al carrito como una sola linea (mismo slug,
 * nombre y precio fijo del combo - no se desarma en los productos
 * sueltos que lo componen). La cantidad +/- del carrito despues
 * significa "cuantos combos", no cuanto de cada producto suelto - el
 * carrito no necesita saber nada especial de combos, solo recibe un
 * CartItem mas con su "includes" para mostrar que trae.
 */
export default function AddComboButton({ combo }: Props) {
  const [justAdded, setJustAdded] = useState(false);
  const timeoutRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timeoutRef.current), []);

  function handleAdd() {
    addToCart(
      {
        slug: combo.slug,
        name: combo.name,
        price: combo.price,
        image: combo.image,
        includes: combo.includes,
      },
      1
    );
    setJustAdded(true);
    window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setJustAdded(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={handleAdd}
      className="flex w-full items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
    >
      {justAdded ? <CheckIcon className="h-4 w-4" /> : <BagIcon className="h-4 w-4" />}
      {justAdded ? "¡Tuyo!" : "Agregar combo a mi paquetote"}
    </button>
  );
}
