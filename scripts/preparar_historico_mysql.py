"""Convert selected phpMyAdmin dump rows into PostgreSQL staging data."""

import argparse
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import re


COLUMNS = {
    "estudiantes": (
        "id nombre primer_nombre apellido correo telefono direccion fecha_nacimiento "
        "fecha_matricula nivel_grado id_clase seccion"
    ),
    "profesores": (
        "id primer_nombre apellido correo numero_telefono direccion fecha_nacimiento "
        "clase seccion materia_relacionada estado"
    ),
    "cursos": "id codigo nombre descripcion horario id_instructor id_clase nivel grado seccion",
    "estudiantes_cursos": "id_estudiante id_curso progreso fecha_inscripcion",
    "notas_bimestre": "id id_estudiante bimestre promedio",
    "entradas_notas": "id id_nota_bimestre nombre_curso codigo_curso nota_final",
    "reportes_notas": "id nombre_clase",
    "materias_reportes_notas": "id id_reporte_notas materia",
    "puntuaciones_notas": "id id_reporte_notas id_estudiante",
    "valores_puntuaciones_notas": "id id_puntuacion_nota id_materia puntuacion",
    "registros_asistencia": "id id_estudiante id_curso fecha estado",
    "comentarios_estudiantes": "id id_estudiante comentario fecha",
}
INSERT = re.compile(
    r"^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+`([a-z_]+)`\s*\(([^)]*)\)\s*VALUES\s*",
    re.IGNORECASE | re.MULTILINE,
)
SCALAR = re.compile(r"NULL|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?", re.IGNORECASE)
ESCAPES = {"0": "\x00", "b": "\b", "n": "\n", "r": "\r", "t": "\t", "Z": "\x1a"}


class Values:
    def __init__(self, source, position):
        self.source = source
        self.position = position

    def peek(self):
        while self.position < len(self.source) and self.source[self.position].isspace():
            self.position += 1
        return self.source[self.position:self.position + 1]

    def take(self, expected):
        if self.peek() != expected:
            raise ValueError(f"Se esperaba {expected!r} en la posición {self.position}")
        self.position += 1

    def scalar(self):
        if self.peek() != "'":
            match = SCALAR.match(self.source, self.position)
            if match is None:
                raise ValueError(f"Valor SQL no compatible en la posición {self.position}")
            self.position = match.end()
            return None if match.group().upper() == "NULL" else match.group()
        self.position += 1
        parts = []
        while self.position < len(self.source):
            char = self.source[self.position]
            self.position += 1
            following = self.source[self.position:self.position + 1]
            if char == "\\" and following:
                parts.append(ESCAPES.get(following, following))
                self.position += 1
            elif char == "'" and following == "'":
                parts.append("'")
                self.position += 1
            elif char == "'":
                return "".join(parts)
            else:
                parts.append(char)
        raise ValueError("Cadena sin cerrar en el dump")

    def rows(self, width):
        while True:
            self.take("(")
            row = []
            for index in range(width):
                if index:
                    self.take(",")
                row.append(self.scalar())
            self.take(")")
            yield row
            if self.peek() == ";":
                self.take(";")
                return
            self.take(",")


def extract(source):
    if re.search(r"^\s*SET\s+(?:SESSION\s+)?SQL_MODE[^;]*NO_BACKSLASH_ESCAPES", source, re.MULTILINE | re.IGNORECASE):
        raise ValueError("El dump usa NO_BACKSLASH_ESCAPES. Exporte con el formato normal de phpMyAdmin")
    position = 0
    seen = set()
    while match := INSERT.search(source, position):
        table = match.group(1).lower()
        columns = [column.strip().strip("`").lower() for column in match.group(2).split(",")]
        values = Values(source, match.end())
        keep = set(COLUMNS.get(table, "").split())
        for row in values.rows(len(columns)):
            if not keep:
                continue
            data = {column: value for column, value in zip(columns, row) if column in keep}
            if table == "estudiantes_cursos":
                pair = [data.get("id_estudiante"), data.get("id_curso")]
                key = json.dumps(pair, ensure_ascii=False, separators=(",", ":")) if all(pair) else None
            else:
                key = data.get("id")
            if not key or (table, key) in seen:
                raise ValueError(f"Identificador ausente o duplicado en {table}")
            if any(isinstance(value, str) and "\x00" in value for value in data.values()):
                raise ValueError(f"El dump contiene un valor nulo binario en {table}")
            seen.add((table, key))
            yield table, key, data
        position = values.position


def prepare(dump, directory):
    raw = dump.read_bytes()
    rows = list(extract(raw.decode("utf-8-sig")))
    if not rows:
        raise ValueError("No se encontraron sentencias INSERT compatibles con el respaldo anterior")
    directory.mkdir(mode=0o700, parents=True, exist_ok=False)
    with (directory / "filas.csv").open("x", encoding="utf-8", newline="") as output:
        writer = csv.writer(output)
        writer.writerow(("entidad", "clave_origen", "datos"))
        writer.writerows((entity, key, json.dumps(data, ensure_ascii=False)) for entity, key, data in rows)
    counts = Counter(entity for entity, _, _ in rows)
    manifest = {"sha256": sha256(raw).hexdigest(), "conteos_esperados": dict(sorted(counts.items()))}
    (directory / "manifiesto.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dump", type=Path)
    parser.add_argument("carpeta_nueva", type=Path)
    args = parser.parse_args()
    try:
        counts = prepare(args.dump, args.carpeta_nueva)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Error: {error}\n")
    print(f"Filas preparadas: {sum(counts.values())}. Revise el manifiesto antes de cargar.")


if __name__ == "__main__":
    main()
