# -*- coding: utf-8 -*-
"""
Generador Maestro de la Figura 3: Diagrama de Arquitectura en Capas de la Solución Tecnológica
Colegio y Academia Excelencia Seruna (Juliaca)
Estilo visual académico, limpio y profesional (BPMN / C4 Container style) a 300 DPI.
"""

import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, Circle, Polygon
import os
import shutil

def generate_figure3():
    # Canvas amplio y proporcionado (1100 x 860 px base a 300 DPI)
    fig, ax = plt.subplots(figsize=(11.0, 8.6), dpi=300)
    ax.set_xlim(0, 1100)
    ax.set_ylim(0, 860)
    ax.axis('off')

    font_family = 'sans-serif'

    # Paleta de Colores
    c_top_bar = '#2b2b2b'
    c_granate = '#721828'
    c_dorado = '#D4AF37'
    c_border = '#334155'
    c_card_border = '#94a3b8'

    # Fondos y acentos por capa
    c_layer1_bg = '#F8FAFC' # Clientes
    c_layer1_accent = '#475569'

    c_layer2_bg = '#FDF2F4' # Presentación Next.js (tono granate claro)
    c_layer2_accent = '#721828'

    c_layer3_bg = '#FFFBEB' # Seguridad / Middleware (tono dorado claro)
    c_layer3_accent = '#B45309'

    c_layer4_bg = '#EFF6FF' # Lógica Negocio (tono azul)
    c_layer4_accent = '#1D4ED8'

    c_layer5_bg = '#ECFDF5' # Base de Datos (tono verde esmeralda)
    c_layer5_accent = '#047857'

    c_infra_bg = '#F1F5F9' # Infraestructura
    c_infra_accent = '#334155'

    # 1. BARRA SUPERIOR INSTITUCIONAL
    bar_h = 32
    bar_y = 860 - bar_h - 10
    bar_rect = patches.Rectangle((20, bar_y), 1060, bar_h, 
                                 facecolor=c_top_bar, edgecolor='#1e293b', linewidth=1.2)
    ax.add_patch(bar_rect)
    ax.text(20 + 1060/2, bar_y + bar_h/2 - 0.5, 
            "Diagrama de Arquitectura en Capas de la Solucion Tecnologica (ERP) — Colegio y Academia Excelencia Seruna", 
            color='#ffffff', fontsize=10.0, fontweight='bold', ha='center', va='center', family=font_family)

    # Helper para dibujar una Capa Arquitectural
    def draw_layer_container(x, y, w, h, bg_color, accent_color, layer_title, subtitle=None):
        # Fondo contenedor
        rect = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=6",
                              facecolor=bg_color, edgecolor=accent_color, linewidth=1.3, zorder=1)
        ax.add_patch(rect)
        # Cabecera / Etiqueta de la capa
        tag_h = 22
        tag_w = len(layer_title) * 7.5 + 24
        tag_rect = FancyBboxPatch((x + 12, y + h - tag_h + 3), tag_w, tag_h, 
                                  boxstyle="round,pad=0,rounding_size=4",
                                  facecolor=accent_color, edgecolor=accent_color, linewidth=1.0, zorder=2)
        ax.add_patch(tag_rect)
        ax.text(x + 12 + tag_w/2, y + h - tag_h/2 + 2.5, layer_title, 
                color='#ffffff', fontsize=7.8, fontweight='bold', ha='center', va='center', family=font_family, zorder=3)
        if subtitle:
            ax.text(x + 22 + tag_w, y + h - tag_h/2 + 2, subtitle,
                    color=accent_color, fontsize=7.2, fontweight='bold', ha='left', va='center', family=font_family, zorder=3)

    # Helper para dibujar tarjetas / módulos internos
    def draw_card(cx, cy, w, h, title, desc_lines, border_color='#94a3b8', bg='#ffffff'):
        box = FancyBboxPatch((cx - w/2, cy - h/2), w, h,
                             boxstyle="round,pad=0,rounding_size=5",
                             facecolor=bg, edgecolor=border_color, linewidth=1.0, zorder=3)
        ax.add_patch(box)
        # Título
        ax.text(cx, cy + h/2 - 13, title, color='#0f172a', fontsize=7.5, fontweight='bold',
                ha='center', va='center', family=font_family, zorder=4)
        # Línea divisoria muy suave
        ax.plot([cx - w/2 + 8, cx + w/2 - 8], [cy + h/2 - 22, cy + h/2 - 22], color='#e2e8f0', lw=0.8, zorder=4)
        # Descripción
        desc_text = "\n".join(desc_lines)
        ax.text(cx, cy - 8, desc_text, color='#475569', fontsize=6.5, fontweight='normal',
                ha='center', va='center', family=font_family, linespacing=1.2, zorder=4)

    # Helper para flechas de comunicación entre capas
    def draw_flow_arrow(x, y_start, y_end, label):
        ax.annotate('', xy=(x, y_end), xytext=(x, y_start),
                    arrowprops=dict(arrowstyle="-|>", lw=1.2, color='#334155', mutation_scale=9.0),
                    zorder=5)
        # Etiqueta en caja pequeña
        ax.text(x + 10, (y_start + y_end)/2, label, 
                color='#1e293b', fontsize=6.8, fontweight='bold', ha='left', va='center',
                family=font_family, zorder=6,
                bbox=dict(boxstyle="round,pad=0.2", facecolor='#ffffff', edgecolor='#cbd5e1', lw=0.8))

    # =========================================================================
    # CAPA 1: DISPOSITIVOS Y CANALES DE CLIENTE (Y: 710 a 805, H: 95)
    # =========================================================================
    l1_y = 710
    l1_h = 95
    draw_layer_container(20, l1_y, 1060, l1_h, c_layer1_bg, c_layer1_accent, 
                         "1. CAPA DE CLIENTES Y CANALES DE ACCESO", "Navegadores Web Multiplataforma (PC, Laptops, Tablets, Smartphones)")
    
    # 3 Tarjetas de usuarios / canales
    w_card_l1 = 320
    draw_card(20 + 180, l1_y + 40, w_card_l1, 56, 
              "Portal Publico y Postulantes", 
              ["Acceso a Landing Page institucional,", "catalogo de ciclos y matricula en linea."], border_color=c_layer1_accent)
    draw_card(20 + 530, l1_y + 40, w_card_l1, 56, 
              "Portal Docente", 
              ["Gestion de asignaturas, control de", "asistencia diaria y registro de evaluaciones."], border_color=c_layer1_accent)
    draw_card(20 + 880, l1_y + 40, w_card_l1, 56, 
              "Panel Administrativo y Direccion", 
              ["Gestion global, apertura de periodos,", "aprobacion de matriculas y emision de actas."], border_color=c_layer1_accent)

    # Flecha Capa 1 -> Capa 2
    draw_flow_arrow(550, l1_y, l1_y - 25, "Protocolo HTTPS / TLS 1.3 (Peticiones Web)")

    # =========================================================================
    # CAPA 2: PRESENTACIÓN - NEXT.JS 15 APP ROUTER (Y: 550 a 685, H: 135)
    # =========================================================================
    l2_y = 550
    l2_h = 135
    draw_layer_container(20, l2_y, 1060, l2_h, c_layer2_bg, c_layer2_accent, 
                         "2. CAPA DE PRESENTACION (FRONTEND)", "Next.js 15 App Router | React 18 | TypeScript | Tailwind CSS")

    # 4 Tarjetas de componentes Frontend
    w_card_l2 = 240
    draw_card(20 + 140, l2_y + 55, w_card_l2, 80, 
              "React Server Components (RSC)", 
              ["Renderizado del lado del servidor (SSR)", "para vistas estaticas y administrativas.", "Optimizacion de velocidad y SEO."], 
              border_color=c_layer2_accent)
    draw_card(20 + 400, l2_y + 55, w_card_l2, 80, 
              "Client Components Interactivos", 
              ["Formularios dinamicos de admision,", "filtros de busqueda y tablas reactivas.", "Validacion de entradas en tiempo real."], 
              border_color=c_layer2_accent)
    draw_card(20 + 660, l2_y + 55, w_card_l2, 80, 
              "Identidad Visual Institucional", 
              ["Tailwind CSS con paleta institucional:", "Granate (#721828) y Dorado (#D4AF37).", "Diseno responsivo adaptativo (Mobile-First)."], 
              border_color=c_layer2_accent)
    draw_card(20 + 920, l2_y + 55, w_card_l2, 80, 
              "Motor de Documentos en PDF", 
              ["Renderizado vectorial en el cliente/servidor", "para la Ficha Oficial de Matricula,", "constancias escolares y boletas de notas."], 
              border_color=c_layer2_accent)

    # Flecha Capa 2 -> Capa 3
    draw_flow_arrow(550, l2_y, l2_y - 25, "Peticiones a Rutas Protegidas / Server Actions")

    # =========================================================================
    # CAPA 3: SEGURIDAD, AUTENTICACIÓN Y MIDDLEWARE (Y: 410 a 525, H: 115)
    # =========================================================================
    l3_y = 410
    l3_h = 115
    draw_layer_container(20, l3_y, 1060, l3_h, c_layer3_bg, c_layer3_accent, 
                         "3. CAPA DE SEGURIDAD Y CONTROL DE ACCESO", "Next.js Middleware | Control Basado en Roles (RBAC) | Cifrado Seguro")

    # 3 Tarjetas de Seguridad
    w_card_l3 = 320
    draw_card(20 + 180, l3_y + 48, w_card_l3, 70, 
              "Next.js Middleware Perimetral", 
              ["Interceptacion automatica de peticiones,", "verificacion de tokens de sesion activos", "y prevencion de accesos no autorizados."], 
              border_color=c_layer3_accent)
    draw_card(20 + 530, l3_y + 48, w_card_l3, 70, 
              "Matriz de Permisos RBAC", 
              ["Asignacion de privilegios segregados:", "Administrador (Total) | Docente (Lectivo)", "| Estudiante/Apoderado (Consulta)."], 
              border_color=c_layer3_accent)
    draw_card(20 + 880, l3_y + 48, w_card_l3, 70, 
              "Cifrado y Proteccion OWASP Top 10", 
              ["Hash seguro de credenciales con Bcrypt,", "consultas SQL preparadas parametrizadas", "y mitigacion estricta de XSS y CSRF."], 
              border_color=c_layer3_accent)

    # Flecha Capa 3 -> Capa 4
    draw_flow_arrow(550, l3_y, l3_y - 25, "Ejecucion de Logica del Negocio Validada")

    # =========================================================================
    # CAPA 4: LÓGICA DE NEGOCIO Y SERVICIOS (API BACKEND) (Y: 250 a 385, H: 135)
    # =========================================================================
    l4_y = 250
    l4_h = 135
    draw_layer_container(20, l4_y, 1060, l4_h, c_layer4_bg, c_layer4_accent, 
                         "4. CAPA DE LOGICA DE NEGOCIO Y SERVICIOS (BACKEND)", "Next.js API Routes | Controladores Transaccionales | Reglas Escolares")

    # 4 Tarjetas de Servicios de Negocio
    w_card_l4 = 240
    draw_card(20 + 140, l4_y + 55, w_card_l4, 80, 
              "Servicio de Matricula y Admision", 
              ["Control de vacantes por grado y seccion,", "verificacion de estado de requisitos", "y formalizacion de registro de estudiantes."], 
              border_color=c_layer4_accent)
    draw_card(20 + 400, l4_y + 55, w_card_l4, 80, 
              "Servicio de Asignacion Academica", 
              ["Vinculacion curricular docente-curso,", "administracion de planes de estudio", "y distribucion de secciones A, B, C."], 
              border_color=c_layer4_accent)
    draw_card(20 + 660, l4_y + 55, w_card_l4, 80, 
              "Servicio de Asistencia y Notas", 
              ["Registro de asistencia diaria por aula,", "calculo de promedios ponderados", "y consolidado de notas por periodos."], 
              border_color=c_layer4_accent)
    draw_card(20 + 920, l4_y + 55, w_card_l4, 80, 
              "Servicio de Usuarios y Auditoria", 
              ["Administracion de cuentas institucionales,", "registro de logs de transacciones", "y trazabilidad de cambios en el sistema."], 
              border_color=c_layer4_accent)

    # Flecha Capa 4 -> Capa 5
    draw_flow_arrow(550, l4_y, l4_y - 25, "Pool de Conexiones TCP / Consultas SQL Preparadas (ACID)")

    # =========================================================================
    # CAPA 5: PERSISTENCIA Y BASE DE DATOS (Y: 110 a 225, H: 115)
    # =========================================================================
    l5_y = 110
    l5_h = 115
    draw_layer_container(20, l5_y, 1060, l5_h, c_layer5_bg, c_layer5_accent, 
                         "5. CAPA DE PERSISTENCIA Y DATOS (DATABASE)", "Motor Relacional MySQL Server 8.x | Modelo Normalizado 3NF")

    # 3 Tarjetas de Datos
    w_card_l5 = 320
    draw_card(20 + 180, l5_y + 48, w_card_l5, 70, 
              "Tablas del Nucleo de Usuarios", 
              ["`usuarios`, `roles`, `permisos`,", "`docentes`, `apoderados`,", "con restricciones de integridad referencial."], 
              border_color=c_layer5_accent)
    draw_card(20 + 530, l5_y + 48, w_card_l5, 70, 
              "Tablas del Nucleo Academico", 
              ["`estudiantes`, `periodos`, `grados`,", "`secciones`, `cursos`, `matriculas`,", "indices B-Tree para consultas rapidas."], 
              border_color=c_layer5_accent)
    draw_card(20 + 880, l5_y + 48, w_card_l5, 70, 
              "Tablas de Operaciones Diarias", 
              ["`asignaciones_docentes`, `asistencias`,", "`evaluaciones`, `calificaciones`,", "transacciones atomicas e integridad ACID."], 
              border_color=c_layer5_accent)

    # =========================================================================
    # CAPA INFERIOR: INFRAESTRUCTURA CLOUD Y SERVIDOR (Y: 20 a 85, H: 65)
    # =========================================================================
    inf_y = 20
    inf_h = 65
    draw_layer_container(20, inf_y, 1060, inf_h, c_infra_bg, c_infra_accent, 
                         "INFRAESTRUCTURA DE DESPLIEGUE EN LA NUBE", "Entorno de Produccion Cloud VPS")
    
    # Detalle en fila de la infraestructura
    infra_text = (
        "Servidor Cloud VPS (Linux Ubuntu 22.04 LTS, 4 vCPU, 8 GB RAM)  |  "
        "Panel FastPanel  |  "
        "Proxy Inverso Nginx  |  "
        "Node.js Runtime v20.x  |  "
        "Certificado SSL Let's Encrypt (HTTPS)"
    )
    ax.text(20 + 1060/2, inf_y + 24, infra_text,
            color='#1e293b', fontsize=7.6, fontweight='bold', ha='center', va='center', family=font_family)

    # GUARDAR IMAGEN EN ALTA RESOLUCIÓN
    os.makedirs('output', exist_ok=True)
    out_path = 'output/figura3_arquitectura_en_capas.png'
    plt.subplots_adjust(left=0, right=1, top=1, bottom=0)
    plt.savefig(out_path, dpi=300, bbox_inches='tight', pad_inches=0.04)
    plt.close()
    print(f"[OK] Diagrama de Arquitectura generado: {out_path}")

    # Copiar a carpeta de artefactos
    art_dir = r"C:/Users/pc/.gemini/antigravity/brain/0dbeafb4-c871-4eeb-aa52-8c0ca007add8"
    if os.path.exists(art_dir):
        shutil.copyfile(out_path, os.path.join(art_dir, "figura3_arquitectura_en_capas.png"))
        print("[OK] Copiado a carpeta de artefactos.")

if __name__ == '__main__':
    generate_figure3()
