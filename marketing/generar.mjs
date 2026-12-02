// Genera los carruseles de Instagram de El Paquetote (1080x1350) leyendo
// directamente el catálogo de Astro (../src/content/products/*.json).
//
// Uso:
//   npm run semana                      → productos con weeklyDeal: true
//   npm run nuevos                      → productos con isNew: true
//   node generar.mjs --productos vc-2340,vc-2638   → productos puntuales (en ese orden)
//   node generar.mjs --modo semana --sin-portada
//
// Salida: salida/<fecha>-<modo>/00-portada.png, 01-<slug>.png, ...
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
const CACHE_DIR = path.join(AQUI, ".cache");
const config = JSON.parse(fs.readFileSync(path.join(AQUI, "config.json"), "utf8"));

// ---------- argumentos ----------
const args = process.argv.slice(2);
const arg = (nombre) => {
  const i = args.indexOf(`--${nombre}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const modo = arg("modo") || "semana";
const slugsPedidos = arg("productos")?.split(",").map((s) => s.trim()).filter(Boolean);
const conPortada = !args.includes("--sin-portada");
const modoCfg = config.modos[modo];
if (!modoCfg) {
  console.error(`Modo "${modo}" no existe. Opciones: ${Object.keys(config.modos).join(", ")}`);
  process.exit(1);
}

// ---------- datos de la tienda ----------
function leerEnv() {
  const f = path.join(RAIZ, ".env");
  if (!fs.existsSync(f)) return {};
  return Object.fromEntries(
    fs.readFileSync(f, "utf8").split("\n")
      .map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && l.includes("="))
      .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
  );
}
const env = leerEnv();
// 573023798525 → "302 379 8525"
function formatearWhatsapp(num = "") {
  const local = num.replace(/\D/g, "").replace(/^57/, "");
  return local.length === 10 ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : local;
}
const whatsapp = formatearWhatsapp(env.PUBLIC_WHATSAPP_NUMBER);
const dominio = config.dominio;

function leerProductos() {
  const todos = fs.readdirSync(PRODUCTOS_DIR).filter((f) => f.endsWith(".json")).map((f) => ({
    slug: f.replace(/\.json$/, ""),
    ...JSON.parse(fs.readFileSync(path.join(PRODUCTOS_DIR, f), "utf8")),
  }));

  if (slugsPedidos) {
    return slugsPedidos.map((slug) => {
      const p = todos.find((x) => x.slug === slug);
      if (!p) console.warn(`⚠ No existe el producto ${slug}, se salta`);
      return p;
    }).filter(Boolean);
  }

  const descuento = (p) => (p.salePrice && p.salePrice < p.price ? (p.price - p.salePrice) / p.price : 0);
  return todos
    .filter((p) => p[modoCfg.filtro] === true && p.inStock !== false)
    .sort((a, b) => descuento(b) - descuento(a) || a.name.localeCompare(b.name));
}

// ---------- diseño ----------
const W = 1080, H = 1350;
const C = {
  naranja: "#FF9D50",
  naranja400: "#FFB57F",
  naranjaOsc: "#F07A2C",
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

// h(): mini-JSX sin build step
const h = (type, style = {}, ...children) => ({
  type,
  props: { style: { display: "flex", ...style }, children: children.flat().filter((c) => c !== null && c !== false && c !== undefined) },
});
const img = (src, style) => ({ type: "img", props: { src, style } });
const cop = (n) => "$" + Math.round(n).toLocaleString("es-CO").replace(/,/g, ".");

// ---------- imágenes ----------
// Descarga (con caché) la imagen del producto: URL remota o ruta de /public
async function bufferImagen(src) {
  if (/^https?:\/\//.test(src)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const archivo = path.join(CACHE_DIR, crypto.createHash("sha1").update(src).digest("hex"));
    if (fs.existsSync(archivo)) return fs.readFileSync(archivo);
    const res = await fetch(src);
    if (!res.ok) throw new Error(`No se pudo descargar ${src} (${res.status})`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(archivo, buf);
    return buf;
  }
  return fs.readFileSync(path.join(RAIZ, "public", src.replace(/^\//, "")));
}

async function dataUri(input, maxSide = 1400) {
  const buf = await sharp(input).resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  const meta = await sharp(buf).metadata();
  return { src: `data:image/png;base64,${buf.toString("base64")}`, w: meta.width, h: meta.height };
}

// ¿La foto ya tiene fondo blanco/transparente? (franja de 10px en los bordes)
async function fondoEsBlanco(input) {
  const { data, info } = await sharp(input).resize(200, 200, { fit: "fill" }).flatten({ background: "#ffffff" })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let claros = 0, total = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (x > 9 && x < info.width - 10 && y > 9 && y < info.height - 10) continue;
    const i = (y * info.width + x) * 3;
    total++;
    if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) claros++;
  }
  return claros / total > 0.9;
}

async function fondoDifuso(input, w, hh) {
  const buf = await sharp(input).resize(w, hh, { fit: "cover" }).blur(25).modulate({ brightness: 1.05 }).png().toBuffer();
  return `data:image/png;base64,${buf.toString("base64")}`;
}

// ---------- plantillas ----------
async function logoNode() {
  const { src, w, h: hh } = await dataUri(path.join(AQUI, "assets/logo1.png"), 400);
  const mw = 170, mh = Math.round((hh / w) * mw);
  return h("div", { width: mw, height: mw, borderRadius: 999, background: C.blanco, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    img(src, { width: mw, height: mh }),
  );
}

function tituloPost(p) {
  if (p.isNew) return config.titulosPost.nuevo;
  if (p.salePrice && p.salePrice < p.price) return config.titulosPost.oferta;
  return config.titulosPost.normal;
}

function pie() {
  return h("div", { background: C.violetaOsc, color: C.blanco, height: 110, alignItems: "center", justifyContent: "space-between", padding: "0 60px" },
    h("div", { alignItems: "center", gap: 14 },
      h("div", { fontSize: 20, fontFamily: DISPLAY, color: C.naranja }, "WHATSAPP"),
      h("div", { fontSize: 32, fontFamily: DISPLAY }, whatsapp),
    ),
    h("div", { fontSize: 26, fontWeight: 700, color: C.naranja }, dominio),
  );
}

function post({ p, foto, fondo, logo }) {
  const oferta = p.salePrice && p.salePrice < p.price;
  const nombreSize = p.name.length > 34 ? 44 : p.name.length > 26 ? 50 : 64;

  return h("div", { width: W, height: H, flexDirection: "column", fontFamily: "Poppins", background: C.blanco },
    h("div", { justifyContent: "space-between", alignItems: "center", padding: "36px 60px 0" },
      h("div", { flexDirection: "column", lineHeight: 0.95 },
        ...tituloPost(p).split("\n").map((l) =>
          h("div", { fontSize: 76, fontFamily: DISPLAY, color: C.violetaOsc, letterSpacing: -2, textTransform: "uppercase" }, l)),
      ),
      logo,
    ),
    h("div", {
      margin: "34px 60px 0", height: 690, background: C.blanco,
      boxShadow: `16px 16px 0 ${C.violetaOsc}`, border: `5px solid ${C.violetaOsc}`,
      alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden",
    },
      fondo && img(fondo, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }),
      h("div", { position: "relative" },
        img(foto.src, { height: 680, width: Math.round((foto.w / foto.h) * 680) }),
      ),
    ),
    h("div", { flexDirection: "column", padding: "40px 60px 0", flexGrow: 1 },
      h("div", { fontSize: 26, fontFamily: "Poppins", color: C.naranja400, textTransform: "uppercase", letterSpacing: 3 }, p.category),
      h("div", { fontSize: nombreSize, fontFamily: DISPLAY, color: C.violetaOsc, lineHeight: 1.05, marginTop: 6, letterSpacing: -1 }, p.name),
      h("div", { alignItems: "flex-end", gap: 26, marginTop: 18 },
        h("div", { fontSize: 96, fontFamily: DISPLAY, color: C.naranja, letterSpacing: -2, lineHeight: 1 }, cop(oferta ? p.salePrice : p.price)),
        oferta && h("div", { fontSize: 42, fontFamily: "Poppins", color: C.naranja400, textDecoration: "line-through", marginBottom: 8 }, cop(p.price)),
      ),
    ),
    pie(),
  );
}

async function portada({ titulo, subtitulo }) {
  const m = await dataUri(path.join(AQUI, "assets/mascota.png"), 900);
  const mw = 200, mh = Math.round((m.h / m.w) * mw);
  return h("div", {
    width: W, height: H, flexDirection: "column", alignItems: "center", fontFamily: "Poppins",
    backgroundImage: `linear-gradient(180deg, ${C.naranja} 0%, ${C.naranja} 50%, ${C.naranjaOsc} 100%)`,
  },
    h("div", { flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1, padding: "0 80px" },
      h("div", { width: 300, height: 300, borderRadius: 999, background: C.blanco, alignItems: "center", justifyContent: "center" },
        img(m.src, { width: mw, height: mh, marginLeft: 16 }),
      ),
      h("div", { flexDirection: "column", alignItems: "center", marginTop: 70, lineHeight: 0.95 },
        ...titulo.split("\n").map((l) =>
          h("div", { fontSize: 110, fontFamily: DISPLAY, color: C.violetaOsc, letterSpacing: -3, textTransform: "uppercase" }, l)),
      ),
      h("div", { fontSize: 38, fontWeight: 500, color: C.blanco, textAlign: "center", marginTop: 36, lineHeight: 1.3, maxWidth: 860, justifyContent: "center" },
        // evita que la última palabra quede sola en una línea
        subtitulo.replace(/ (\S+)$/, " $1").replace("El Paquetote", "El Paquetote")),
    ),
    h("div", { width: "100%", background: C.violetaOsc, height: 110, alignItems: "center", justifyContent: "center", gap: 24 },
      h("div", { fontSize: 30, fontFamily: DISPLAY, color: C.blanco }, "DESLIZA"),
      h("div", { fontSize: 30, fontFamily: DISPLAY, color: C.naranja }, "→"),
      h("div", { fontSize: 28, fontWeight: 700, color: C.naranja, marginLeft: 24 }, dominio),
    ),
  );
}

// ---------- main ----------
async function render(node, out) {
  const svg = await satori(node, { width: W, height: H, fonts });
  fs.writeFileSync(out, new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng());
  console.log("✔", path.relative(AQUI, out));
}

let productos = leerProductos();
if (!productos.length) {
  console.error(`No hay productos para el modo "${modo}" (campo ${modoCfg.filtro}: true).`);
  process.exit(1);
}
const max = config.maxPosts - (conPortada ? 0 : -1);
if (productos.length > max) {
  console.warn(`⚠ Hay ${productos.length} productos; Instagram admite 20 imágenes por carrusel. Se usan los primeros ${max}.`);
  productos = productos.slice(0, max);
}

const fecha = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });
const salida = path.join(AQUI, "salida", `${fecha}-${slugsPedidos ? "seleccion" : modo}`);
fs.mkdirSync(salida, { recursive: true });

if (conPortada) await render(await portada(modoCfg.portada), path.join(salida, "00-portada.png"));

const logo = await logoNode();
let n = 1;
for (const p of productos) {
  try {
    const buf = await bufferImagen(p.image);
    const foto = await dataUri(buf);
    const fondo = (await fondoEsBlanco(buf)) ? null : await fondoDifuso(buf, 950, 680);
    await render(post({ p, foto, fondo, logo }), path.join(salida, `${String(n).padStart(2, "0")}-${p.slug}.png`));
    n++;
  } catch (e) {
    console.warn(`⚠ ${p.slug} (${p.name}): ${e.message}`);
  }
}
console.log(`\nListo: ${n - 1} productos en ${path.relative(AQUI, salida)}/`);
