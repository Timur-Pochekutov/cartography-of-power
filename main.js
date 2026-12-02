// Mapa: Equal Earth ajustado al tamaño de #map, con zoom y paneo

const contenedor = d3.select("#map");

const svg = contenedor.append("svg")
  .attr("width", "100%")
  .attr("height", "100%")
  .style("display", "block");

const capaPaises = svg.append("g");

const proyeccion = d3.geoEqualEarth();
const path = d3.geoPath(proyeccion);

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

d3.json("data/geo/world.topo.json")
  .then(function (topo) {
    const paises = topojson.feature(topo, topo.objects.paises);
    capaPaises.selectAll("path")
      .data(paises.features)
      .join("path")
      .attr("fill", "#8a7f63")
      .attr("stroke", "#1b1a17")
      .attr("stroke-width", 0.5)
      .attr("vector-effect", "non-scaling-stroke");
    dibujar();
  })
  .catch(function (error) {
    console.error("No se pudo cargar world.topo.json:", error);
  });

window.addEventListener("resize", dibujar);