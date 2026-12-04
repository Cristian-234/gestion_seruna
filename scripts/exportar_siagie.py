"""Inspect a SIAGIE template or export grades from a PostgreSQL JSON snapshot."""

import argparse
from hashlib import file_digest
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
from xml.dom import Node, minidom
from zipfile import ZipFile


MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
XML = "http://www.w3.org/XML/1998/namespace"


def elements(parent, name):
    return [
        child for child in parent.childNodes
        if child.nodeType == Node.ELEMENT_NODE and child.namespaceURI == MAIN and child.localName == name
    ]


def text_content(node):
    return "".join(child.data for child in node.childNodes if child.nodeType == Node.TEXT_NODE)


def rich_text(node):
    parts = elements(node, "t")
    parts += [text for run in elements(node, "r") for text in elements(run, "t")]
    return "".join(map(text_content, parts))


def column_number(letters):
    number = 0
    for letter in letters:
        number = number * 26 + ord(letter) - ord("A") + 1
    return number


def column_name(number):
    letters = ""
    while number:
        number, digit = divmod(number - 1, 26)
        letters = chr(ord("A") + digit) + letters
    return letters


def cell_value(cell, strings):
    if cell is None:
        return ""
    if cell.getAttribute("t") == "inlineStr":
        return rich_text(elements(cell, "is")[0])
    values = elements(cell, "v")
    value = text_content(values[0]) if values else ""
    return strings[int(value)] if value and cell.getAttribute("t") == "s" else value


def read_template(archive):
    workbook = minidom.parseString(archive.read("xl/workbook.xml"))
    links = minidom.parseString(archive.read("xl/_rels/workbook.xml.rels"))
    relationships = {
        link.getAttribute("Id"): link.getAttribute("Target")
        for link in links.getElementsByTagNameNS(PKG, "Relationship")
        if link.getAttribute("Type").endswith("/worksheet") and link.getAttribute("TargetMode") != "External"
    }
    strings = []
    if "xl/sharedStrings.xml" in archive.namelist():
        shared = minidom.parseString(archive.read("xl/sharedStrings.xml"))
        strings = [rich_text(item) for item in elements(shared.documentElement, "si")]

    result = {}
    for sheet in workbook.getElementsByTagNameNS(MAIN, "sheet"):
        name = sheet.getAttribute("name")
        if name in ("Generalidades", "Parametros"):
            continue
        target = relationships[sheet.getAttributeNS(REL, "id")]
        path = target.lstrip("/") if target.startswith("/") else posixpath.normpath("xl/" + target)
        if not PurePosixPath(path).is_relative_to("xl/worksheets"):
            raise ValueError(f"Ruta de hoja no compatible en {name}")
        document = minidom.parseString(archive.read(path))
        rows = {
            int(row.getAttribute("r")): {
                column_number(re.match(r"[A-Z]+", cell.getAttribute("r")).group()): cell
                for cell in elements(row, "c")
            }
            for data in elements(document.documentElement, "sheetData") for row in elements(data, "row")
        }
        labels = rows.get(2, {})
        columns = [column for column, cell in sorted(labels.items()) if cell_value(cell, strings).strip() == "NL"]
        if not columns:
            continue
        if cell_value(labels.get(2), strings) != "Cód. Estudiante":
            raise ValueError(f"No se reconoció la columna de códigos en {name}")
        pairs = {}
        for column in columns:
            code = cell_value(rows.get(1, {}).get(column), strings).strip()
            conclusion = cell_value(labels.get(column + 1), strings).strip().casefold()
            if (not re.fullmatch(r"[0-9]+", code) or code in pairs
                    or cell_value(rows.get(1, {}).get(column + 1), strings).strip() != code
                    or conclusion != "conclusión descriptiva de la competencia"):
                raise ValueError(f"Par de columnas inesperado en {name}, columna {column_name(column)}")
            pairs[code] = (column, column + 1)
        roster = {}
        for index, row in rows.items():
            if index <= 2 or not cell_value(row.get(3), strings).strip():
                continue
            code = cell_value(row.get(2), strings).strip()
            if not code or code in roster:
                raise ValueError(f"Código de estudiante ausente o repetido en {name}, fila {index}")
            roster[code] = index
        result[name] = (path, document, pairs, roster)
    if not result:
        raise ValueError("La plantilla no contiene hojas de evaluación compatibles")
    return result


def file_hash(path):
    with path.open("rb") as source:
        return file_digest(source, "sha256").hexdigest()


def write_value(document, row, column, row_number, value):
    if value is not None and (not isinstance(value, str) or len(value) > 32767
                             or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]", value)):
        raise ValueError("Texto incompatible con una celda de Excel")

    reference = f"{column_name(column)}{row_number}"
    cells = elements(row, "c")
    cell = next((item for item in cells if item.getAttribute("r") == reference), None)
    if cell is None:
        if value is None:
            return
        cell = document.createElementNS(MAIN, "c")
        cell.setAttribute("r", reference)
        following = next((item for item in cells if column_number(
            re.match(r"[A-Z]+", item.getAttribute("r")).group()) > column), None)
        row.insertBefore(cell, following)
    if elements(cell, "f"):
        raise ValueError(f"La celda {reference} contiene una fórmula")
    for name in ("v", "is"):
        for item in elements(cell, name):
            cell.removeChild(item)
    if cell.hasAttribute("t"):
        cell.removeAttribute("t")
    if value is not None:
        cell.setAttribute("t", "inlineStr")
        inline = document.createElementNS(MAIN, "is")
        text = document.createElementNS(MAIN, "t")
        text.setAttributeNS(XML, "xml:space", "preserve")
        text.appendChild(document.createTextNode(value))
        inline.appendChild(text)
        cell.appendChild(inline)


def export_template(template, payload, output):
    if file_hash(template) != payload["sha256"]:
        raise ValueError("La huella del Excel no coincide con la plantilla registrada en PostgreSQL")
    with ZipFile(template) as archive:
        sheets = read_template(archive)
        expected_maps = {
            (name, code): columns
            for name, (_, _, pairs, _) in sheets.items() for code, columns in pairs.items()
        }
        mapped = {}
        for item in payload["mapeos"]:
            key = (item["hoja"], item["codigo"])
            if key in mapped:
                raise ValueError(f"Mapeo repetido en {key[0]}")
            mapped[key] = (item["nl"], item["conclusion"])
        if mapped != expected_maps:
            raise ValueError("El mapeo registrado difiere de las hojas, códigos o columnas de la plantilla")

        expected_grades = {
            (name, student, code)
            for name, (_, _, pairs, roster) in sheets.items() for student in roster for code in pairs
        }
        grades = {}
        for grade in payload["notas"]:
            key = (grade["hoja"], grade["alumno"], grade["codigo_excel"])
            nl, conclusion = grade["nl"], grade["conclusion"]
            if key in grades or nl not in (None, "C", "B", "A", "AD") or (nl is None and conclusion is not None):
                raise ValueError("Hay resultados repetidos o incompatibles con la escala literal")
            grades[key] = nl, conclusion
        if grades.keys() != expected_grades:
            missing = len(expected_grades - grades.keys())
            extra = len(grades.keys() - expected_grades)
            raise ValueError(f"La nómina o competencias difieren del cierre. Faltan {missing} resultados y sobran {extra}")

        changes = {}
        for name, (path, document, pairs, roster) in sheets.items():
            rows = {
                int(row.getAttribute("r")): row
                for data in elements(document.documentElement, "sheetData") for row in elements(data, "row")
            }
            for student, number in roster.items():
                for code, (nl_column, conclusion_column) in pairs.items():
                    nl, conclusion = grades[name, student, code]
                    write_value(document, rows[number], nl_column, number, nl)
                    write_value(document, rows[number], conclusion_column, number, conclusion)
            changes[path] = document.toxml(encoding="UTF-8")
        with ZipFile(output, "x") as result:
            for item in archive.infolist():
                data = changes[item.filename] if item.filename in changes else archive.read(item)
                result.writestr(item, data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    inspect = commands.add_parser("inspeccionar")
    inspect.add_argument("plantilla", type=Path)
    export = commands.add_parser("exportar")
    export.add_argument("plantilla", type=Path)
    export.add_argument("contenido", type=Path)
    export.add_argument("salida", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "inspeccionar":
            with ZipFile(args.plantilla) as archive:
                mappings = [
                    {"hoja": name, "codigo": code, "nl": nl, "conclusion": conclusion}
                    for name, (_, _, pairs, _) in read_template(archive).items()
                    for code, (nl, conclusion) in pairs.items()
                ]
            print(json.dumps({"sha256": file_hash(args.plantilla), "mapeos": mappings}, indent=2))
        else:
            export_template(args.plantilla, json.loads(args.contenido.read_text(encoding="utf-8-sig")), args.salida)
    except (ValueError, KeyError, OSError) as error:
        parser.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()
