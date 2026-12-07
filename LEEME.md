# Raíz Nutrición conectada a una base SQL

## Qué hay en esta carpeta
- `clinica.html`: tu página, ya conectada al servidor (sin localStorage).
- `server.py`: el servidor. Guarda en SQLite y aplica los permisos por rol.
- `schema.sql`: las tablas.
- `store-api.js`: la capa de datos que ya está pegada dentro de `clinica.html` (queda como referencia).

## Encenderlo
1. Poné los 4 archivos en la misma carpeta.
2. Abrí una terminal en esa carpeta y corré: `python server.py`
3. Abrí en el navegador: **http://localhost:8765**
   (La página la sirve el propio servidor. No abras `clinica.html` con doble clic.)

Cuentas de ejemplo (clave `demo123`): `sofia@demo.com` y `tomas@demo.com` (pacientes),
`lucia@demo.com`, `martin@demo.com`, `carolina@demo.com` (profesionales), `recepcion@demo.com`.

Los datos quedan en `clinica.db`. Para volver a empezar de cero: apagar el servidor, borrar `clinica.db` y encenderlo de nuevo.

## Qué cambió respecto de tu HTML
- Login real contra el servidor (las claves ya no viajan en la página).
- Los horarios ocupados salen del servidor; la base impide reservas dobles.
- El Nro. de HC y la clave inicial de un paciente nuevo los genera el servidor.
- Se quitaron "Restablecer datos" y "Cargar 300 pacientes de prueba".

## Qué todavía NO está hecho
- Padrón: recepción descarga todos los pacientes al ingresar. Para miles de pacientes hay que pasar la búsqueda al servidor (`/api/pacientes` ya existe).
- Pasar de SQLite a PostgreSQL, HTTPS, dominio, copias de seguridad automáticas.
- Sesiones con vencimiento, límite de intentos de login y recuperación de clave por mail.
- Imágenes de boletas en almacenamiento de archivos (hoy van dentro de la base).
- Registro de quién vio o cambió cada ficha y revisión legal de datos de salud (Ley 25.326).
- Revisión de seguridad por alguien con experiencia antes de cargar pacientes reales.
