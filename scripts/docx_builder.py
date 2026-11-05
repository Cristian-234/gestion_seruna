# -*- coding: utf-8 -*-
"""
Generador de Informe Final en Formato Word (.docx) - APA 7ma Edición
Curso: Tópicos en Sistemas de Información II (2026)
Caso: Colegio y Academia Excelencia Seruna S.R.L. (Juliaca - Puno)
Autores: Roy Cristian Puma Apaza, José Antonio Laurente Colorado, Leo Mael Chacca Charca
Docente: Ing. Alodia Flores Arnao
"""

import zipfile
import os
import xml.sax.saxutils as saxutils

def escape_xml(s):
    if s is None:
        return ""
    return saxutils.escape(str(s))

class DocxReportBuilder:
    def __init__(self):
        self.body_elements = []

    def add_page_break(self):
        self.body_elements.append('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')

    def add_paragraph(self, text, bold=False, italic=False, size=24, align='both', 
                      space_before=0, space_after=160, line_spacing=360, first_line_indent=720):
        # size in half-points (24 = 12pt, 20 = 10pt)
        # line_spacing 360 = 1.5 lines, 480 = double
        # first_line_indent 720 = 0.5 inches (APA 7 standard)
        p_pr = []
        if align != 'left':
            p_pr.append(f'<w:jc w:val="{align}"/>')
        
        spacing_attrs = []
        if space_before > 0:
            spacing_attrs.append(f'w:before="{space_before}"')
        if space_after > 0:
            spacing_attrs.append(f'w:after="{space_after}"')
        if line_spacing > 0:
            spacing_attrs.append(f'w:line="{line_spacing}" w:lineRule="auto"')
        if spacing_attrs:
            p_pr.append(f'<w:spacing {" ".join(spacing_attrs)}/>')

        if first_line_indent > 0:
            p_pr.append(f'<w:ind w:firstLine="{first_line_indent}"/>')

        r_pr = [f'<w:sz w:val="{size}"/>', f'<w:szCs w:val="{size}"/>']
        if bold:
            r_pr.append('<w:b/>')
        if italic:
            r_pr.append('<w:i/>')

        p_pr_xml = f"<w:pPr>{''.join(p_pr)}</w:pPr>" if p_pr else ""
        r_pr_xml = f"<w:rPr>{''.join(r_pr)}</w:rPr>"

        text_xml = escape_xml(text)
        self.body_elements.append(f'<w:p>{p_pr_xml}<w:r>{r_pr_xml}<w:t xml:space="preserve">{text_xml}</w:t></w:r></w:p>')

    def add_heading1(self, text, page_break_before=False):
        # APA 7: Centrado, Negrita, Caso del Título
        if page_break_before:
            self.add_page_break()
        p_pr = '<w:pPr><w:jc w:val="center"/><w:spacing w:before="240" w:after="160" w:line="360" w:lineRule="auto"/></w:pPr>'
        r_pr = '<w:rPr><w:b/><w:sz w:val="26"/><w:szCs w:val="26"/><w:color w:val="721828"/></w:rPr>'
        text_xml = escape_xml(text)
        self.body_elements.append(f'<w:p>{p_pr}<w:r>{r_pr}<w:t>{text_xml}</w:t></w:r></w:p>')

    def add_heading2(self, text):
        # APA 7: Alineado a la izquierda, Negrita, Caso del Título
        p_pr = '<w:pPr><w:jc w:val="left"/><w:spacing w:before="200" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>'
        r_pr = '<w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="721828"/></w:rPr>'
        text_xml = escape_xml(text)
        self.body_elements.append(f'<w:p>{p_pr}<w:r>{r_pr}<w:t>{text_xml}</w:t></w:r></w:p>')

    def add_heading3(self, text):
        # APA 7: Alineado a la izquierda, Negrita Cursiva, Caso del Título
        p_pr = '<w:pPr><w:jc w:val="left"/><w:spacing w:before="160" w:after="80" w:line="360" w:lineRule="auto"/></w:pPr>'
        r_pr = '<w:rPr><w:b/><w:i/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>'
        text_xml = escape_xml(text)
        self.body_elements.append(f'<w:p>{p_pr}<w:r>{r_pr}<w:t>{text_xml}</w:t></w:r></w:p>')

    def add_bullet_item(self, bold_prefix, text):
        p_pr = '<w:pPr><w:ind w:left="720" w:hanging="360"/><w:spacing w:after="80" w:line="360" w:lineRule="auto"/></w:pPr>'
        prefix_xml = escape_xml(bold_prefix)
        text_xml = escape_xml(text)
        item_xml = (f'<w:p>{p_pr}'
                    f'<w:r><w:rPr><w:sz w:val="24"/><w:color w:val="D4AF37"/></w:rPr><w:t>• </w:t></w:r>'
                    f'<w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t>{prefix_xml} </w:t></w:r>'
                    f'<w:r><w:rPr><w:sz w:val="24"/></w:rPr><w:t>{text_xml}</w:t></w:r>'
                    f'</w:p>')
        self.body_elements.append(item_xml)

    def add_apa_table(self, table_num, title, headers, rows, note=None, col_widths=None):
        # APA 7 Table:
        # Bold "Tabla X"
        # Italic title
        # Table with horizontal borders only (top border, bottom of header, bottom of table)
        # Note at the bottom in 10pt
        self.body_elements.append(
            f'<w:p><w:pPr><w:spacing w:before="180" w:after="40" w:line="240" w:lineRule="auto"/></w:pPr>'
            f'<w:r><w:rPr><w:b/><w:sz w:val="22"/></w:rPr><w:t>Tabla {table_num}</w:t></w:r></w:p>'
        )
        self.body_elements.append(
            f'<w:p><w:pPr><w:spacing w:before="0" w:after="100" w:line="240" w:lineRule="auto"/></w:pPr>'
            f'<w:r><w:rPr><w:i/><w:sz w:val="22"/></w:rPr><w:t>{escape_xml(title)}</w:t></w:r></w:p>'
        )

        tbl_xml = ['<w:tbl>']
        tbl_pr = (
            '<w:tblPr>'
            '<w:tblW w:w="9360" w:type="dxa"/>'
            '<w:jc w:val="center"/>'
            '<w:tblBorders>'
            '<w:top w:val="single" w:sz="12" w:space="0" w:color="721828"/>'
            '<w:left w:val="none"/>'
            '<w:bottom w:val="single" w:sz="12" w:space="0" w:color="721828"/>'
            '<w:right w:val="none"/>'
            '<w:insideH w:val="none"/>'
            '<w:insideV w:val="none"/>'
            '</w:tblBorders>'
            '<w:tblCellMar>'
            '<w:top w:w="120" w:type="dxa"/>'
            '<w:left w:w="140" w:type="dxa"/>'
            '<w:bottom w:w="120" w:type="dxa"/>'
            '<w:right w:w="140" w:type="dxa"/>'
            '</w:tblCellMar>'
            '</w:tblPr>'
        )
        tbl_xml.append(tbl_pr)

        # Header Row
        col_count = len(headers)
        if not col_widths or len(col_widths) != col_count:
            calculated_col_widths = [int(9360 / col_count)] * col_count
        else:
            calculated_col_widths = col_widths

        tbl_xml.append('<w:tr><w:trPr><w:tblHeader/></w:trPr>')
        for idx, h in enumerate(headers):
            cw = calculated_col_widths[idx]
            tbl_xml.append(
                f'<w:tc><w:tcPr><w:tcW w:w="{cw}" w:type="dxa"/>'
                f'<w:tcBorders><w:bottom w:val="single" w:sz="8" w:space="0" w:color="721828"/></w:tcBorders>'
                f'<w:shd w:val="clear" w:color="auto" w:fill="F8F4EC"/>'
                f'</w:tcPr>'
                f'<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="60" w:after="60"/></w:pPr>'
                f'<w:r><w:rPr><w:b/><w:sz w:val="20"/><w:color w:val="721828"/></w:rPr><w:t>{escape_xml(h)}</w:t></w:r></w:p>'
                f'</w:tc>'
            )
        tbl_xml.append('</w:tr>')

        # Body Rows
        for r_idx, row in enumerate(rows):
            fill_color = "FAFAFA" if r_idx % 2 == 1 else "FFFFFF"
            tbl_xml.append('<w:tr>')
            for c_idx, cell in enumerate(row):
                cw = calculated_col_widths[c_idx] if c_idx < len(calculated_col_widths) else int(9360 / col_count)
                align = "left" if c_idx in (0, 3) or len(cell) > 30 else "center"
                tbl_xml.append(
                    f'<w:tc><w:tcPr><w:tcW w:w="{cw}" w:type="dxa"/>'
                    f'<w:shd w:val="clear" w:color="auto" w:fill="{fill_color}"/>'
                    f'</w:tcPr>'
                    f'<w:p><w:pPr><w:jc w:val="{align}"/><w:spacing w:before="40" w:after="40"/></w:pPr>'
                    f'<w:r><w:rPr><w:sz w:val="19"/></w:rPr><w:t>{escape_xml(cell)}</w:t></w:r></w:p>'
                    f'</w:tc>'
                )
            tbl_xml.append('</w:tr>')

        tbl_xml.append('</w:tbl>')
        self.body_elements.append(''.join(tbl_xml))

        if note:
            self.body_elements.append(
                f'<w:p><w:pPr><w:spacing w:before="60" w:after="160" w:line="240" w:lineRule="auto"/></w:pPr>'
                f'<w:r><w:rPr><w:i/><w:sz w:val="18"/></w:rPr><w:t>Nota. </w:t></w:r>'
                f'<w:r><w:rPr><w:sz w:val="18"/><w:color w:val="555555"/></w:rPr><w:t>{escape_xml(note)}</w:t></w:r></w:p>'
            )

    def add_code_block(self, code_text, caption=None):
        if caption:
            self.body_elements.append(
                f'<w:p><w:pPr><w:spacing w:before="140" w:after="40" w:line="240" w:lineRule="auto"/></w:pPr>'
                f'<w:r><w:rPr><w:b/><w:i/><w:sz w:val="20"/><w:color w:val="721828"/></w:rPr><w:t>{escape_xml(caption)}</w:t></w:r></w:p>'
            )
        
        lines = code_text.strip().split('\n')
        para_xmls = []
        for line in lines:
            line_esc = escape_xml(line)
            para_xmls.append(
                f'<w:p><w:pPr><w:spacing w:before="0" w:after="20" w:line="200" w:lineRule="auto"/></w:pPr>'
                f'<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="17"/><w:szCs w:val="17"/><w:color w:val="1E293B"/></w:rPr><w:t xml:space="preserve">{line_esc}</w:t></w:r></w:p>'
            )
        
        box_xml = (
            '<w:tbl>'
            '<w:tblPr>'
            '<w:tblW w:w="9360" w:type="dxa"/>'
            '<w:jc w:val="center"/>'
            '<w:tblBorders>'
            '<w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
            '<w:left w:val="single" w:sz="24" w:space="0" w:color="721828"/>'
            '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
            '<w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>'
            '</w:tblBorders>'
            '<w:tblCellMar><w:top w:w="120" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/><w:left w:w="180" w:type="dxa"/><w:right w:w="180" w:type="dxa"/></w:tblCellMar>'
            '</w:tblPr>'
            '<w:tr>'
            '<w:tc><w:tcPr><w:tcW w:w="9360" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/></w:tcPr>'
            f'{"".join(para_xmls)}'
            '</w:tc>'
            '</w:tr>'
            '</w:tbl>'
        )
        self.body_elements.append(box_xml)
        self.body_elements.append('<w:p><w:pPr><w:spacing w:before="40" w:after="100"/></w:pPr></w:p>')

    def add_apa_figure_placeholder(self, fig_num, title, instructions, note=None):
        # APA 7 Figure:
        # Bold "Figura X"
        # Italic title
        # Elegant container box formatted for pasting system screenshots
        # Note at bottom
        self.body_elements.append(
            f'<w:p><w:pPr><w:spacing w:before="180" w:after="40" w:line="240" w:lineRule="auto"/></w:pPr>'
            f'<w:r><w:rPr><w:b/><w:sz w:val="22"/></w:rPr><w:t>Figura {fig_num}</w:t></w:r></w:p>'
        )
        self.body_elements.append(
            f'<w:p><w:pPr><w:spacing w:before="0" w:after="100" w:line="240" w:lineRule="auto"/></w:pPr>'
            f'<w:r><w:rPr><w:i/><w:sz w:val="22"/></w:rPr><w:t>{escape_xml(title)}</w:t></w:r></w:p>'
        )

        box_xml = (
            '<w:tbl>'
            '<w:tblPr>'
            '<w:tblW w:w="9360" w:type="dxa"/>'
            '<w:jc w:val="center"/>'
            '<w:tblBorders>'
            '<w:top w:val="dashed" w:sz="8" w:space="0" w:color="D4AF37"/>'
            '<w:left w:val="dashed" w:sz="8" w:space="0" w:color="D4AF37"/>'
            '<w:bottom w:val="dashed" w:sz="8" w:space="0" w:color="D4AF37"/>'
            '<w:right w:val="dashed" w:sz="8" w:space="0" w:color="D4AF37"/>'
            '</w:tblBorders>'
            '<w:tblCellMar><w:top w:w="240" w:type="dxa"/><w:bottom w:w="240" w:type="dxa"/><w:left w:w="240" w:type="dxa"/><w:right w:w="240" w:type="dxa"/></w:tblCellMar>'
            '</w:tblPr>'
            '<w:tr>'
            '<w:tc><w:tcPr><w:tcW w:w="9360" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="FAF8F5"/></w:tcPr>'
            f'<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="80"/></w:pPr>'
            f'<w:r><w:rPr><w:b/><w:sz w:val="20"/><w:color w:val="721828"/></w:rPr><w:t>[ ESPACIO RESERVADO PARA CAPTURA DE PANTALLA: FIGURA {fig_num} ]</w:t></w:r>'
            f'</w:p>'
            f'<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="40" w:after="120"/></w:pPr>'
            f'<w:r><w:rPr><w:i/><w:sz w:val="18"/><w:color w:val="666666"/></w:rPr><w:t>{escape_xml(instructions)}</w:t></w:r>'
            f'</w:p>'
            '</w:tc>'
            '</w:tr>'
            '</w:tbl>'
        )
        self.body_elements.append(box_xml)

        if note:
            self.body_elements.append(
                f'<w:p><w:pPr><w:spacing w:before="60" w:after="160" w:line="240" w:lineRule="auto"/></w:pPr>'
                f'<w:r><w:rPr><w:i/><w:sz w:val="18"/></w:rPr><w:t>Nota. </w:t></w:r>'
                f'<w:r><w:rPr><w:sz w:val="18"/><w:color w:val="555555"/></w:rPr><w:t>{escape_xml(note)}</w:t></w:r></w:p>'
            )

    def save(self, filepath):
        content_types = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>"""

        rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

        doc_rels = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"""

        styles = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
        <w:lang w:val="es-PE"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:line="360" w:lineRule="auto" w:after="160"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
</w:styles>"""

        body_content = "".join(self.body_elements)
        # SectPr defines APA 7 margins: 2.54 cm = 1440 dxa on all sides, Letter size (12240 x 15840 dxa)
        sect_pr = (
            '<w:sectPr>'
            '<w:pgSz w:w="12240" w:h="15840"/>'
            '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>'
            '</w:sectPr>'
        )

        document_xml = f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    {body_content}
    {sect_pr}
  </w:body>
</w:document>"""

        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        try:
            with zipfile.ZipFile(filepath, "w", zipfile.ZIP_DEFLATED) as z:
                z.writestr("[Content_Types].xml", content_types)
                z.writestr("_rels/.rels", rels)
                z.writestr("word/_rels/document.xml.rels", doc_rels)
                z.writestr("word/styles.xml", styles)
                z.writestr("word/document.xml", document_xml)
            print(f"[OK] Documento APA 7 generado con éxito: {filepath}")
            return filepath
        except PermissionError:
            base, ext = os.path.splitext(filepath)
            alt_path = f"{base}_v2{ext}"
            with zipfile.ZipFile(alt_path, "w", zipfile.ZIP_DEFLATED) as z:
                z.writestr("[Content_Types].xml", content_types)
                z.writestr("_rels/.rels", rels)
                z.writestr("word/_rels/document.xml.rels", doc_rels)
                z.writestr("word/styles.xml", styles)
                z.writestr("word/document.xml", document_xml)
            print(f"[AVISO] El archivo principal está en uso. Guardado como: {alt_path}")
            return alt_path

if __name__ == "__main__":
    print("Módulo DocxReportBuilder inicializado.")
