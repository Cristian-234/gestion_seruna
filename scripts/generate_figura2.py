# -*- coding: utf-8 -*-
"""
Generador Maestro de la Figura 2: Diagrama BPMN del Proceso de Matrícula Digital (To-Be)
Colegio y Academia Excelencia Seruna (Juliaca)
Estilo visual 1:1 respecto al diagrama As-Is de referencia del usuario.
"""

import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, Circle, Polygon
import os
import shutil

def generate_figure2():
    # Dimensiones exactas basadas en la referencia (1024 x 614 px)
    fig, ax = plt.subplots(figsize=(10.24, 6.14), dpi=300)
    ax.set_xlim(0, 1024)
    ax.set_ylim(0, 614)
    ax.axis('off')

    # Límites del diagrama (idénticos a la imagen original)
    x_left = 13
    x_right = 1010
    w_total = x_right - x_left # 997 px
    
    y_top = 599
    y_bottom = 41
    h_total = y_top - y_bottom # 558 px

    # Barra negra superior
    h_bar = 27
    y_bar_bottom = y_top - h_bar # 572
    
    # División de carriles
    y_divider = 335 # Línea que divide carril 1 y carril 2
    w_header = 104 # Ancho de las cabeceras de rol
    x_body = x_left + w_header # 117 px

    # Paleta de colores exacta de la imagen de referencia
    c_bar = '#2b2b2b'
    c_lane1_head = '#e27d60' # Tono coral/terracota
    c_lane1_bg = '#fceae3'   # Fondo melocotón claro
    c_lane2_head = '#85b7eb' # Tono celeste suave
    c_lane2_bg = '#e6f1fb'   # Fondo azul muy tenue
    c_border = '#2b2b2b'     # Borde gris oscuro/negro
    c_task_bg = '#ffffff'    # Relleno blanco de tareas
    c_green_start = '#2e7d32'# Verde evento inicio
    c_red_end = '#a93226'    # Rojo evento fin
    c_orange_note = '#c05c1d'# Naranja para textos en flechas discontinuas

    font_family = 'sans-serif'

    # 1. BARRA SUPERIOR
    bar_rect = patches.Rectangle((x_left, y_bar_bottom), w_total, h_bar, 
                                 facecolor=c_bar, edgecolor=c_border, linewidth=1.1)
    ax.add_patch(bar_rect)
    ax.text(x_left + w_total/2, y_bar_bottom + h_bar/2 - 0.5, 
            "Proceso de matricula digital (To-Be) — Colegio Excelencia Seruna (Juliaca)", 
            color='#ffffff', fontsize=9.2, fontweight='bold', ha='center', va='center', family=font_family)

    # 2. CARRIL 1: PADRE / APODERADO
    h_lane1 = y_bar_bottom - y_divider
    lane1_head = patches.Rectangle((x_left, y_divider), w_header, h_lane1, 
                                  facecolor=c_lane1_head, edgecolor=c_border, linewidth=1.1)
    ax.add_patch(lane1_head)
    ax.text(x_left + w_header/2, y_divider + h_lane1/2, 
            "Padre /\nApoderado", 
            color='#2b2b2b', fontsize=8.8, fontweight='bold', ha='center', va='center', family=font_family, linespacing=1.3)

    lane1_body = patches.Rectangle((x_body, y_divider), w_total - w_header, h_lane1, 
                                  facecolor=c_lane1_bg, edgecolor=c_border, linewidth=1.1)
    ax.add_patch(lane1_body)

    # 3. CARRIL 2: SISTEMA WEB ERP
    h_lane2 = y_divider - y_bottom
    lane2_head = patches.Rectangle((x_left, y_bottom), w_header, h_lane2, 
                                  facecolor=c_lane2_head, edgecolor=c_border, linewidth=1.1)
    ax.add_patch(lane2_head)
    ax.text(x_left + w_header/2, y_bottom + h_lane2/2, 
            "Sistema\nWeb ERP", 
            color='#1a3d6d', fontsize=8.8, fontweight='bold', ha='center', va='center', family=font_family, linespacing=1.3)

    lane2_body = patches.Rectangle((x_body, y_bottom), w_total - w_header, h_lane2, 
                                  facecolor=c_lane2_bg, edgecolor=c_border, linewidth=1.1)
    ax.add_patch(lane2_body)

    # =========================================================================
    # DIBUJO DE ELEMENTOS BPMN
    # =========================================================================
    def draw_task(cx, cy, w, h, text, font_size=7.5):
        box = FancyBboxPatch((cx - w/2, cy - h/2), w, h,
                             boxstyle="round,pad=0,rounding_size=6",
                             facecolor=c_task_bg, edgecolor=c_border, linewidth=1.0, zorder=3)
        ax.add_patch(box)
        ax.text(cx, cy, text, color='#222222', fontsize=font_size, fontweight='bold',
                ha='center', va='center', family=font_family, linespacing=1.2, zorder=4)

    def draw_start_event(cx, cy, r=14, label="Desea matricular\nal estudiante"):
        circ = Circle((cx, cy), r, facecolor=c_task_bg, edgecolor=c_green_start, linewidth=1.8, zorder=3)
        ax.add_patch(circ)
        ax.text(cx, cy - r - 8, label, color='#333333', fontsize=6.8, fontweight='semibold',
                ha='center', va='top', family=font_family, linespacing=1.15, zorder=4)

    def draw_end_event(cx, cy, r=14, label="Estudiante\nmatriculado"):
        circ = Circle((cx, cy), r, facecolor=c_task_bg, edgecolor=c_red_end, linewidth=3.2, zorder=3)
        ax.add_patch(circ)
        ax.text(cx, cy - r - 8, label, color='#333333', fontsize=6.8, fontweight='semibold',
                ha='center', va='top', family=font_family, linespacing=1.15, zorder=4)

    def draw_gateway(cx, cy, size=20, label="¿Documentacion\ny pago conformes?"):
        pts = [[cx, cy + size], [cx + size, cy], [cx, cy - size], [cx - size, cy]]
        poly = Polygon(pts, facecolor=c_task_bg, edgecolor=c_border, linewidth=1.0, zorder=3)
        ax.add_patch(poly)
        arm = size * 0.45
        ax.plot([cx - arm, cx + arm], [cy - arm, cy + arm], color=c_border, lw=1.3, zorder=4)
        ax.plot([cx - arm, cx + arm], [cy + arm, cy - arm], color=c_border, lw=1.3, zorder=4)
        ax.text(cx, cy - size - 8, label, color='#333333', fontsize=6.8, fontweight='semibold',
                ha='center', va='top', family=font_family, linespacing=1.15, zorder=4)

    def draw_arrow(p1, p2, dashed=False):
        ls = '--' if dashed else '-'
        ax.annotate('', xy=p2, xytext=p1,
                    arrowprops=dict(arrowstyle="-|>", lw=1.0, color=c_border, 
                                    linestyle=ls, mutation_scale=8.0),
                    zorder=2)

    def draw_polyline_arrow(pts, dashed=False):
        ls = '--' if dashed else '-'
        for i in range(len(pts) - 2):
            ax.plot([pts[i][0], pts[i+1][0]], [pts[i][1], pts[i+1][1]],
                    color=c_border, lw=1.0, linestyle=ls, zorder=2)
        ax.annotate('', xy=pts[-1], xytext=pts[-2],
                    arrowprops=dict(arrowstyle="-|>", lw=1.0, color=c_border, 
                                    linestyle=ls, mutation_scale=8.0),
                    zorder=2)

    # =========================================================================
    # POSICIONAMIENTO EN CARRIL 1: PADRE / APODERADO
    # =========================================================================
    y_l1_main = 475 # Eje horizontal principal
    y_l1_loop = 390 # Eje horizontal de subsanación

    # 1. Evento de inicio
    x_ev_start = 160
    draw_start_event(x_ev_start, y_l1_main, r=14, label="Desea matricular\nal estudiante")

    # 2. Tarea 1: Ingresar al portal web
    x_t1 = 265
    draw_task(x_t1, y_l1_main, 115, 46, "Ingresar al portal\nweb institucional")
    draw_arrow((x_ev_start + 14, y_l1_main), (x_t1 - 57.5, y_l1_main))

    # 3. Tarea 2: Llenar formulario y subir documentos
    x_t2 = 425
    draw_task(x_t2, y_l1_main, 130, 46, "Completar formulario\ny subir documentos")
    draw_arrow((x_t1 + 57.5, y_l1_main), (x_t2 - 65, y_l1_main))

    # 4. Tarea 3: Enviar solicitud digital
    x_t3 = 590
    draw_task(x_t3, y_l1_main, 125, 46, "Enviar solicitud de\nmatricula digital")
    draw_arrow((x_t2 + 65, y_l1_main), (x_t3 - 62.5, y_l1_main))

    # 5. Tarea de bucle de corrección (debajo de Tarea 2)
    x_t_loop = 425
    draw_task(x_t_loop, y_l1_loop, 130, 44, "Subsanar requisitos\nu observaciones")

    # 6. Tarea Final en Carril 1: Descargar constancia
    x_t_rec = 840
    draw_task(x_t_rec, y_l1_main, 130, 46, "Descargar constancia\noficial de matricula")

    # 7. Evento de fin
    x_ev_end = 960
    draw_end_event(x_ev_end, y_l1_main, r=14, label="Estudiante\nmatriculado")
    draw_arrow((x_t_rec + 65, y_l1_main), (x_ev_end - 14, y_l1_main))

    # =========================================================================
    # POSICIONAMIENTO EN CARRIL 2: SISTEMA WEB ERP
    # =========================================================================
    y_l2_main = 250 # Eje horizontal principal de validación

    # 8. Tarea Sistema 1: Validar datos en línea (alineada verticalmente con Tarea 3)
    x_sys1 = 590
    draw_task(x_sys1, y_l2_main, 125, 46, "Validar datos y\nrequisitos en linea")
    draw_arrow((x_t3, y_l1_main - 23), (x_sys1, y_l2_main + 23))

    # 9. Gateway de Decisión
    x_gw = 715
    draw_gateway(x_gw, y_l2_main, size=21, label="¿Documentacion\ny pago conformes?")
    draw_arrow((x_sys1 + 62.5, y_l2_main), (x_gw - 21, y_l2_main))

    # 10. Tarea Sistema: Notificar observaciones (Rama "No" hacia abajo)
    y_notif = 135
    x_notif = 715
    draw_task(x_notif, y_notif, 125, 44, "Notificar observaciones\nen pantalla")
    draw_arrow((x_gw, y_l2_main - 21), (x_notif, y_notif + 22))
    ax.text(x_gw + 10, (y_l2_main - 21 + y_notif + 22)/2, "No", color=c_orange_note, fontsize=7.2, fontweight='bold', va='center')

    # Bucle Rama "No": Desde Notificar Observaciones hasta Subsanar en Carril 1
    draw_polyline_arrow([
        (x_notif - 62.5, y_notif),
        (x_t_loop + 15, y_notif),
        (x_t_loop + 15, y_l1_loop - 22)
    ], dashed=True)
    ax.text((x_notif - 62.5 + x_t_loop + 15)/2, y_notif + 6, "Observaciones en linea", 
            color=c_orange_note, fontsize=6.8, fontweight='bold', ha='center', va='bottom', family=font_family)

    # Retorno desde Subsanar hacia Tarea 3 (Enviar solicitud)
    draw_polyline_arrow([
        (x_t_loop - 20, y_l1_loop + 22),
        (x_t_loop - 20, y_l1_main - 30),
        (x_t3 - 35, y_l1_main - 30),
        (x_t3 - 35, y_l1_main - 23)
    ], dashed=True)
    ax.text((x_t_loop - 20 + x_t3 - 35)/2, y_l1_main - 24, "Vuelve a enviar", 
            color=c_orange_note, fontsize=6.8, fontweight='bold', ha='center', va='bottom', family=font_family)

    # 11. Rama "Si" del Gateway: Registro y Persistencia en MySQL
    x_col_right = 840
    y_reg = 250
    draw_task(x_col_right, y_reg, 130, 44, "Registrar matricula en\nbase de datos MySQL")
    draw_arrow((x_gw + 21, y_l2_main), (x_col_right - 65, y_reg))
    ax.text((x_gw + 21 + x_col_right - 65)/2, y_l2_main + 6, "Si", color=c_green_start, fontsize=7.2, fontweight='bold', ha='center', va='bottom')

    # 12. Asignar grado, sección y cursos
    y_asig = 175
    draw_task(x_col_right, y_asig, 130, 42, "Asignar grado, seccion\ny carga curricular")
    draw_arrow((x_col_right, y_reg - 22), (x_col_right, y_asig + 21))

    # 13. Generar constancia oficial en PDF
    y_pdf = 100
    draw_task(x_col_right, y_pdf, 130, 42, "Generar constancia\noficial en PDF")
    draw_arrow((x_col_right, y_asig - 21), (x_col_right, y_pdf + 21))

    # 14. Subida hacia Carril 1: Desde Generar PDF hasta Descargar constancia
    draw_polyline_arrow([
        (x_col_right + 65, y_pdf),
        (x_right - 35, y_pdf),
        (x_right - 35, y_l1_main + 28),
        (x_t_rec + 35, y_l1_main + 28),
        (x_t_rec + 35, y_l1_main + 23)
    ], dashed=False)

    # GUARDAR EN DISCO
    os.makedirs('output', exist_ok=True)
    out_path = 'output/figura2_bpmn_to_be.png'
    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    plt.savefig(out_path, dpi=300, bbox_inches='tight', pad_inches=0.04)
    plt.close()
    print(f"[OK] Diagrama maestro BPMN To-Be generado: {out_path}")

    # Copiar a carpeta de artefactos
    art_dir = r"C:/Users/pc/.gemini/antigravity/brain/0dbeafb4-c871-4eeb-aa52-8c0ca007add8"
    if os.path.exists(art_dir):
        shutil.copyfile(out_path, os.path.join(art_dir, "figura2_bpmn_to_be.png"))
        print("[OK] Copiado a la carpeta de artefactos de antigravity.")

if __name__ == '__main__':
    generate_figure2()
