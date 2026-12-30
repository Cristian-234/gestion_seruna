# Asistente virtual del aula virtual

Asistente conversacional integrado en todas las pantallas del Sistema Integrado de Gestión
de **Excelencia Seruna**. Se muestra como un botón flotante con la mascota institucional y
abre una ventana de chat que:

- Responde consultas sobre el colegio y la academia: niveles, matrícula, ciclos, horarios,
  sedes, contacto, equipo docente, etc.
- Orienta en el uso de la plataforma: dónde ver notas, asistencia, tareas, avisos y horario,
  cómo solicitar permisos y cómo recuperar la contraseña.
- **Adapta las respuestas al rol** del usuario que inició sesión (estudiante, docente o
  administrador) y ofrece un botón para ir directamente a la sección correspondiente.
- Deriva a WhatsApp las consultas que no puede resolver.

El asistente funciona íntegramente en el navegador: **no usa la base de datos ni modifica el
inicio de sesión ni ninguna API existente**.

## Archivos

| Archivo | Descripción |
|---|---|
| `src/components/asistente/AsistenteSeruna.tsx` | Componente de la interfaz (botón flotante y ventana de chat) |
| `src/components/asistente/AsistenteSeruna.module.css` | Animaciones de la mascota y del chat |
| `src/lib/asistente/motor.ts` | Clasificación de consultas (TF-IDF y similitud de coseno) |
| `src/lib/asistente/base-aula.ts` | Preguntas sobre el uso de la plataforma, rutas por rol y sugerencias |
| `src/lib/asistente/base-conocimiento.json` | Preguntas y respuestas institucionales |
| `src/lib/asistente/datos-colegio.json` | Información institucional usada en las respuestas |
| `public/asistente/` | Imágenes de la mascota (avatar y saludo) |
| `src/app/layout.tsx` | Se agregó `<AsistenteSeruna />` para mostrarlo en todas las páginas |

## Funcionamiento

1. **Normalización** de la consulta: minúsculas, sin tildes, sin signos ni palabras vacías.
2. **Vectorización TF-IDF** a nivel de palabras y de fragmentos de 3 a 5 letras, lo que
   permite reconocer consultas con errores de escritura.
3. **Similitud de coseno** con todos los patrones de la base de conocimiento, reforzada con
   palabras clave por tema.
4. Si la similitud supera el umbral de confianza (0.30) responde; si no, deriva a WhatsApp.

Es el mismo método del asistente del portal informativo, por lo que ambos responden igual.
En la evaluación con 91 consultas institucionales y 18 consultas sobre el uso de la
plataforma, el asistente identificó correctamente la intención en el 100 % de los casos.

## Mantenimiento

- **Actualizar información institucional** (horarios, ciclos, contactos, etc.): editar
  `src/lib/asistente/datos-colegio.json`.
- **Agregar una pregunta institucional:** añadir patrones o una nueva intención en
  `src/lib/asistente/base-conocimiento.json`.
- **Agregar una pregunta sobre la plataforma:** añadir una intención en
  `src/lib/asistente/base-aula.ts`, con su respuesta y su botón para cada rol.
- **Ocultar el asistente en una página:** agregar la ruta en `RUTAS_OCULTAS` dentro de
  `AsistenteSeruna.tsx`.

## Próxima etapa

El diseño permite incorporar **respuestas personalizadas** con datos del usuario
("¿cuál es mi promedio?", "¿cuántas faltas tengo este mes?"). Para ello se propone:

1. Crear un endpoint protegido, por ejemplo `GET /api/asistente/resumen`, que devuelva solo
   los datos del usuario autenticado (promedios, asistencia, próximas tareas).
2. Agregar intenciones personales en `base-aula.ts` que, al detectarse, consulten ese endpoint.

Esta etapa debe coordinarse con el equipo de backend para respetar los permisos por rol.
