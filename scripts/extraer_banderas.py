"""Extrae las banderas de los países del proyecto desde flag-icons.

Lee la lista de data/paises.json, busca el código ISO de 2 letras de cada país
en el archivo de Natural Earth y copia la bandera correspondiente desde el ZIP
de flag-icons a data/flags/ISO3.svg. También copia la licencia de flag-icons.

Uso, desde la raíz del repo:
    python scripts/extraer_banderas.py
"""

import json
import struct
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LISTA = RAIZ / "data" / "paises.json"
ZIP_NE = RAIZ / "data" / "raw" / "ne_50m_admin_0_countries.zip"
DBF_NE = "ne_50m_admin_0_countries.dbf"
ZIP_BANDERAS = RAIZ / "data" / "raw" / "flag-icons-7.6.0.zip"
CARPETA_ZIP = "flag-icons-7.6.0"
DESTINO = RAIZ / "data" / "flags"

# Piezas que comparten iso3 con un país del proyecto pero no son ese país (igual que en main.js)
ADM0_EXCLUIDOS = {"IOA", "ATC"}


def leer_dbf(datos):
    """Lee la tabla .dbf de un shapefile y devuelve una lista de diccionarios."""
    cantidad, largo_encabezado, largo_registro = struct.unpack("<4xIHH", datos[:12])
    campos = []
    posicion = 32
    while datos[posicion] != 0x0D:
        nombre = datos[posicion:posicion + 11].split(b"\0")[0].decode("ascii")
        largo = datos[posicion + 16]
        campos.append((nombre, largo))
        posicion += 32

    filas = []
    for i in range(cantidad):
        inicio = largo_encabezado + i * largo_registro
        registro = datos[inicio:inicio + largo_registro]
        fila = {}
        desplazamiento = 1  # el primer byte marca si el registro está borrado
        for nombre, largo in campos:
            valor = registro[desplazamiento:desplazamiento + largo]
            fila[nombre] = valor.decode("utf-8", "replace").strip("\x00 ")
            desplazamiento += largo
        filas.append(fila)
    return filas


def codigos_iso2(lista):
    """Devuelve {iso3: iso2} para los países de la lista, según Natural Earth."""
    with zipfile.ZipFile(ZIP_NE) as z:
        filas = leer_dbf(z.read(DBF_NE))

    codigos = {}
    for fila in filas:
        iso3 = fila["ISO_A3_EH"] if fila["ISO_A3_EH"] != "-99" else fila["ADM0_A3"]
        if iso3 in lista and fila["ADM0_A3"] not in ADM0_EXCLUIDOS:
            codigos[iso3] = fila["ISO_A2_EH"].lower()
    return codigos


def main():
    lista = set(json.loads(LISTA.read_text(encoding="utf-8"))["iso3"])
    codigos = codigos_iso2(lista)
    DESTINO.mkdir(parents=True, exist_ok=True)

    copiadas = 0
    faltan = []
    with zipfile.ZipFile(ZIP_BANDERAS) as z:
        nombres = set(z.namelist())
        for iso3 in sorted(lista):
            iso2 = codigos.get(iso3)
            origen = f"{CARPETA_ZIP}/flags/4x3/{iso2}.svg"
            if not iso2 or iso2 == "-99" or origen not in nombres:
                faltan.append(iso3)
                continue
            (DESTINO / f"{iso3}.svg").write_bytes(z.read(origen))
            copiadas += 1

        (DESTINO / "LICENSE").write_bytes(z.read(f"{CARPETA_ZIP}/LICENSE"))

    print(f"Banderas copiadas: {copiadas} de {len(lista)}")
    if faltan:
        print("Sin bandera:", ", ".join(faltan))


if __name__ == "__main__":
    main()