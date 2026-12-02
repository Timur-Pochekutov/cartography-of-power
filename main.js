// Mapa: Equal Earth ajustado al tamaño de #map, con zoom, paneo, hover, clic, capas y panel de ficha

const contenedor = d3.select("#map");
const panel = d3.select("#panel");

const svg = contenedor.append("svg")
  .attr("width", "100%")
  .attr("height", "100%")
  .style("display", "block");

const etiqueta = contenedor.append("div").attr("id", "etiqueta");

const capaMapa = svg.append("g");
const capaPaises = capaMapa.append("g");
const capaPuntos = capaMapa.append("g");
const capaCapitales = capaMapa.append("g");

const proyeccion = d3.geoEqualEarth();
const path = d3.geoPath(proyeccion);

// Piezas que comparten iso3 con un país del proyecto pero no son ese país
const ADM0_EXCLUIDOS = ["IOA", "ATC"]; // Territorios del Océano Índico y Ashmore y Cartier (AUS)

// Países del proyecto con polígono menor a este valor reciben además un punto
const UMBRAL_PUNTO_KM2 = 1000;
const RADIO_TIERRA_KM = 6371.0088;
const RADIO_PUNTO = 3;
const RADIO_CAPITAL = 2;

// Nombres de capitales: tamaño fijo en pantalla y visibles desde este zoom
const TAMANO_NOMBRE = 11;
const ZOOM_NOMBRES = 3;

let escalaZoom = 1;

const zoom = d3.zoom()
  .scaleExtent([1, 12])
  .on("zoom", function (evento) {
    escalaZoom = evento.transform.k;
    capaMapa.attr("transform", evento.transform);
    capaPuntos.selectAll("circle").attr("r", RADIO_PUNTO / escalaZoom);
    capaCapitales.selectAll("circle").attr("r", RADIO_CAPITAL / escalaZoom);
    actualizarNombres();
  });

svg.call(zoom);

function actualizarNombres() {
  capaCapitales.selectAll("text")
    .attr("font-size", TAMANO_NOMBRE / escalaZoom)
    .attr("dx", 4 / escalaZoom)
    .attr("dy", 3.5 / escalaZoom)
    .style("display", escalaZoom >= ZOOM_NOMBRES ? null : "none");
}

function dibujar() {
  const ancho = contenedor.node().clientWidth;
  const alto = contenedor.node().clientHeight;
  proyeccion.fitExtent([[10, 10], [ancho - 10, alto - 10]], { type: "Sphere" });
  capaPaises.selectAll("path").attr("d", path);
  capaPuntos.selectAll("circle")
    .attr("cx", function (d) { return proyeccion(d3.geoCentroid(d))[0]; })
    .attr("cy", function (d) { return proyeccion(d3.geoCentroid(d))[1]; })
    .attr("r", RADIO_PUNTO / escalaZoom);
  capaCapitales.selectAll("circle")
    .attr("cx", function (d) { return proyeccion(d.geometry.coordinates)[0]; })
    .attr("cy", function (d) { return proyeccion(d.geometry.coordinates)[1]; })
    .attr("r", RADIO_CAPITAL / escalaZoom);
  capaCapitales.selectAll("text")
    .attr("x", function (d) { return proyeccion(d.geometry.coordinates)[0]; })
    .attr("y", function (d) { return proyeccion(d.geometry.coordinates)[1]; });
  actualizarNombres();
  zoom
    .extent([[0, 0], [ancho, alto]])
    .translateExtent([[0, 0], [ancho, alto]]);
}

function esDelProyecto(feature, lista) {
  const p = feature.properties;
  return lista.has(p.iso3) && !ADM0_EXCLUIDOS.includes(p.adm0);
}

function areaKm2(feature) {
  return d3.geoArea(feature) * RADIO_TIERRA_KM * RADIO_TIERRA_KM;
}

// --- Selector de capas ---

const CAPAS = [
  { id: "capitales", texto: "Capitales", grupo: capaCapitales, visible: true }
];

function crearSelectorCapas() {
  const caja = contenedor.append("div").attr("id", "capas");
  caja.append("h3").text("Capas");
  CAPAS.forEach(function (capa) {
    const etiquetaCapa = caja.append("label");
    etiquetaCapa.append("input")
      .attr("type", "checkbox")
      .property("checked", capa.visible)
      .on("change", function () {
        capa.grupo.style("display", this.checked ? null : "none");
      });
    etiquetaCapa.append("span").text(capa.texto);
    capa.grupo.style("display", capa.visible ? null : "none");
  });
}

crearSelectorCapas();

// --- Etiqueta con el nombre ---

function mostrarEtiqueta(evento, d) {
  const [x, y] = d3.pointer(evento, contenedor.node());
  etiqueta
    .text(d.properties.nombre)
    .style("left", (x + 12) + "px")
    .style("top", (y + 12) + "px")
    .style("display", "block");
}

function ocultarEtiqueta() {
  etiqueta.style("display", "none");
}

// --- Selección ---

function seleccionar(evento, d) {
  const iso3 = d.properties.iso3;
  capaMapa.selectAll(".seleccionado").classed("seleccionado", false);
  capaMapa.selectAll(".pais")
    .filter(function (x) { return x.properties.iso3 === iso3; })
    .classed("seleccionado", true)
    .raise();
  cargarFicha(iso3, d.properties.nombre);
}

// --- Panel de ficha ---

const PENDIENTE = "[DATO_A_VERIFICAR]";
const EJES = ["Prestigio", "Industria", "Militar", "Total"];

function valor(v) {
  if (v === null || v === undefined || v === "") return "—";
  if (v === PENDIENTE) return "a verificar";
  return v;
}

function formatearFecha(f) {
  if (!f || f === PENDIENTE) return valor(f);
  const partes = f.split("-");
  return partes.length === 3 ? partes[2] + "/" + partes[1] + "/" + partes[0] : f;
}

function formatearKm2(n) {
  return typeof n === "number" ? n.toLocaleString("es-AR") + " km²" : valor(n);
}

function formatearPoblacion(p) {
  if (typeof p.habitantes !== "number") return valor(p.habitantes);
  const texto = p.habitantes.toLocaleString("es-AR");
  return p.anio ? texto + " (" + p.anio + ")" : texto;
}

function cabecera(iso3, nombre, lineas) {
  const caja = panel.append("div").attr("class", "ficha-cabecera");
  caja.append("img")
    .attr("class", "bandera")
    .attr("src", "data/flags/" + iso3 + ".svg")
    .attr("alt", "Bandera de " + nombre)
    .on("error", function () { this.style.visibility = "hidden"; });
  const textos = caja.append("div");
  textos.append("div").attr("class", "ficha-nombre").text(nombre);
  lineas.forEach(function (linea) {
    if (linea) textos.append("div").attr("class", "ficha-sub").text(linea);
  });
}

function bloque(titulo) {
  const caja = panel.append("div").attr("class", "ficha-bloque");
  caja.append("h3").text(titulo);
  return caja;
}

function fila(caja, texto, dato) {
  const f = caja.append("div").attr("class", "ficha-fila");
  f.append("span").attr("class", "etiqueta-dato").text(texto);
  f.append("span").attr("class", "valor-dato").text(dato);
}

function bloqueRanking() {
  // Hasta que exista data/ranking.json, todo va con "—"
  const tabla = bloque("Poder").append("table").attr("class", "ficha-tabla");
  const encabezado = tabla.append("tr");
  encabezado.append("th");
  encabezado.append("th").text("Puntos");
  encabezado.append("th").text("Puesto");
  EJES.forEach(function (eje) {
    const tr = tabla.append("tr").classed("total", eje === "Total");
    tr.append("td").text(eje);
    tr.append("td").attr("class", "numero").text("—");
    tr.append("td").attr("class", "numero").text("—");
  });
}

function bloqueDatos(ficha) {
  const caja = bloque("Datos");
  const estado = ficha.gobernante.jefe_estado;
  const gobierno = ficha.gobernante.jefe_gobierno;

  if (estado.nombre && estado.nombre === gobierno.nombre) {
    fila(caja, "Jefe de Estado y de Gobierno", valor(estado.nombre));
    fila(caja, "En el cargo desde", formatearFecha(estado.desde));
  } else {
    fila(caja, "Jefe de Estado", valor(estado.nombre));
    fila(caja, "Desde", formatearFecha(estado.desde));
    fila(caja, "Jefe de Gobierno", valor(gobierno.nombre));
    fila(caja, "Desde", formatearFecha(gobierno.desde));
  }
  fila(caja, "Capital", valor(ficha.capital));
  fila(caja, "Superficie", formatearKm2(ficha.superficie_km2));
  fila(caja, "Población", formatearPoblacion(ficha.poblacion));
  fila(caja, "Fundación", formatearFecha(ficha.fundacion.fecha));
  if (ficha.fundacion.evento) {
    caja.append("div").attr("class", "ficha-aviso").text(ficha.fundacion.evento);
  }
}

function bloqueAlianzas(ficha) {
  const caja = bloque("Alianzas militares");
  if (ficha.alianzas_militares.length) {
    const lista = caja.append("ul").attr("class", "ficha-lista");
    ficha.alianzas_militares.forEach(function (a) { lista.append("li").text(a); });
  } else {
    caja.append("div").attr("class", "ficha-aviso").text("Sin datos");
  }

  const orgs = bloque("Organizaciones");
  orgs.append("div")
    .attr("class", ficha.organizaciones.length ? "ficha-texto" : "ficha-aviso")
    .text(ficha.organizaciones.length ? ficha.organizaciones.join(" · ") : "Sin datos");
}

function mostrarFicha(ficha) {
  panel.html("");
  cabecera(ficha.iso3, ficha.nombre, [ficha.nombre_oficial, ficha.sistema_politico]);
  bloqueRanking();
  bloqueDatos(ficha);
  bloqueAlianzas(ficha);
  if (ficha.resumen) {
    bloque("Resumen").append("div").attr("class", "ficha-texto").text(ficha.resumen);
  }
  panel.append("div")
    .attr("class", "ficha-aviso")
    .text("Ficha actualizada: " + formatearFecha(ficha.actualizado) + " · " + ficha.fuentes.length + " fuentes");
}

function mostrarSinFicha(iso3, nombre) {
  panel.html("");
  cabecera(iso3, nombre, [iso3]);
  panel.append("div")
    .attr("class", "ficha-aviso")
    .text("Todavía no hay ficha para este país.");
}

function cargarFicha(iso3, nombre) {
  panel.html("");
  panel.append("div").attr("class", "ficha-aviso").text("Cargando " + nombre + "…");

  d3.json("data/countries/" + iso3 + ".json")
    .then(mostrarFicha)
    .catch(function (error) {
      // Un 404 significa que la ficha no existe; cualquier otro error se muestra en consola
      if (!String(error).includes("404")) console.error("Error al mostrar la ficha:", error);
      mostrarSinFicha(iso3, nombre);
    });
}

// --- Carga de datos ---

Promise.all([
  d3.json("data/geo/world.topo.json"),
  d3.json("data/paises.json"),
  d3.json("data/geo/capitales.topo.json")
])
  .then(function ([topo, paises195, topoCapitales]) {
    const lista = new Set(paises195.iso3);
    const features = topojson.feature(topo, topo.objects.paises).features;

    capaPaises.selectAll("path")
      .data(features)
      .join("path")
      .attr("class", function (d) { return esDelProyecto(d, lista) ? "pais" : "otro"; })
      .attr("stroke", "#1b1a17")
      .attr("stroke-width", 0.5)
      .attr("vector-effect", "non-scaling-stroke");

    const chicos = features.filter(function (d) {
      return esDelProyecto(d, lista) && areaKm2(d) < UMBRAL_PUNTO_KM2;
    });

    capaPuntos.selectAll("circle")
      .data(chicos)
      .join("circle")
      .attr("class", "pais")
      .attr("stroke", "#1b1a17")
      .attr("stroke-width", 1)
      .attr("vector-effect", "non-scaling-stroke");

    const capitales = topojson.feature(topoCapitales, topoCapitales.objects.capitales).features
      .filter(function (d) { return lista.has(d.properties.iso3); });

    capaCapitales.selectAll("circle")
      .data(capitales)
      .join("circle")
      .attr("class", "capital")
      .attr("stroke-width", 1)
      .attr("vector-effect", "non-scaling-stroke");

    capaCapitales.selectAll("text")
      .data(capitales)
      .join("text")
      .text(function (d) { return d.properties.nombre; })
      .attr("fill", "#e8dfc8")
      .attr("stroke", "#1b1a17")
      .attr("stroke-width", 2.5)
      .attr("paint-order", "stroke")
      .attr("vector-effect", "non-scaling-stroke")
      .style("font-family", "Georgia, serif")
      .style("pointer-events", "none");

    capaMapa.selectAll(".pais")
      .on("mousemove", mostrarEtiqueta)
      .on("mouseleave", ocultarEtiqueta)
      .on("click", seleccionar);

    dibujar();

    const n = features.filter(function (d) { return esDelProyecto(d, lista); }).length;
    console.log("Polígonos del proyecto:", n, "de", features.length);
    console.log("Microestados con punto:", chicos.length);
    console.log("Capitales dibujadas:", capitales.length);
  })
  .catch(function (error) {
    console.error("No se pudieron cargar los datos:", error);
  });

window.addEventListener("resize", dibujar);