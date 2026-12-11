# Decisiones técnicas

- Arquitectura hexagonal en backend/src (confirmar con el tutor).
- Frontend aparte en React + TypeScript (PWA).
- PostgreSQL con EF Core.
- Autenticación: JWT propio (HS256, 1 hora, sin refresh tokens). Contraseñas con PasswordHasher de
  ASP.NET Core (PBKDF2 con sal). El login responde siempre "Credenciales incorrectas", exista o no el correo.
- Dónde se guarda el token en el navegador: `localStorage` si la persona marca "Recordarme"; si no,
  `sessionStorage` (se borra al cerrar la pestaña). No usamos solo memoria porque se perdería al recargar
  la página. Alternativa descartada: cookie HttpOnly (más segura frente a XSS, pero exige CORS con
  credenciales y protección CSRF, demasiado para el plazo). Riesgo aceptado: un XSS podría leer el token;
  se mitiga con caducidad corta y sin `dangerouslySetInnerHTML` en el frontend.
- La clave del JWT y la cadena de conexión solo salen de variables de entorno o user-secrets.
- Monorepo: backend y frontend viven en un mismo repositorio pero son dos aplicaciones independientes que
  se despliegan por separado y solo se hablan por HTTP. Alternativa descartada: dos repositorios (duplica
  PRs, CI e historial).
- Mapa (issue #2): React Leaflet. Radar de NOAA nowCOAST (WMS `conus_base_reflectivity_mosaic`, mosaico MRMS); el frontend lo consume directo porque el servicio tiene CORS abierto y `AccessConstraints: NONE`. Solo cubre EE. UU. continental. RainViewer descartado (uso personal/educativo).
- Viento del mapa: `GET /api/mapa/viento`, una sola petición a Open-Meteo con varias coordenadas (gratis solo para uso no comercial). La cuadrícula cae en múltiplos de un paso fijo (0.05°…90°) para reutilizar la caché de 10 min por punto al desplazar el mapa.
- Mapa base: mosaicos públicos de OpenStreetMap, válidos para la demo; para producción hay que cambiar a un proveedor con plan propio.
- Viento como partículas animadas (canvas) en vez de flechas, a pedido del desarrollador. La issue #2 lo tenía como "fuera de alcance": queda como cambio de alcance a validar con el Scrum Master. Optimización: el campo de velocidades se calcula una vez por movimiento del mapa (celdas de 8 px), las partículas se dibujan con un trazo por color y cuadro, se pausan al mover el mapa o con la pestaña oculta, y con "reducir movimiento" se dibujan líneas de flujo fijas.
- La vista del mapa usa container queries: el modo compacto depende del ancho del mapa, no de la pantalla.
- Lluvia fuera de EE. UU.: NOAA solo publica el radar de su red (EE. UU.); RainViewer está descartado por licencia y no se encontró un radar público y abierto para Colombia u otros países. Fuera de EE. UU. se usa la lluvia estimada por satélite NASA GPM IMERG (30 min) vía NASA GIBS: pública, sin llave, con CORS, ~10 km de detalle y 4-6 h de retraso. La fuente se elige sola según el centro del mapa y se indica en la línea de tiempo. El valor al tocar se obtiene leyendo el píxel del mosaico y buscando su color en la paleta oficial (mm/h).
- La vista del mapa no muestra la barra superior (solo la lateral) y tiene pantalla completa (API nativa; en iPhone se simula con CSS).
- Mapa repetido hacia los lados (worldCopyJump): `/api/mapa/viento` acepta longitudes de -540 a 540 (ancho máximo 360°) y consulta Open-Meteo con la longitud normalizada.
- Suavizado de lluvia: primero se probó un desenfoque CSS proporcional al zoom; se reemplazó por el dibujo en canvas descrito abajo porque dejaba la imagen borrosa.
- Detector de ciclones tropicales (cambio de alcance: la issue dejaba fuera "alertas dibujadas en el mapa"): `GET /api/mapa/ciclones` con GDACS (ONU / Comisión Europea, avisos de NHC, JTWC y otros), mundial, caché de 10 min. Se consulta siempre para avisar aunque la capa esté apagada. En desarrollo, `?fecha=` en la API (y `?fechaCiclones=` en la URL de la app) permite revisar una fecha pasada.
- Lluvia satelital con la misma calidad visual que el radar: se dibuja en canvas leyendo el valor (mm/h) de cada píxel de IMERG, suavizando los valores (no la imagen) y coloreando con la paleta del radar NOAA (mm/h → dBZ con Marshall-Palmer, Z = 200·R^1.6). Así no se ve borroso ni en cuadros a ningún zoom. Los datos siguen siendo de ~10 km y con 4-6 h de retraso: la forma es fiel a esa resolución, no al detalle de 1 km del radar.
- Se quitó el desenfoque CSS del radar NOAA: el servidor ya entrega contornos suaves (se probó `interpolations=bilinear/bicubic` de GeoServer y no mejora).
- Regla de "Conviene" en "Mejor día": un día que supera cualquier límite configurado nunca recibe `Conviene`. La comparación se hace con `CumpleLimites` en lugar de depender solo del puntaje redondeado, porque un exceso mínimo (p. ej. 0,1 °C o 1 % de lluvia) podría seguir redondeando dentro del rango verde.
- Procesamiento de fotos de perfil con `SkiaSharp` (+ `SkiaSharp.NativeAssets.Linux.NoDependencies` para funcionar en contenedores Linux/CI sin depender de fuentes del sistema): se prefirió frente a `ImageSharp` (licencia comercial dual desde v3) y frente a guardar archivos en disco (que rompería despliegues efímeros). `SKCodec` inspecciona la firma real de bytes, limita a 25 MP antes de decodificar, aplica la orientación EXIF, recorta al centro a `256×256` en WebP sin metadatos EXIF/GPS y almacena el binario en `FotosPerfil` mediante upsert atómico.
- Perfil y favoritos: cambiar el correo en `PUT /api/perfil` exige `passwordActual` (error 400 en su campo, nunca 401 para no cerrar la sesión del navegador); el límite de 10 favoritos por usuario se protege en transacción bloqueando la fila del usuario con `SELECT ... FOR UPDATE`; todas las temperaturas se almacenan y envían en °C y solo se convierten a °F en la presentación (el editor de límites solo reconvierte a °C los campos que el usuario modifica en °F).
