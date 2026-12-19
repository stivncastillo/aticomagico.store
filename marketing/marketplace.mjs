// Genera las fotos de una publicación de Facebook Marketplace (1080x1080)
// para uno o varios productos del catálogo.
//
// Uso:
//   npm run marketplace -- vc-2638
//   npm run marketplace -- 2638 2340        (el "vc-" es opcional)
//   npm run marketplace -- 2638 --whatsapp 3001234567   (otro número solo en esta corrida)
//
// Fotos que entran, en este orden (máximo 10, el límite de Marketplace):
//   1. Las que pongas en extras/<id>/  (ordenadas por nombre: 1.jpg, 2.jpg...)
//   2. Las del catálogo (`images`, o `image` si no hay galería)
// La primera foto de esa lista es la que se usa en la portada.
//
// Salida: salida/marketplace/<id>/01-portada.jpg, 02.jpg, ... + publicacion.txt
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..");
const PRODUCTOS_DIR = path.join(RAIZ, "src/content/products");
const EXTRAS_DIR = path.join(AQUI, "extras");
const CACHE_DIR = path.join(AQUI, ".cache");
const MAX_FOTOS = 10;
const config = JSON.parse(fs.readFileSync(path.join(AQUI, "config.json"), "utf8"));
// Texto fijo que va al final de la descripción de todas las publicaciones
const TEXTO_PEDIDOS = (config.marketplace?.textoPedidos || "").trim();
const S = 1080; // lado del cuadrado
const EXT_IMG = /\.(jpe?g|png|webp|avif)$/i;

// Argumentos: ids de productos + opcional --whatsapp 3001234567 (o --wp, o --whatsapp=...)
const argsCrudos = process.argv.slice(2);
let wpConsola;
const argsIds = [];
for (let i = 0; i < argsCrudos.length; i++) {
  const t = argsCrudos[i];
  const m = t.match(/^--(whatsapp|wp)(?:=(.*))?$/s);
  if (m) {
    wpConsola = m[2] ?? argsCrudos[++i];
    if (wpConsola === undefined) {
      console.error("Falta el número después de --whatsapp");
      process.exit(1);
    }
  } else if (t.startsWith("--")) {
    console.error(`No conozco la opción ${t}. Uso: npm run marketplace -- vc-2638 [--whatsapp 3001234567]`);
    process.exit(1);
  } else {
    argsIds.push(t);
  }
}

// 573023798525 → "302 379 8525"
const formatearWhatsapp = (num = "") => {
  const local = String(num).replace(/\D/g, "").replace(/^57/, "");
  return local.length === 10 ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : local;
};
// WhatsApp: el de --whatsapp si lo pasas; si no, el de ../.env
function leerWhatsapp() {
  if (wpConsola !== undefined) {
    if (formatearWhatsapp(wpConsola).replace(/\D/g, "").length !== 10) {
      console.error(`El WhatsApp "${wpConsola}" no parece un celular colombiano de 10 dígitos (ej: 3001234567 o +57 300 123 4567).`);
      process.exit(1);
    }
    const wp = formatearWhatsapp(wpConsola);
    console.log(`WhatsApp personalizado para esta corrida: ${wp}`);
    return wp;
  }
  const f = path.join(RAIZ, ".env");
  if (!fs.existsSync(f)) return "";
  const linea = fs.readFileSync(f, "utf8").split("\n").find((l) => l.trim().startsWith("PUBLIC_WHATSAPP_NUMBER="));
  return formatearWhatsapp(linea?.split("=")[1] || "");
}
const WHATSAPP = leerWhatsapp();

const C = {
  naranja: "#FF9D50",
  naranja400: "#FFB57F",
  violetaOsc: "#2E1065",
  blanco: "#FFFFFF",
};
const fuente = (f) => fs.readFileSync(path.join(AQUI, "fonts", f));
const fonts = [
  { name: "Poppins", data: fuente("Poppins-Medium.ttf"), weight: 500, style: "normal" },
  { name: "Poppins", data: fuente("Poppins-Bold.ttf"), weight: 700, style: "normal" },
  { name: "Archivo Black", data: fuente("ArchivoBlack-Regular.ttf"), weight: 400, style: "normal" },
];
const DISPLAY = "Archivo Black";

const h = (type, style = {}, ...children) => ({
  type,
  props: { style: { display: "flex", ...style }, children: children.flat().filter((c) => c !== null && c !== false && c !== undefined) },
});
const img = (src, style) => ({ type: "img", props: { src, style } });
const cop = (n) => "$" + Math.round(n).toLocaleString("es-CO").replace(/,/g, ".");

// ---------- imágenes ----------
async function bufferImagen(src) {
  if (/^https?:\/\//.test(src)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const archivo = path.join(CACHE_DIR, crypto.createHash("sha1").update(src).digest("hex"));
    if (fs.existsSync(archivo)) return fs.readFileSync(archivo);
    const res = await fetch(src);
    if (!res.ok) throw new Error(`no se pudo descargar (${res.status})`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(archivo, buf);
    return buf;
  }
  if (path.isAbsolute(src) && fs.existsSync(src)) return fs.readFileSync(src);
  return fs.readFileSync(path.join(RAIZ, "public", src.replace(/^\//, "")));
}

async function dataUri(input, maxSide = 1400) {
  const buf = await sharp(input).rotate().resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const meta = await sharp(buf).metadata();
  return { src: `data:image/png;base64,${buf.toString("base64")}`, w: meta.width, h: meta.height };
}

// Foto encajada y centrada en una caja w×h, sobre blanco (sin relleno difuso)
async function fotoEnCaja(buf, w, hh) {
  const foto = await dataUri(buf);
  const esc = Math.min(w / foto.w, hh / foto.h);
  return [
    h("div", { width: w, height: hh, alignItems: "center", justifyContent: "center" },
      img(foto.src, { width: Math.round(foto.w * esc), height: Math.round(foto.h * esc) }),
    ),
  ];
}

async function logoNode(D) {
  const { src, w, h: hh } = await dataUri(path.join(AQUI, "assets/logo1.png"), 400);
  return h("div", { width: D, height: D, borderRadius: 999, background: C.blanco, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    img(src, { width: D, height: Math.round((hh / w) * D) }),
  );
}

// ---------- plantillas ----------
// Portada: foto grande + nombre + precio (es la miniatura del feed)
async function portada(p, buf, logo) {
  const oferta = p.salePrice && p.salePrice < p.price;
  const nombreSize = p.name.length > 30 ? 40 : p.name.length > 22 ? 46 : 54;
  const FW = S - 100, FH = WHATSAPP ? 660 : 720; // caja de la foto: 50px a cada lado → centrada
  return h("div", { width: S, height: S, flexDirection: "column", background: C.blanco, fontFamily: "Poppins" },
   h("div", { flexDirection: "column", flexGrow: 1, padding: "40px 0 0 50px" },
    ...(await fotoEnCaja(buf, FW, FH)),
    h("div", { alignItems: "center", justifyContent: "space-between", marginTop: 36, width: FW - 20 },
      h("div", { flexDirection: "column", flexShrink: 1, paddingRight: 24 },
        h("div", { fontSize: nombreSize, fontFamily: DISPLAY, color: C.violetaOsc, lineHeight: 1.05, letterSpacing: -1 }, p.name),
        h("div", { alignItems: "flex-end", gap: 22, marginTop: 10 },
          h("div", { fontSize: 76, fontFamily: DISPLAY, color: C.naranja, letterSpacing: -2, lineHeight: 1 }, cop(oferta ? p.salePrice : p.price)),
          oferta && h("div", { fontSize: 36, fontFamily: "Poppins", fontWeight: 700, color: C.naranja400, textDecoration: "line-through", marginBottom: 6 }, cop(p.price)),
        ),
      ),
      h("div", { flexShrink: 0 }, logo),
    ),
   ),
    WHATSAPP && h("div", {
      height: 100, background: C.violetaOsc, flexShrink: 0,
      alignItems: "center", justifyContent: "center", gap: 18,
    },
      h("div", { fontSize: 26, fontFamily: DISPLAY, color: C.naranja }, "WHATSAPP"),
      h("div", { fontSize: 40, fontFamily: DISPLAY, color: C.blanco }, WHATSAPP),
    ),
  );
}

// Resto de fotos: la foto limpia, cuadrada, con el logo pequeño en la esquina
async function fotoLimpia(buf, logoMini) {
  return h("div", { width: S, height: S, background: C.blanco, position: "relative" },
    ...(await fotoEnCaja(buf, S, S)),
    h("div", { position: "absolute", right: 28, bottom: 28 }, logoMini),
    WHATSAPP && h("div", {
      position: "absolute", left: 28, bottom: 48, background: C.violetaOsc, borderRadius: 999,
      padding: "12px 26px", alignItems: "center", gap: 12,
    },
      h("div", { fontSize: 20, fontFamily: DISPLAY, color: C.naranja }, "WHATSAPP"),
      h("div", { fontSize: 30, fontFamily: DISPLAY, color: C.blanco }, WHATSAPP),
    ),
  );
}

async function renderJpg(node, out) {
  const svg = await satori(node, { width: S, height: S, fonts });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: S } }).render().asPng();
  await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toFile(out);
}

// ---------- texto de la publicación ----------
function textoPublicacion(p) {
  const oferta = p.salePrice && p.salePrice < p.price;
  return [
    `TÍTULO`,
    p.name,
    ``,
    `PRECIO`,
    String(Math.round(oferta ? p.salePrice : p.price)),
    oferta ? `(antes ${cop(p.price)})` : null,
    ``,
    `CATEGORÍA`,
    p.category,
    ``,
    `DESCRIPCIÓN`,
    [(p.description || "").trim(), TEXTO_PEDIDOS].filter(Boolean).join("\n\n"),
  ].filter((l) => l !== null).join("\n") + "\n";
}

// ---------- main ----------
const ids = argsIds.map((s) => s.trim()).filter(Boolean).map((s) => (s.startsWith("vc-") ? s : `vc-${s}`));
if (!ids.length) {
  console.error("Uso: npm run marketplace -- vc-2638 [vc-2340 ...] [--whatsapp 3001234567]");
  process.exit(1);
}

const logoGrande = await logoNode(150);
const logoMini = await logoNode(110);

for (const id of ids) {
  const archivo = path.join(PRODUCTOS_DIR, `${id}.json`);
  if (!fs.existsSync(archivo)) {
    console.warn(`⚠ No existe el producto ${id} (${path.relative(RAIZ, archivo)})`);
    continue;
  }
  const p = JSON.parse(fs.readFileSync(archivo, "utf8"));
  console.log(`\n${id} — ${p.name}`);

  // extras primero, luego las del catálogo
  const dirExtras = path.join(EXTRAS_DIR, id);
  const extras = fs.existsSync(dirExtras)
    ? fs.readdirSync(dirExtras).filter((f) => EXT_IMG.test(f)).sort((a, b) => a.localeCompare(b, "es", { numeric: true })).map((f) => path.join(dirExtras, f))
    : [];
  const catalogo = [...new Set(p.images?.length ? p.images : [p.image])];
  let fuentes = [...extras, ...catalogo];
  if (extras.length) console.log(`  ${extras.length} foto(s) extra de extras/${id}/`);
  if (fuentes.length > MAX_FOTOS) {
    console.log(`  ${fuentes.length} fotos en total; Marketplace admite ${MAX_FOTOS}, se usan las primeras ${MAX_FOTOS}.`);
    fuentes = fuentes.slice(0, MAX_FOTOS);
  }

  const salida = path.join(AQUI, "salida", "marketplace", id);
  fs.rmSync(salida, { recursive: true, force: true });
  fs.mkdirSync(salida, { recursive: true });

  let n = 0;
  for (const src of fuentes) {
    let buf;
    try {
      buf = await bufferImagen(src);
    } catch (e) {
      console.warn(`  ⚠ se salta ${path.basename(src)}: ${e.message}`);
      continue;
    }
    n++;
    const nombre = n === 1 ? "01-portada.jpg" : `${String(n).padStart(2, "0")}.jpg`;
    const nodo = n === 1 ? await portada(p, buf, logoGrande) : await fotoLimpia(buf, logoMini);
    await renderJpg(nodo, path.join(salida, nombre));
    console.log(`  ✔ ${nombre}`);
  }

  fs.writeFileSync(path.join(salida, "publicacion.txt"), textoPublicacion(p));
  console.log(`  ✔ publicacion.txt`);
  console.log(`  → ${path.relative(AQUI, salida)}/`);
}
