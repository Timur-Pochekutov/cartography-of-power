// Mapa: Equal Earth ajustado al tamaño de #map, con zoom y paneo

const contenedor = d3.select("#map");

const svg = contenedor.append("svg")
  .attr("width", "100%")
  .attr("height", "100%")
  .style("display", "block");

const capaPaises = svg.append("g");

const proyeccion = d3.geoEqualEarth();
const path = d3.geoPath(proyeccion);

// Piezas que comparten iso3 con un país del proyecto pero no son ese país
const ADM0_EXCLUIDOS = ["IOA", "ATC"]; // Territorios del Océano Índico y Ashmore y Cartier (AUS)

const COLOR_PAIS = "#8a7f63";
const COLOR_OTRO = "#4a463d";

const zoom = d3.zoom()
  .scaleExtent([1, 12])
  .on("zoom", function (evento) {
    capaPaises.attr("transform", evento.transform);
  });

svg.call(zoom);

function dibujar() {
  const ancho = contenedor.node().clientWidth;
  const alto = contenedor.node().clientHeight;
  proyeccion.fitExtent([[10, 10], [ancho - 10, alto - 10]], { type: "Sphere" });
  capaPaises.selectAll("path").attr("d", path);
  zoom
    .extent([[0, 0], [ancho, alto]])
    .translateExtent([[0, 0], [ancho, alto]]);
}

function esDelProyecto(feature, lista) {
  const p = feature.properties;
  return lista.has(p.iso3) && !ADM0_EXCLUIDOS.includes(p.adm0);
}

Promise.all([
  d3.json("data/geo/world.topo.json"),
  d3.json("data/paises.json")
])
  .then(function ([topo, paises195]) {
    const lista = new Set(paises195.iso3);
    const features = topojson.feature(topo, topo.objects.paises).features;

    capaPaises.selectAll("path")
      .data(features)
      .join("path")
      .attr("fill", function (d) { return esDelProyecto(d, lista) ? COLOR_PAIS : COLOR_OTRO; })
      .style("cursor", function (d) { return esDelProyecto(d, lista) ? "pointer" : "default"; })
      .attr("stroke", "#1b1a17")
      .attr("stroke-width", 0.5)
      .attr("vector-effect", "non-scaling-stroke");

    dibujar();

    const n = features.filter(function (d) { return esDelProyecto(d, lista); }).length;
    console.log("Polígonos del proyecto:", n, "de", features.length);
  })
  .catch(function (error) {
    console.error("No se pudieron cargar los datos:", error);
  });

window.addEventListener("resize", dibujar);