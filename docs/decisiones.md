# Decisiones técnicas

- Arquitectura hexagonal en backend/src (confirmar con el tutor).
- Frontend aparte en React + TypeScript (PWA).
- PostgreSQL con EF Core.
- Mapa (issue #2): React Leaflet. Radar de NOAA nowCOAST (WMS `conus_base_reflectivity_mosaic`, mosaico MRMS); el frontend lo consume directo porque el servicio tiene CORS abierto y `AccessConstraints: NONE`. Solo cubre EE. UU. continental. RainViewer descartado (uso personal/educativo).
- Viento del mapa: `GET /api/mapa/viento`, una sola petición a Open-Meteo con varias coordenadas (gratis solo para uso no comercial). La cuadrícula cae en múltiplos de un paso fijo (0.05°…90°) para reutilizar la caché de 10 min por punto al desplazar el mapa.
- Mapa base: mosaicos públicos de OpenStreetMap, válidos para la demo; para producción hay que cambiar a un proveedor con plan propio.
- Viento como partículas animadas (canvas) en vez de flechas, a pedido del desarrollador. La issue #2 lo tenía como "fuera de alcance": queda como cambio de alcance a validar con el Scrum Master. Optimización: el campo de velocidades se calcula una vez por movimiento del mapa (celdas de 8 px), las partículas se dibujan con un trazo por color y cuadro, se pausan al mover el mapa o con la pestaña oculta, y con "reducir movimiento" se dibujan líneas de flujo fijas.
- La vista del mapa usa container queries: el modo compacto depende del ancho del mapa, no de la pantalla.
- Lluvia fuera de EE. UU.: NOAA solo publica el radar de su red (EE. UU.); RainViewer está descartado por licencia y no se encontró un radar público y abierto para Colombia u otros países. Fuera de EE. UU. se usa la lluvia estimada por satélite NASA GPM IMERG (30 min) vía NASA GIBS: pública, sin llave, con CORS, ~10 km de detalle y 4-6 h de retraso. La fuente se elige sola según el centro del mapa y se indica en la línea de tiempo. El valor al tocar se obtiene leyendo el píxel del mosaico y buscando su color en la paleta oficial (mm/h).
- La vista del mapa no muestra la barra superior (solo la lateral) y tiene pantalla completa (API nativa; en iPhone se simula con CSS).
- Mapa repetido hacia los lados (worldCopyJump): `/api/mapa/viento` acepta longitudes de -540 a 540 (ancho máximo 360°) y consulta Open-Meteo con la longitud normalizada.
- Suavizado de lluvia: desenfoque CSS proporcional al zoom sobre la capa completa (no por mosaico, para no marcar los bordes).
- Detector de ciclones tropicales (cambio de alcance: la issue dejaba fuera "alertas dibujadas en el mapa"): `GET /api/mapa/ciclones` con GDACS (ONU / Comisión Europea, avisos de NHC, JTWC y otros), mundial, caché de 10 min. Se consulta siempre para avisar aunque la capa esté apagada. En desarrollo, `?fecha=` en la API (y `?fechaCiclones=` en la URL de la app) permite revisar una fecha pasada.
