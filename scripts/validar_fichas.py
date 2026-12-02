"""Valida las fichas de data/countries/ contra la plantilla y la lista de países.

Uso, desde la raíz del repo:
    python scripts/validar_fichas.py

Termina con código 0 si no hay errores y 1 si hay.
"""

import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LISTA = RAIZ / "data" / "paises.json"
PLANTILLA = RAIZ / "data" / "ficha_plantilla.json"
CARPETA = RAIZ / "data" / "countries"

PENDIENTE = "[DATO_A_VERIFICAR]"
FECHA = re.compile(r"^\d{4}-\d{2}-\d{2}$")

# Objetos de contenido libre: se controla que sean {} pero no sus claves
LIBRES = {"datos"}


def cargar_json(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def es_numero(valor):
    return isinstance(valor, (int, float)) and not isinstance(valor, bool)


def comparar(valor, modelo, ruta, errores):
    """Compara la estructura de una ficha contra la plantilla, campo por campo."""
    if isinstance(modelo, dict):
        if not isinstance(valor, dict):
            errores.append(f"{ruta}: tiene que ser un objeto {{}}")
            return
        if ruta.split(".")[-1] in LIBRES:
            return
        for clave in modelo:
            if clave not in valor:
                errores.append(f"{ruta}.{clave}: falta")
            else:
                comparar(valor[clave], modelo[clave], f"{ruta}.{clave}", errores)
        for clave in valor:
            if clave not in modelo:
                errores.append(f"{ruta}.{clave}: no está en la plantilla")
    elif isinstance(modelo, list):
        if not isinstance(valor, list):
            errores.append(f"{ruta}: tiene que ser una lista []")
            return
        if modelo and isinstance(modelo[0], dict):
            for i, item in enumerate(valor):
                comparar(item, modelo[0], f"{ruta}[{i}]", errores)
    elif isinstance(modelo, str):
        if not isinstance(valor, str):
            errores.append(f"{ruta}: tiene que ser texto")
    elif modelo is None:
        if valor is not None and valor != PENDIENTE and not es_numero(valor):
            errores.append(f'{ruta}: tiene que ser número, null o "{PENDIENTE}"')


def revisar_fecha(valor, ruta, errores, obligatoria=False):
    if valor == PENDIENTE or (valor == "" and not obligatoria):
        return
    if not isinstance(valor, str) or not FECHA.match(valor):
        errores.append(f"{ruta}: fecha inválida {valor!r} (formato AAAA-MM-DD)")


def reglas_extra(ficha, iso3_archivo, lista, errores):
    """Controles que la estructura sola no cubre."""
    iso3 = ficha.get("iso3")
    if iso3 != iso3_archivo:
        errores.append(f"iso3: dice {iso3!r} pero el archivo se llama {iso3_archivo}.json")
    if iso3_archivo not in lista:
        errores.append(f"{iso3_archivo} no está en data/paises.json")

    fundacion = ficha.get("fundacion")
    if isinstance(fundacion, dict):
        revisar_fecha(fundacion.get("fecha"), "fundacion.fecha", errores)

    gobernante = ficha.get("gobernante")
    if isinstance(gobernante, dict):
        for cargo in ("jefe_estado", "jefe_gobierno"):
            persona = gobernante.get(cargo)
            if isinstance(persona, dict):
                revisar_fecha(persona.get("desde"), f"gobernante.{cargo}.desde", errores)

    secciones = ficha.get("secciones")
    if isinstance(secciones, dict):
        for nombre, seccion in secciones.items():
            if isinstance(seccion, dict):
                puntaje = seccion.get("puntaje")
                if puntaje is not None and not (isinstance(puntaje, int) and not isinstance(puntaje, bool) and 0 <= puntaje <= 5):
                    errores.append(f"secciones.{nombre}.puntaje: tiene que ser null o un entero de 0 a 5")

    fuentes = ficha.get("fuentes")
    if isinstance(fuentes, list):
        for i, fuente in enumerate(fuentes):
            if isinstance(fuente, dict):
                revisar_fecha(fuente.get("consultado"), f"fuentes[{i}].consultado", errores, obligatoria=True)

    revisar_fecha(ficha.get("actualizado"), "actualizado", errores, obligatoria=True)


def main():
    lista = set(cargar_json(LISTA)["iso3"])
    plantilla = cargar_json(PLANTILLA)

    archivos = sorted(CARPETA.glob("*.json")) if CARPETA.is_dir() else []
    con_errores = 0

    for archivo in archivos:
        errores = []
        try:
            ficha = cargar_json(archivo)
        except json.JSONDecodeError as e:
            errores.append(f"JSON inválido: {e}")
        else:
            comparar(ficha, plantilla, "ficha", errores)
            reglas_extra(ficha, archivo.stem, lista, errores)

        if errores:
            con_errores += 1
            print(f"\n{archivo.name}:")
            for error in errores:
                print(f"  - {error}")

    sin_ficha = sorted(lista - {a.stem for a in archivos})

    print("\n--- Resumen ---")
    print(f"Fichas revisadas: {len(archivos)}")
    print(f"Fichas con errores: {con_errores}")
    print(f"Países de la lista sin ficha: {len(sin_ficha)} de {len(lista)}")

    sys.exit(1 if con_errores else 0)


if __name__ == "__main__":
    main()