# Decisiones técnicas

- Arquitectura hexagonal en backend/src (confirmar con el tutor).
- Frontend aparte en React + TypeScript (PWA).
- PostgreSQL con EF Core.
- Mapa (issue #2): React Leaflet. Radar de NOAA nowCOAST (WMS `conus_base_reflectivity_mosaic`, mosaico MRMS); el frontend lo consume directo porque el servicio tiene CORS abierto y `AccessConstraints: NONE`. Solo cubre EE. UU. continental. RainViewer descartado (uso personal/educativo).
- Viento del mapa: `GET /api/mapa/viento`, una sola petición a Open-Meteo con varias coordenadas (gratis solo para uso no comercial). La cuadrícula cae en múltiplos de un paso fijo (0.05°…90°) para reutilizar la caché de 10 min por punto al desplazar el mapa.
- Mapa base: mosaicos públicos de OpenStreetMap, válidos para la demo; para producción hay que cambiar a un proveedor con plan propio.
- Viento como partículas animadas (canvas) en vez de flechas, a pedido del desarrollador. La issue #2 lo tenía como "fuera de alcance": queda como cambio de alcance a validar con el Scrum Master. Optimización: el campo de velocidades se calcula una vez por movimiento del mapa (celdas de 8 px), las partículas se dibujan con un trazo por color y cuadro, se pausan al mover el mapa o con la pestaña oculta, y con "reducir movimiento" se dibujan líneas de flujo fijas.
- La vista del mapa usa container queries: el modo compacto depende del ancho del mapa, no de la pantalla.
