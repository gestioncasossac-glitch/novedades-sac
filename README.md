# Novedades SAC · Gerencia Llanos

App web para registrar y gestionar las novedades de pedidos del CD Villavicencio.

- **COM**: entran sin clave (unidad → código). Desde el celular registran novedades (DT, cliente, tipo, motivo y descripción por voz), consultan su estado, editan durante 24 h y califican la respuesta con 1 a 5 estrellas.
- **SAC**: atiende las novedades **De la entrega**. **Cartera**: atiende las **De cartera**. **Admin**: ve todo y exporta CSV.
- Estados: Registrada → En revisión → Respondida → Cerrada (al calificar). Cada cambio queda en la hoja **Historial**.

## Arquitectura

| Parte | Dónde vive |
|---|---|
| Página (HTML/CSS/JS) | GitHub Pages (este repositorio) |
| Datos | Google Sheet privado + Apps Script (`apps-script/Code.gs`) |
| Reglas de negocio | `js/core.js` (el mismo motor corre en Apps Script y en el modo demo) |

> El repositorio es público: aquí **no** va ninguna base de clientes ni clave. Todo eso vive en el Google Sheet.

Sin `API_URL` en `js/config.js`, la app abre en **MODO DEMO** con datos ficticios (usuarios `sac`, `cartera`, `admin`, clave `demo`).

## Puesta en marcha (≈10 min)

1. **Base de datos**: sube `Novedades_SAC_BaseDatos.xlsx` (archivo privado, no está en el repo) a Google Drive → clic derecho → *Abrir con Hojas de cálculo de Google* → *Archivo → Guardar como Hojas de cálculo de Google*.
2. En esa hoja: **Extensiones → Apps Script**. Borra lo que haya, pega todo `apps-script/Code.gs` y guarda.
3. Selecciona la función `configurar` y pulsa **Ejecutar**. Acepta los permisos.
4. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Quién tiene acceso: *Cualquier usuario*. Copia la URL que termina en `/exec`.
5. Pega esa URL en `js/config.js` (`API_URL`) y haz commit. En 1 minuto GitHub Pages queda actualizado.

## Administración diaria (desde el Google Sheet)

- **Cambiar la clave de SAC/Cartera/Admin**: escribe la nueva en la columna `claveNueva` de la hoja *Usuarios*. Se activa la próxima vez que esa persona ingrese con ella.
- **Agregar o desactivar un COM**: hoja *COMs* (columna `activo` = SI / NO). La columna `nombre` es opcional y se muestra en la app.
- **Clientes**: hoja *Clientes* (código, nombre, unidad, COM) para el autocompletado.
- **Power BI**: conecta la hoja *Novedades* (fechas en ISO/UTC) o usa *Exportar CSV* desde el perfil Admin.

## Al actualizar el backend

`apps-script/Code.gs` = `js/core.js` + adaptador de Google Sheets. Si cambias reglas en `core.js`, vuelve a pegar `Code.gs` en Apps Script y crea una **nueva versión** de la implementación (Implementar → Gestionar implementaciones → Editar → Nueva versión), así la URL no cambia.
