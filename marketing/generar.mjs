// Genera carruseles de Instagram de El Paquetote (1080x1350) leyendo
// directamente el catálogo de Astro (../src/content/products/*.json).
//
// La forma normal de usarlo: una publicación = un archivo JSON en publicaciones/
//   npm run publicacion amigo-secreto      → usa publicaciones/amigo-secreto.json
//   npm run publicacion                    → lista las publicaciones que hay
//   npm run publicacion amigo-secreto -- --listar   → muestra qué productos entran, sin generar
//
// Claves del JSON (todas opcionales; ver publicaciones/README.md):
//   productos, categoria, filtro, buscar, precioMin, precioMax, incluirAgotados,
//   orden, limite, titulo, subtitulo, sinPortada, tituloPost, carpeta, tema, colores, portada, combo
//
// Estructura de portada ("portada"): clasica (mascota + título), grande (solo el título, enorme y a
// la izquierda), collage (título + fotos de los productos) o combo (fotos del combo + precio vs. sueltos). Con "combo": "combo-cafetero"
// se leen nombre, precio, productos y envío gratis de ../src/content/combos/.
//
// Colores: "tema" (paletas en config.json → temas) pinta la portada, los textos de los posts y la franja de abajo;
// "colores" cambia uno puntual. El fondo de los posts es siempre blanco.
//   npm run publicacion semana -- --temas   → genera portada + un post de muestra en todos los temas
//
// Para pruebas rápidas, las mismas opciones existen por consola y le ganan al JSON:
//   --ids a,b  --categoria a,b  --filtro semana|nuevo|oferta|destacado  --buscar texto
//   --precio-min N  --precio-max N  --incluir-agotados  --orden descuento|precio|-precio|nombre|aleatorio
//   --limite N  --titulo "A|B"  --subtitulo "..."  --sin-portada  --titulo-post "A|B"  --nombre carpeta  --listar
//   --tema nombre  --temas  --portada clasica|grande|collage|combo  --combo nombre
//   --whatsapp 3001234567   usa ese número en vez del de ../.env (solo en esta corrida)
//
// Salida: salida/<fecha>-<publicación>/00-portada.png, 01-<slug>.png, ...  (la carpeta se limpia en cada corrida)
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
const PUBLICACIONES_DIR = path.join(AQUI, "publicaciones");
const COMBOS_DIR = path.join(RAIZ, "src/content/combos");
const CACHE_DIR = path.join(AQUI, ".cache");
const config = JSON.parse(fs.readFileSync(path.join(AQUI, "config.json"), "utf8"));

// ---------- argumentos ----------
const FLAGS = new Set(["sin-portada", "listar", "incluir-agotados", "temas"]);
function parsearArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (!t.startsWith("--")) { out._.push(t); continue; }
    let [k, v] = t.slice(2).split(/=(.*)/s);
    if (FLAGS.has(k)) { out[k] = true; continue; }
    if (v === undefined) v = argv[++i];
    if (v === undefined || v.startsWith("--")) {
      console.error(`Falta el valor de --${k}`);
      process.exit(1);
    }
    out[k] = v;
  }
  return out;
}
const cli = parsearArgs(process.argv.slice(2));
const lista = (v) => {
  if (v === undefined || v === null || v === "") return undefined;
  const arr = Array.isArray(v) ? v : String(v).split(",");
  return arr.map((x) => String(x).trim()).filter(Boolean);
};
const lineas = (t) => String(t).replace(/\\n/g, "\n").replace(/\s*\|\s*/g, "\n");

// ---------- publicaciones ----------
const CLAVES = ["productos", "ids", "categoria", "filtro", "buscar", "precioMin", "precioMax", "incluirAgotados",
  "orden", "limite", "titulo", "subtitulo", "portada", "sinPortada", "tituloPost", "carpeta", "tema", "colores", "combo"];

function archivosPublicaciones() {
  if (!fs.existsSync(PUBLICACIONES_DIR)) return [];
  return fs.readdirSync(PUBLICACIONES_DIR).filter((f) => f.endsWith(".json")).sort();
}

function cargarPublicacion(nombre) {
  const base = nombre.replace(/\.json$/, "");
  const archivo = path.join(PUBLICACIONES_DIR, `${base}.json`);
  if (fs.existsSync(archivo)) {
    let datos;
    try {
      datos = JSON.parse(fs.readFileSync(archivo, "utf8"));
    } catch (e) {
      console.error(`publicaciones/${base}.json no es un JSON válido: ${e.message}`);
      process.exit(1);
    }
    const raras = Object.keys(datos).filter((k) => !CLAVES.includes(k) && !k.startsWith("_"));
    if (raras.length) console.warn(`⚠ publicaciones/${base}.json: no reconozco ${raras.map((k) => `"${k}"`).join(", ")} (se ignora). Claves válidas: ${CLAVES.filter((k) => k !== "ids" && k !== "portada").join(", ")}`);
    return { nombre: base, datos };
  }
  // compatibilidad: presets viejos dentro de config.json
  const viejos = config.presets || config.modos || {};
  if (viejos[base]) return { nombre: base, datos: viejos[base] };
  console.error(`No existe publicaciones/${base}.json.`);
  mostrarPublicaciones();
  process.exit(1);
}

function mostrarPublicaciones() {
  const archivos = archivosPublicaciones();
  if (!archivos.length) {
    console.log("No hay publicaciones todavía. Crea un archivo en publicaciones/, por ejemplo publicaciones/mi-carrusel.json");
    return;
  }
  console.log("Publicaciones disponibles (publicaciones/*.json):\n");
  for (const f of archivos) {
    let titulo = "";
    try {
      const d = JSON.parse(fs.readFileSync(path.join(PUBLICACIONES_DIR, f), "utf8"));
      titulo = lineas(d.titulo ?? d.portada?.titulo ?? "").replace(/\n/g, " ");
    } catch { titulo = "(JSON con errores)"; }
    console.log(`  ${f.replace(/\.json$/, "").padEnd(24)} ${titulo}`);
  }
  console.log("\nUso:  npm run publicacion <nombre>          (agrega  -- --listar  para ver qué productos entran)");
}

const nombrePub = cli._[0] || cli.preset || cli.modo;
const opcionesDeConsola = ["ids", "productos", "categoria", "filtro", "buscar", "precio-min", "precio-max", "titulo", "combo"];
if (!nombrePub && !opcionesDeConsola.some((k) => cli[k])) {
  mostrarPublicaciones();
  process.exit(0);
}
const { nombre: nombrePreset = null, datos: pub = {} } = nombrePub ? cargarPublicacion(nombrePub) : {};

// ---------- combos (../src/content/combos) ----------
function cargarCombo(nombre) {
  const disponibles = fs.existsSync(COMBOS_DIR) ? fs.readdirSync(COMBOS_DIR).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")) : [];
  const base = nombre.replace(/\.json$/, "");
  const slug = [base, `combo-${base}`].find((x) => disponibles.includes(x));
  if (!slug) {
    console.error(`No existe el combo "${nombre}" en src/content/combos/. Combos: ${disponibles.join(", ") || "(ninguno)"}`);
    process.exit(1);
  }
  const datos = JSON.parse(fs.readFileSync(path.join(COMBOS_DIR, `${slug}.json`), "utf8"));
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });
  if (datos.endDate && String(datos.endDate).slice(0, 10) < hoy) console.warn(`⚠ El combo "${datos.name}" se venció el ${datos.endDate} (en la tienda ya no se muestra)`);
  if (datos.startDate && String(datos.startDate).slice(0, 10) > hoy) console.warn(`⚠ El combo "${datos.name}" empieza el ${datos.startDate} (en la tienda todavía no se muestra)`);
  return { slug, ...datos, items: (datos.items || []).map((i) => ({ product: i.product, qty: i.qty || 1 })) };
}
// Parte un nombre largo en dos líneas parejas ("El Paquetote Cafetero" → "El Paquetote|Cafetero")
function dosLineas(texto) {
  if (texto.includes("|") || texto.includes("\n")) return texto;
  const p = texto.split(" ");
  if (p.length < 2) return texto;
  let mejor = null;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(" "), b = p.slice(i).join(" ");
    const largo = Math.max(a.length, b.length);
    if (!mejor || largo < mejor.largo) mejor = { largo, t: `${a}|${b}` };
  }
  return mejor.t;
}
const combo = (cli.combo || pub.combo) ? cargarCombo(cli.combo || pub.combo) : null;

const DISENOS_PORTADA = ["clasica", "grande", "collage", "combo"];
const disenoPortada = cli.portada || (typeof pub.portada === "string" ? pub.portada : null) || (combo ? "combo" : "clasica");
if (!DISENOS_PORTADA.includes(disenoPortada)) {
  console.error(`La portada "${disenoPortada}" no existe. Opciones: ${DISENOS_PORTADA.join(", ")}`);
  process.exit(1);
}
if (disenoPortada === "combo" && !combo) {
  console.error('La portada "combo" necesita saber qué combo es: agrega "combo": "combo-cafetero" (o el que sea) al JSON.');
  process.exit(1);
}
const portadaObj = typeof pub.portada === "object" && pub.portada ? pub.portada : {};

// El JSON da los valores; lo que pases por consola manda
const opt = {
  ids: lista(cli.ids || cli.productos) || lista(pub.productos ?? pub.ids) || (combo ? combo.items.map((i) => i.product) : undefined),
  categorias: lista(cli.categoria) || lista(pub.categoria) || [],
  filtros: lista(cli.filtro) || lista(pub.filtro) || [],
  buscar: cli.buscar || pub.buscar,
  precioMin: Number(cli["precio-min"] ?? pub.precioMin ?? 0),
  precioMax: Number(cli["precio-max"] ?? pub.precioMax ?? Infinity),
  incluirAgotados: cli["incluir-agotados"] || pub.incluirAgotados || false,
  orden: cli.orden || pub.orden,
  limite: cli.limite != null ? Number(cli.limite) : pub.limite,
  titulo: cli.titulo ?? pub.titulo ?? portadaObj.titulo ?? (combo ? dosLineas(combo.name) : undefined),
  subtitulo: cli.subtitulo ?? pub.subtitulo ?? portadaObj.subtitulo ?? "",
  tituloPost: cli["titulo-post"] ?? pub.tituloPost ?? (combo ? config.titulosPost?.combo || "Viene en|el combo" : undefined),
  conPortada: !(cli["sin-portada"] || pub.sinPortada),
  listar: !!cli.listar,
  carpeta: cli.nombre || pub.carpeta,
  tema: cli.tema || pub.tema || "naranja",
  colores: pub.colores || {},
  verTemas: !!cli.temas,
};

// ---------- colores (tema) ----------
const TEMAS = config.temas || {};
const CLAVES_COLOR = [
  // portada
  "fondo", "fondoAbajo", "titulo", "subtitulo", "circulo",
  // franja de abajo (portada y posts)
  "pie", "pieTexto", "pieAcento",
  // posts de producto (el fondo siempre es blanco; esto pinta textos y marco)
  "postTitulo", "postMarco", "postCategoria", "postNombre", "postPrecio",
];
// Si un tema no define los colores de los posts, quedan como el diseño original
const POST_POR_DEFECTO = {
  postTitulo: "#2E1065", postMarco: "#2E1065",
  postCategoria: "#FFB57F", postNombre: "#2E1065", postPrecio: "#FF9D50",
};
const esColor = (v) => typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());

// Contraste contra el blanco (fórmula WCAG). Por debajo de 1.6 un texto casi no se ve sobre el post.
function contrasteConBlanco(hex) {
  let h = hex.trim().replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
const CONTRASTE_MINIMO = 1.6;

function coloresTema(tema, extra = {}) {
  const base = TEMAS[tema];
  if (!base) {
    console.error(`El tema "${tema}" no existe. Temas: ${Object.keys(TEMAS).join(", ")} (están en config.json → temas)`);
    process.exit(1);
  }
  const res = { ...POST_POR_DEFECTO, ...base };
  for (const [k, v] of Object.entries(extra)) {
    if (!CLAVES_COLOR.includes(k)) {
      console.warn(`⚠ "colores.${k}" no existe (se ignora). Claves de color: ${CLAVES_COLOR.join(", ")}`);
      continue;
    }
    if (!esColor(v)) {
      console.warn(`⚠ "colores.${k}": "${v}" no es un color válido; usa formato hex, ej. "#FF9D50" (se ignora)`);
      continue;
    }
    res[k] = v.trim();
  }
  res.fondoAbajo ||= res.fondo; // sin "fondoAbajo" = fondo plano
  // nada de textos blancos (o casi) sobre el fondo blanco de los posts
  for (const k of ["postTitulo", "postMarco", "postCategoria", "postNombre", "postPrecio"]) {
    if (contrasteConBlanco(res[k]) < CONTRASTE_MINIMO) {
      console.warn(`⚠ tema "${tema}": ${k} ${res[k]} casi no se ve sobre el fondo blanco del post; se usa ${POST_POR_DEFECTO[k]}`);
      res[k] = POST_POR_DEFECTO[k];
    }
  }
  return res;
}
const MAX_IMAGENES = 20; // límite de Instagram por carrusel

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
// --whatsapp 3001234567 (o --wp) cambia el número solo en esta corrida; si no, el de ../.env
const wpConsola = cli.whatsapp ?? cli.wp;
if (wpConsola !== undefined && formatearWhatsapp(String(wpConsola)).replace(/\D/g, "").length !== 10) {
  console.error(`El WhatsApp "${wpConsola}" no parece un celular colombiano de 10 dígitos (ej: 3001234567 o +57 300 123 4567).`);
  process.exit(1);
}
const whatsapp = formatearWhatsapp(wpConsola !== undefined ? String(wpConsola) : env.PUBLIC_WHATSAPP_NUMBER);
if (wpConsola !== undefined) console.log(`WhatsApp personalizado para esta corrida: ${whatsapp}`);
const dominio = config.dominio;

// ---------- selección de productos ----------
const normalizar = (t = "") => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const precioFinal = (p) => (p.salePrice && p.salePrice < p.price ? p.salePrice : p.price);
const descuento = (p) => (p.salePrice && p.salePrice < p.price ? (p.price - p.salePrice) / p.price : 0);
const FILTROS = {
  semana: (p) => p.weeklyDeal === true,
  weeklydeal: (p) => p.weeklyDeal === true,
  nuevo: (p) => p.isNew === true,
  nuevos: (p) => p.isNew === true,
  isnew: (p) => p.isNew === true,
  oferta: (p) => descuento(p) > 0,
  destacado: (p) => p.featured === true,
  featured: (p) => p.featured === true,
};
const ORDENES = {
  descuento: (a, b) => descuento(b) - descuento(a) || a.name.localeCompare(b.name),
  precio: (a, b) => precioFinal(a) - precioFinal(b),
  "-precio": (a, b) => precioFinal(b) - precioFinal(a),
  nombre: (a, b) => a.name.localeCompare(b.name, "es"),
};

function leerCatalogo() {
  return fs.readdirSync(PRODUCTOS_DIR).filter((f) => f.endsWith(".json")).map((f) => ({
    slug: f.replace(/\.json$/, ""),
    ...JSON.parse(fs.readFileSync(path.join(PRODUCTOS_DIR, f), "utf8")),
  }));
}

function seleccionar(todos) {
  for (const f of opt.filtros) {
    if (!FILTROS[normalizar(f)]) {
      console.error(`Filtro "${f}" no existe. Opciones: semana, nuevo, oferta, destacado`);
      process.exit(1);
    }
  }
  if (opt.orden && !ORDENES[opt.orden] && opt.orden !== "aleatorio") {
    console.error(`Orden "${opt.orden}" no existe. Opciones: ${[...Object.keys(ORDENES), "aleatorio"].join(", ")}`);
    process.exit(1);
  }

  let res;
  if (opt.ids) {
    // ids: la lista y el orden los defines tú; los demás filtros no aplican
    res = opt.ids.map((id) => (id.startsWith("vc-") ? id : `vc-${id}`)).map((slug) => {
      const p = todos.find((x) => x.slug.toLowerCase() === slug.toLowerCase());
      if (!p) console.warn(`⚠ No existe el producto ${slug}, se salta`);
      else if (p.inStock === false) console.warn(`⚠ ${slug} (${p.name}) está agotado, igual se incluye porque lo pediste`);
      return p;
    }).filter(Boolean);
  } else {
    const cats = opt.categorias.map(normalizar);
    const buscar = normalizar(opt.buscar || "");
    res = todos.filter((p) =>
      (opt.incluirAgotados || p.inStock !== false) &&
      (!cats.length || cats.some((c) => normalizar(p.category).includes(c))) &&
      opt.filtros.every((f) => FILTROS[normalizar(f)](p)) &&
      (!buscar || normalizar(p.name).includes(buscar)) &&
      precioFinal(p) >= opt.precioMin && precioFinal(p) <= opt.precioMax,
    );
    if (cats.length && !res.length) {
      const conteo = {};
      for (const p of todos) conteo[p.category] = (conteo[p.category] || 0) + 1;
      console.error("Categorías disponibles:\n" + Object.entries(conteo).sort((a, b) => b[1] - a[1]).map(([c, n]) => `  ${c} (${n})`).join("\n"));
    }
  }

  if (opt.orden === "aleatorio") res = res.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  else if (opt.orden) res.sort(ORDENES[opt.orden]);
  else if (!opt.ids) res.sort(ORDENES.descuento);

  const max = Math.min(opt.limite ?? Infinity, MAX_IMAGENES - (opt.conPortada ? 1 : 0));
  if (res.length > max) {
    if (opt.limite == null || opt.limite > max) console.warn(`⚠ Entran ${res.length} productos; Instagram admite ${MAX_IMAGENES} imágenes por carrusel. Se usan los primeros ${max}.`);
    res = res.slice(0, max);
  }
  return res;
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
// Tamaño de letra para que la línea más larga quepa en `ancho` px (Archivo Black ≈ 0.76em por letra en mayúscula; con letras anchas como M y O hace falta ese margen)
const tamanoQueCabe = (lineasTxt, max, ancho) =>
  Math.min(max, Math.floor(ancho / (Math.max(...lineasTxt.map((l) => l.length)) * 0.76)));
async function logoNode() {
  const { src, w, h: hh } = await dataUri(path.join(AQUI, "assets/logo1.png"), 400);
  const mw = 170, mh = Math.round((hh / w) * mw);
  return h("div", { width: mw, height: mw, borderRadius: 999, background: C.blanco, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    img(src, { width: mw, height: mh }),
  );
}

function tituloPost(p) {
  if (opt.tituloPost) return lineas(opt.tituloPost);
  if (p.isNew) return config.titulosPost.nuevo;
  if (p.salePrice && p.salePrice < p.price) return config.titulosPost.oferta;
  return config.titulosPost.normal;
}

function pie(K) {
  return h("div", { background: K.pie, color: K.pieTexto, height: 110, alignItems: "center", justifyContent: "space-between", padding: "0 60px" },
    h("div", { alignItems: "center", gap: 14 },
      h("div", { fontSize: 20, fontFamily: DISPLAY, color: K.pieAcento }, "WHATSAPP"),
      h("div", { fontSize: 32, fontFamily: DISPLAY }, whatsapp),
    ),
    h("div", { fontSize: 26, fontWeight: 700, color: K.pieAcento }, dominio),
  );
}

function post({ p, foto, fondo, logo, colores: K }) {
  const oferta = p.salePrice && p.salePrice < p.price;
  const nombreSize = p.name.length > 34 ? 44 : p.name.length > 26 ? 50 : 64;

  return h("div", { width: W, height: H, flexDirection: "column", fontFamily: "Poppins", background: C.blanco },
    h("div", { justifyContent: "space-between", alignItems: "center", padding: "36px 60px 0" },
      h("div", { flexDirection: "column", lineHeight: 0.95 },
        ...((ls) => ls.map((l) =>
          h("div", { fontSize: tamanoQueCabe(ls, 76, 760), fontFamily: DISPLAY, color: K.postTitulo, letterSpacing: -2, textTransform: "uppercase" }, l)))(tituloPost(p).split("\n")),
      ),
      logo,
    ),
    h("div", {
      margin: "34px 60px 0", height: 690, background: C.blanco,
      boxShadow: `16px 16px 0 ${K.postMarco}`, border: `5px solid ${K.postMarco}`,
      alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden",
    },
      fondo && img(fondo, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }),
      h("div", { position: "relative" },
        img(foto.src, { height: 680, width: Math.round((foto.w / foto.h) * 680) }),
      ),
    ),
    h("div", { flexDirection: "column", padding: "40px 60px 0", flexGrow: 1 },
      h("div", { fontSize: 26, fontFamily: "Poppins", color: K.postCategoria, textTransform: "uppercase", letterSpacing: 3 }, p.category),
      h("div", { fontSize: nombreSize, fontFamily: DISPLAY, color: K.postNombre, lineHeight: 1.05, marginTop: 6, letterSpacing: -1 }, p.name),
      h("div", { alignItems: "flex-end", gap: 26, marginTop: 18 },
        h("div", { fontSize: 96, fontFamily: DISPLAY, color: K.postPrecio, letterSpacing: -2, lineHeight: 1 }, cop(oferta ? p.salePrice : p.price)),
        oferta && h("div", { fontSize: 42, fontFamily: "Poppins", color: K.postCategoria, textDecoration: "line-through", marginBottom: 8 }, cop(p.price)),
      ),
    ),
    pie(K),
  );
}

async function portada({ titulo, subtitulo, colores: K }) {
  const m = await dataUri(path.join(AQUI, "assets/mascota.png"), 900);
  const mw = 200, mh = Math.round((m.h / m.w) * mw);
  return h("div", {
    width: W, height: H, flexDirection: "column", alignItems: "center", fontFamily: "Poppins",
    backgroundImage: `linear-gradient(180deg, ${K.fondo} 0%, ${K.fondo} 50%, ${K.fondoAbajo} 100%)`,
  },
    h("div", { flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1, padding: "0 80px" },
      h("div", { width: 300, height: 300, borderRadius: 999, background: K.circulo, alignItems: "center", justifyContent: "center" },
        img(m.src, { width: mw, height: mh, marginLeft: 16 }),
      ),
      h("div", { flexDirection: "column", alignItems: "center", marginTop: 70, lineHeight: 0.95 },
        ...((ls) => ls.map((l) =>
          h("div", { fontSize: tamanoQueCabe(ls, 110, 920), fontFamily: DISPLAY, color: K.titulo, letterSpacing: -3, textTransform: "uppercase", textAlign: "center", justifyContent: "center" }, l)))(titulo.split("\n")),
      ),
      h("div", { fontSize: 38, fontWeight: 500, color: K.subtitulo, textAlign: "center", marginTop: 36, lineHeight: 1.3, maxWidth: 860, justifyContent: "center" },
        // evita que la última palabra quede sola en una línea
        subtitulo.replace(/ (\S+)$/, " $1").replace("El Paquetote", "El Paquetote")),
    ),
    h("div", { width: "100%", background: K.pie, height: 110, alignItems: "center", justifyContent: "center", gap: 24 },
      h("div", { fontSize: 30, fontFamily: DISPLAY, color: K.pieTexto }, "DESLIZA"),
      h("div", { fontSize: 30, fontFamily: DISPLAY, color: K.pieAcento }, "→"),
      h("div", { fontSize: 28, fontWeight: 700, color: K.pieAcento, marginLeft: 24 }, dominio),
    ),
  );
}

// Pie de las portadas (igual en las tres estructuras)
function piePortada(K) {
  return h("div", { width: "100%", background: K.pie, height: 110, alignItems: "center", justifyContent: "center", gap: 24, flexShrink: 0 },
    h("div", { fontSize: 30, fontFamily: DISPLAY, color: K.pieTexto }, "DESLIZA"),
    h("div", { fontSize: 30, fontFamily: DISPLAY, color: K.pieAcento }, "→"),
    h("div", { fontSize: 28, fontWeight: 700, color: K.pieAcento, marginLeft: 24 }, dominio),
  );
}

// Cuadrícula de fotos (1 a 4) en cajas blancas con borde y sombra dura
function cuadricula(fotos, ancho, alto, K) {
  const G = 26; // separación
  const caja = (f, w, hh) => h("div", {
    width: w, height: hh, background: C.blanco, border: `5px solid ${K.pie}`, boxShadow: `12px 12px 0 ${K.pie}`,
    alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0,
  }, ((esc) => img(f.src, { width: Math.round(f.w * esc), height: Math.round(f.h * esc) }))(Math.min((w - 30) / f.w, (hh - 30) / f.h)));
  const fs4 = fotos.slice(0, 4);
  if (fs4.length === 1) return caja(fs4[0], ancho, alto);
  if (fs4.length === 2) return h("div", { gap: G }, caja(fs4[0], (ancho - G) / 2, alto), caja(fs4[1], (ancho - G) / 2, alto));
  if (fs4.length === 3) {
    const izq = Math.round((ancho - G) * 0.6), der = ancho - G - izq, mitad = (alto - G) / 2;
    return h("div", { gap: G },
      caja(fs4[0], izq, alto),
      h("div", { flexDirection: "column", gap: G }, caja(fs4[1], der, mitad), caja(fs4[2], der, mitad)),
    );
  }
  const w2 = (ancho - G) / 2, h2 = (alto - G) / 2;
  return h("div", { flexDirection: "column", gap: G },
    h("div", { gap: G }, caja(fs4[0], w2, h2), caja(fs4[1], w2, h2)),
    h("div", { gap: G }, caja(fs4[2], w2, h2), caja(fs4[3], w2, h2)),
  );
}

// Encabezado de collage/combo: título a la izquierda, mascota en círculo a la derecha
async function encabezadoPortada(titulo, K) {
  const m = await dataUri(path.join(AQUI, "assets/mascota.png"), 600);
  const ls = titulo.split("\n");
  return h("div", { justifyContent: "space-between", alignItems: "center", padding: "50px 60px 0" },
    h("div", { flexDirection: "column", lineHeight: 1 },
      ...ls.map((l) => h("div", { fontSize: tamanoQueCabe(ls, 92, 740), fontFamily: DISPLAY, color: K.titulo, letterSpacing: -2, textTransform: "uppercase" }, l)),
    ),
    h("div", { width: 170, height: 170, borderRadius: 999, background: K.circulo, alignItems: "center", justifyContent: "center", flexShrink: 0 },
      img(m.src, { width: 116, height: Math.round((m.h / m.w) * 116), marginLeft: 8 }),
    ),
  );
}

const fondoPortada = (K) => `linear-gradient(180deg, ${K.fondo} 0%, ${K.fondo} 50%, ${K.fondoAbajo} 100%)`;

async function portadaCollage({ titulo, subtitulo, colores: K, fotos }) {
  return h("div", { width: W, height: H, flexDirection: "column", fontFamily: "Poppins", backgroundImage: fondoPortada(K) },
    await encabezadoPortada(titulo, K),
    h("div", { padding: "44px 60px 0" }, cuadricula(fotos, 948, subtitulo ? 720 : 830, K)),
    h("div", { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: "0 80px" },
      subtitulo && h("div", { fontSize: 36, fontWeight: 500, color: K.subtitulo, textAlign: "center", lineHeight: 1.3, justifyContent: "center" },
        subtitulo.replace(/ (\S+)$/, "\u00A0$1")),
    ),
    piePortada(K),
  );
}

async function portadaCombo({ titulo, colores: K, fotos, combo, productos }) {
  // "sueltos" = suma de precios de lista, igual que getComboLoosePrice() en la tienda
  const sueltos = combo.items.reduce((suma, it) => {
    const p = productos.find((x) => x.slug.toLowerCase() === it.product.toLowerCase());
    return suma + (p ? p.price * it.qty : 0);
  }, 0);
  const ahorro = sueltos - combo.price;
  const pastilla = (texto) => h("div", {
    background: K.pie, color: K.pieTexto, fontSize: 26, fontFamily: DISPLAY, padding: "10px 24px", borderRadius: 999, letterSpacing: 1,
  }, texto);
  return h("div", { width: W, height: H, flexDirection: "column", fontFamily: "Poppins", backgroundImage: fondoPortada(K) },
    await encabezadoPortada(titulo, K),
    h("div", { padding: "40px 60px 0" }, cuadricula(fotos, 948, 600, K)),
    h("div", { flexDirection: "column", flexGrow: 1, justifyContent: "center", padding: "0 60px" },
      h("div", { fontSize: 24, fontFamily: DISPLAY, color: K.subtitulo, letterSpacing: 3, textTransform: "uppercase" }, "Todo por"),
      h("div", { alignItems: "flex-end", gap: 24 },
        h("div", { fontSize: 112, fontFamily: DISPLAY, color: K.titulo, letterSpacing: -3, lineHeight: 1 }, cop(combo.price)),
        ahorro > 0 && h("div", { flexDirection: "column", marginBottom: 10 },
          h("div", { fontSize: 22, fontWeight: 700, color: K.subtitulo, textTransform: "uppercase", letterSpacing: 2 }, "Sueltos"),
          h("div", { fontSize: 40, fontFamily: DISPLAY, color: K.subtitulo, textDecoration: "line-through" }, cop(sueltos)),
        ),
      ),
      (ahorro > 0 || combo.freeShipping) && h("div", { gap: 16, marginTop: 20 },
        ahorro > 0 && pastilla(`AHORRAS ${cop(ahorro)}`),
        combo.freeShipping && pastilla("ENVÍO GRATIS"),
      ),
    ),
    piePortada(K),
  );
}

// Reparte las palabras del título en las líneas que den la letra más grande posible
// (ancho útil 960px, alto máx. del bloque ~800px, letra máx. 240px)
function repartirParaGrande(titulo) {
  const palabras = titulo.replace(/\n/g, " ").split(/\s+/).filter(Boolean);
  const tamPara = (ls) => Math.min(tamanoQueCabe(ls, 240, 960), Math.floor(800 / (ls.length * 0.92)));
  let mejor = { ls: [palabras.join(" ")], tam: tamPara([palabras.join(" ")]) };
  // prueba de 2 a 5 líneas, partiendo para que la línea más larga sea lo más corta posible
  for (let k = 2; k <= Math.min(5, palabras.length); k++) {
    const memo = new Map();
    const partir = (i, quedan) => { // devuelve { max, ls } para palabras[i..] en `quedan` líneas
      const clave = `${i}-${quedan}`;
      if (memo.has(clave)) return memo.get(clave);
      let res;
      if (quedan === 1) {
        const l = palabras.slice(i).join(" ");
        res = { max: l.length, ls: [l] };
      } else {
        res = { max: Infinity, ls: [] };
        for (let j = i + 1; j <= palabras.length - quedan + 1; j++) {
          const l = palabras.slice(i, j).join(" ");
          const resto = partir(j, quedan - 1);
          const max = Math.max(l.length, resto.max);
          if (max < res.max) res = { max, ls: [l, ...resto.ls] };
        }
      }
      memo.set(clave, res);
      return res;
    };
    const ls = partir(0, k).ls;
    const tam = tamPara(ls);
    if (tam > mejor.tam) mejor = { ls, tam };
  }
  return mejor;
}

// Solo el título, enorme y alineado a la izquierda; sin mascota ni logo
function portadaGrande({ titulo, subtitulo, colores: K }) {
  const { ls, tam } = repartirParaGrande(titulo);
  return h("div", { width: W, height: H, flexDirection: "column", fontFamily: "Poppins", backgroundImage: fondoPortada(K) },
    h("div", { flexDirection: "column", justifyContent: "center", flexGrow: 1, padding: "0 60px" },
      h("div", { flexDirection: "column", lineHeight: 0.92 },
        ...ls.map((l) => h("div", { fontSize: tam, fontFamily: DISPLAY, color: K.titulo, letterSpacing: -4, textTransform: "uppercase" }, l)),
      ),
      subtitulo && h("div", { fontSize: 40, fontWeight: 500, color: K.subtitulo, lineHeight: 1.3, marginTop: 44, maxWidth: 880 },
        subtitulo.replace(/ (\S+)$/, "\u00A0$1")),
    ),
    piePortada(K),
  );
}

// Elige la estructura de portada
async function hacerPortada({ diseno, titulo, subtitulo, colores, productos }) {
  if (diseno === "clasica") return portada({ titulo, subtitulo, colores });
  if (diseno === "grande") return portadaGrande({ titulo, subtitulo, colores });
  const fotos = [];
  for (const p of productos.slice(0, 4)) {
    try {
      fotos.push(await dataUri(await bufferImagen(p.image), 900));
    } catch (e) {
      console.warn(`⚠ portada: no se pudo cargar la foto de ${p.slug} (${e.message})`);
    }
  }
  if (!fotos.length) {
    console.warn("⚠ portada: sin fotos, se usa la portada clásica");
    return portada({ titulo, subtitulo, colores });
  }
  if (diseno === "collage") return portadaCollage({ titulo, subtitulo, colores, fotos });
  return portadaCombo({ titulo, colores, fotos, combo, productos });
}

// ---------- main ----------
async function render(node, out) {
  const svg = await satori(node, { width: W, height: H, fonts });
  fs.writeFileSync(out, new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng());
  console.log("✔", path.relative(AQUI, out));
}

const productos = seleccionar(leerCatalogo());
if (!productos.length) {
  console.error("No hay productos que cumplan esos filtros.");
  process.exit(1);
}

if (opt.listar) {
  console.log(`${productos.length} producto(s)${nombrePreset ? ` — publicaciones/${nombrePreset}.json` : ""} — portada "${disenoPortada}"${combo ? ` — combo "${combo.name}" a ${cop(combo.price)}` : ""}:\n`);
  for (const p of productos) {
    const oferta = descuento(p) > 0 ? `  (antes ${cop(p.price)})` : "";
    console.log(`  ${p.slug.padEnd(16)} ${p.name.slice(0, 40).padEnd(41)} ${String(p.category).padEnd(20)} ${cop(precioFinal(p)).padStart(9)}${oferta}`);
  }
  console.log(`\nPara fijar esta lista en un JSON:\n  "productos": [${productos.map((p) => `"${p.slug.replace(/^vc-/, "")}"`).join(", ")}]`);
  process.exit(0);
}

if (opt.verTemas) {
  if (!opt.titulo) {
    console.error("Para ver los temas hace falta un título (en el JSON o con --titulo).");
    process.exit(1);
  }
  const fechaT = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });
  const dirTemas = path.join(AQUI, "salida", `${fechaT}-${nombrePreset || "portada"}-temas`);
  fs.rmSync(dirTemas, { recursive: true, force: true });
  fs.mkdirSync(dirTemas, { recursive: true });
  // un post de muestra con el primer producto de la publicación
  const muestra = seleccionar(leerCatalogo())[0];
  let datosMuestra = null;
  if (muestra) {
    try {
      const buf = await bufferImagen(muestra.image);
      datosMuestra = { foto: await dataUri(buf), fondo: (await fondoEsBlanco(buf)) ? null : await fondoDifuso(buf, 950, 680), logo: await logoNode() };
    } catch (e) {
      console.warn(`⚠ no se pudo preparar el post de muestra (${e.message}); solo se generan portadas`);
    }
  }
  for (const t of Object.keys(TEMAS)) {
    const K = coloresTema(t, opt.colores);
    await render(await hacerPortada({ diseno: disenoPortada, titulo: lineas(opt.titulo), subtitulo: opt.subtitulo, colores: K, productos }), path.join(dirTemas, `${t}-1-portada.png`));
    if (datosMuestra) await render(post({ p: muestra, ...datosMuestra, colores: K }), path.join(dirTemas, `${t}-2-post.png`));
  }
  console.log(`\nEscoge uno y ponlo en el JSON, por ejemplo:  "tema": "${Object.keys(TEMAS)[1] || Object.keys(TEMAS)[0]}"`);
  process.exit(0);
}

if (opt.conPortada && !opt.titulo) {
  console.error(nombrePreset
    ? `Falta el título de la portada: agrega "titulo" en publicaciones/${nombrePreset}.json (o "sinPortada": true).`
    : 'Falta el título de la portada: usa --titulo "Mi título|segunda línea", una publicación, o --sin-portada.');
  process.exit(1);
}

const fecha = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" });
const slugify = (t) => normalizar(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const nombreCarpeta = opt.carpeta || `${fecha}-${nombrePreset || (opt.titulo ? slugify(opt.titulo) : "carrusel")}`;
const salida = path.join(AQUI, "salida", nombreCarpeta);
fs.rmSync(salida, { recursive: true, force: true });
fs.mkdirSync(salida, { recursive: true });

const colores = coloresTema(opt.tema, opt.colores);
if (opt.conPortada) await render(await hacerPortada({ diseno: disenoPortada, titulo: lineas(opt.titulo), subtitulo: opt.subtitulo, colores, productos }), path.join(salida, "00-portada.png"));

const logo = await logoNode();
let n = 1;
for (const p of productos) {
  try {
    const buf = await bufferImagen(p.image);
    const foto = await dataUri(buf);
    const fondo = (await fondoEsBlanco(buf)) ? null : await fondoDifuso(buf, 950, 680);
    await render(post({ p, foto, fondo, logo, colores }), path.join(salida, `${String(n).padStart(2, "0")}-${p.slug}.png`));
    n++;
  } catch (e) {
    console.warn(`⚠ ${p.slug} (${p.name}): ${e.message}`);
  }
}
console.log(`\nListo: ${n - 1} productos en ${path.relative(AQUI, salida)}/`);
