// Mapa: Equal Earth ajustado al tamaño de #map

const contenedor = d3.select("#map");

const svg = contenedor.append("svg")
  .attr("width", "100%")
  .attr("height", "100%")
  .style("display", "block");

const capaPaises = svg.append("g");

const proyeccion = d3.geoEqualEarth();
const path = d3.geoPath(proyeccion);

function dibujar() {
  const ancho = contenedor.node().clientWidth;
  const alto = contenedor.node().clientHeight;
  proyeccion.fitExtent([[10, 10], [ancho - 10, alto - 10]], { type: "Sphere" });
  capaPaises.selectAll("path").attr("d", path);
}

d3.json("data/geo/world.topo.json")
  .then(function (topo) {
    const paises = topojson.feature(topo, topo.objects.paises);
    capaPaises.selectAll("path")
      .data(paises.features)
      .join("path")
      .attr("fill", "#8a7f63")
      .attr("stroke", "#1b1a17")
      .attr("stroke-width", 0.5);
    dibujar();
  })
  .catch(function (error) {
    console.error("No se pudo cargar world.topo.json:", error);
  });

window.addEventListener("resize", dibujar);