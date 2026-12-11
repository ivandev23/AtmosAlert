# Perfil, foto y lugares favoritos con límites por actividad

Fecha: 2026-12-10 · Estado: aprobado

Las decisiones marcadas con **(propuesta)** no venían en la petición: son del diseño y se pueden corregir.

## Intención

Que cada usuario gestione su perfil y sus lugares favoritos, y que "Mejor día para ir" recomiende según
los límites que esa persona fijó para ese lugar y esa actividad, no según valores genéricos.

## Objetivos

- Editar nombre visible, correo y unidad de temperatura; los cambios persisten.
- Subir, cambiar y eliminar la foto; sin foto se ven las iniciales.
- Crear, ver, editar y borrar favoritos, con un máximo de 10 por usuario.
- Definir límites por actividad en cada favorito y usarlos en "Mejor día".
- Nadie puede ver ni modificar los favoritos de otra persona.

## Fuera de alcance

- Notificaciones propias cuando se supera un límite: hoy no existe ningún proceso en segundo plano. Las
  alertas oficiales del NWS siguen igual y no dependen de los límites.
- Idioma: la app solo está en español, así que no se añade un selector sin efecto **(propuesta)**.
- Viento en mph, cambio o recuperación de contraseña, verificación del correo y borrado de cuenta.
- Evaluar por horas: "Mejor día" sigue usando la mínima y la máxima del día completo.

## Qué sería un fracaso

- Que un día que supera un límite aparezca como "Conviene".
- Que la respuesta de la API permita saber si existe un favorito ajeno.
- Que falle el clima de un favorito y con él toda la lista.

## Enfoques considerados

- **A. Todo en PostgreSQL, límites propios de cada favorito (elegido por el usuario).** Cumple "cada
  favorito admite límites por actividad", no necesita servicios nuevos y el borrado en cascada limpia todo.
  A cambio, la base guarda imágenes (unos 20 KB por usuario) y el servidor necesita una librería de imágenes.
- **B. Límites por usuario (`PerfilesActividad`) y foto en disco.** Menos que rellenar, pero los límites no
  serían de cada favorito y las fotos se perderían al redesplegar sin un volumen persistente.
- Descartados: límites en JSON (la base no los valida) y almacenamiento tipo S3 (demasiada infraestructura).

## Regla de recomendación

Decisión del usuario: un día que supera cualquier límite llega como máximo a "Con precaución".

`ResultadoPuntaje` añade `CumpleLimites`. El puntaje y sus pesos no cambian. La clasificación, en orden:

1. Alerta vigente o puntaje menor que 50: `NoConviene`.
2. Supera algún límite: `ConPrecaucion`.
3. Cumple todos: `Conviene`.

Consecuencias:

- Dentro de todos los límites el puntaje siempre es 100, así que **"Conviene" pasa a significar "cumple
  todo"**. Un día de 95 puntos sale "Con precaución". El umbral de 70 desaparece.
- La temperatura usa los extremos del día: una madrugada fría por debajo de la mínima basta para la precaución.
- Se aplica también a los límites genéricos, incluida la página pública **(propuesta)**.

`MejorFecha` elige entre los días que no son `NoConviene`: primero los que cumplen todo, luego mayor puntaje
y por último la fecha más próxima.

## Actividades

El enum `Actividad` conserva las cuatro actuales y suma ciclismo, playa y senderismo. Los valores por
defecto nuevos son **(propuesta)**:

| Actividad | Lluvia máx. % | Viento máx. km/h | Temp. mín. °C | Temp. máx. °C | UV máx. |
|---|---|---|---|---|---|
| Correr | 30 | 25 | 8 | 24 | 6 |
| Moto | 20 | 30 | 10 | 30 | 8 |
| Picnic | 15 | 20 | 16 | 30 | 7 |
| Viaje | 40 | 40 | 0 | 35 | 9 |
| Ciclismo (nueva) | 25 | 25 | 8 | 28 | 7 |
| Playa (nueva) | 15 | 25 | 22 | 34 | 9 |
| Senderismo (nueva) | 25 | 30 | 5 | 26 | 7 |

`GET /api/actividades` (público) devuelve estos valores, para no duplicarlos en el frontend **(propuesta)**.

## Datos

- **Usuarios**: añade `Nombre` (opcional, 60) y `UnidadTemperatura` (`C` o `F`, por defecto `C`).
- **FotosPerfil**: `UsuarioId` (clave primaria y foránea, cascada), `Contenido` (bytea), `ActualizadaEn`.
  Va aparte para no cargar la imagen en cada lectura del usuario.
- **LugaresFavoritos** (ya existe): `Nombre` pasa a 80 caracteres; añade `CreadoEn`, clave foránea a
  `Usuarios` con cascada e índice por `UsuarioId`.
- **LimitesFavorito**: clave (`LugarFavoritoId`, `Actividad`), los cinco umbrales y cascada desde el
  favorito. La actividad se guarda como texto.

Todo va en una sola migración. Las temperaturas se guardan siempre en °C. `PerfilesActividad` y
`Consultas`, que hoy no usa nadie, no se tocan.

## API

Todo exige token salvo `GET /api/actividades`. El usuario sale siempre del `sub` del token, nunca de la petición.

| Método y ruta | Comportamiento |
|---|---|
| `GET /api/perfil` | Nombre, correo, unidad y versión de la foto (nula si no hay) |
| `PUT /api/perfil` | 200 · 400 validación · 409 correo en uso |
| `GET /api/perfil/foto` | Imagen WebP · 404 si no hay. **Añadido a la lista original**: hace falta para mostrarla |
| `POST /api/perfil/foto` | `multipart/form-data`, campo `foto`; crea o reemplaza |
| `DELETE /api/perfil/foto` | 204, también si no había |
| `GET /api/favoritos` | Lista con límites, y el máximo permitido |
| `POST /api/favoritos` | 201 · 400 · 409 al llegar al máximo |
| `GET/PUT/DELETE /api/favoritos/{id}` | 404 si no existe **o es de otra persona** |
| `GET /api/favoritos/{id}/mejor-dia?actividad=` | Como `/api/mejor-dia`, con los límites guardados |

- **Cambio de correo:** exige `passwordActual` **(propuesta)**. Si es incorrecta responde 400 en ese campo
  y no 401, porque el frontend interpreta un 401 como sesión vencida. El token sigue valiendo.
- **`PUT` de favorito:** reemplaza nombre, coordenadas y el conjunto completo de actividades.
- **Máximo de favoritos:** `Favoritos:MaximoPorUsuario`, por defecto 10. Se cuenta e inserta en una
  transacción que bloquea la fila del usuario, para que dos altas simultáneas no lo superen.
- **Mejor día público:** `/api/mejor-dia` conserva sus parámetros. Ambas rutas aceptan `unidad=c|f`
  (por defecto `c`), porque el texto del motivo lleva temperaturas y lo redacta el servidor.

### Validación

- Nombre: hasta 60 caracteres; vacío equivale a sin nombre. Correo: las reglas del registro.
- Favorito: nombre de 1 a 80 caracteres, latitud y longitud en rango, al menos una actividad y sin repetir.
- Umbrales: lluvia 0–100 %, viento 0–150 km/h, temperatura −40–55 °C con mínima menor que máxima, UV 0–15.

Los errores usan el `ValidationProblemDetails` actual, por campo y en español.

### Foto

1. El navegador comprueba formato y 2 MB sobre el archivo original, deja encuadrar un cuadrado y envía 256×256.
2. El servidor no se fía de eso: limita el tamaño, identifica JPG, PNG o WebP por su contenido (no por la
   extensión) y rechaza más de 25 megapíxeles antes de decodificar.
3. Recorta al centro, redimensiona a 256×256 y recodifica en WebP. Así se eliminan metadatos como el GPS.

Librería: SkiaSharp (licencia MIT), detrás de un puerto `IProcesadorImagen`. Se descarta ImageSharp por
las condiciones de su licencia.

## Frontend

Dos vistas nuevas en `AppShell`: **Favoritos** en la navegación y **Perfil** en el botón que hoy no hace nada.

```
Perfil                              Favoritos (3 de 10)        [+ Agregar]
+------+  [Cambiar foto]            +----------------------------------+
|  AR  |  [Eliminar]                | Parque Simón Bolívar   16° Nublado|
+------+                            | Correr · Ciclismo                 |
Nombre   [____________]             | [Ver mejor día] [Editar] [Borrar] |
Correo   [____________]             +----------------------------------+
Contraseña actual (si cambia
el correo) [__________]             Editar favorito
Temperatura  (•) °C  ( ) °F         Nombre [______]  Lugar [buscar] [mi ubicación]
                [Guardar]           [x] Correr   Lluvia 30%  Viento 25  8°–24°  UV 6
                                    [ ] Playa              [Restablecer valores]
```

- **Avatar:** un componente único para perfil y barra superior. Iniciales del nombre o, si falta, del correo.
  La foto se descarga con el token, porque una etiqueta de imagen no puede enviarlo.
- **Sesión:** al guardar el perfil se actualizan el contexto y la copia guardada en el navegador.
- **Alta de favorito:** reutiliza `BuscadorLugares` y `useGeolocalizacion`. Al editar, las coordenadas
  también se pueden escribir a mano.
- **Clima de cada favorito:** cada tarjeta pide el pronóstico que ya existe y maneja su propio error.
- **Máximo alcanzado:** "Agregar" se desactiva y se explica el motivo.
- **Borrado:** diálogo con el nombre del lugar, foco inicial en "Cancelar" y cierre con Escape.
- **Mejor día:** selector "Lugar actual" o un favorito. Con un favorito solo se ven sus actividades. Al
  guardar límites se vuelve a consultar.
- **°F:** afecta a `Hero`, `TemperatureChart`, las tarjetas de favoritos y el editor de límites,
  que convierte a °C al guardar. Sin sesión se usa °C.

## Pruebas

- **Unitarias (xUnit):** clasificación con cada límite superado, puntaje alto con límite superado, elección
  de la mejor fecha, validaciones, límites por defecto y procesado de fotos (formato falso, tamaño,
  megapíxeles, salida 256×256).
- **Integración:** `WebApplicationFactory` con PostgreSQL real mediante Testcontainers, aplicando la
  migración. Cubre todos los endpoints, el acceso de otro usuario (404 en `GET`, `PUT`, `DELETE` y
  mejor día), el correo duplicado, el máximo con altas simultáneas y las cascadas. El clima se simula.
- **Frontend (Vitest):** iniciales, conversión de unidades, formularios, errores, borrado y selector.

`dotnet test` pasará a necesitar Docker encendido, que el README ya pide para la base **(propuesta)**.

## Entrega

La rama `feature/badges-ilustraciones` tiene cambios sin commit en los archivos de "Mejor día" que esta
función también modifica. Se cierran primero y después se crea `feature/perfil-favoritos` desde ahí. Nadie
hace commit de esos cambios sin la confirmación del usuario.

Al terminar se actualizan `README.md` y `docs/decisiones.md`.

## A criterio de quien implemente

Nombres de clases y componentes, estilos dentro del sistema visual actual, textos menores y el control
concreto para encuadrar la foto.
