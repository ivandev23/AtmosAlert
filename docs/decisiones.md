# Decisiones técnicas

- Arquitectura hexagonal en backend/src (confirmar con el tutor).
- Frontend aparte en React + TypeScript (PWA).
- PostgreSQL con EF Core.
- Mapa (issue #2): React Leaflet. Radar de NOAA nowCOAST (WMS `conus_base_reflectivity_mosaic`, mosaico MRMS); el frontend lo consume directo porque el servicio tiene CORS abierto y `AccessConstraints: NONE`. Solo cubre EE. UU. continental. RainViewer descartado (uso personal/educativo).
- Viento del mapa: `GET /api/mapa/viento`, una sola petición a Open-Meteo con varias coordenadas (gratis solo para uso no comercial). La cuadrícula cae en múltiplos de un paso fijo (0.05°…90°) para reutilizar la caché de 10 min por punto al desplazar el mapa.
- Mapa base: mosaicos públicos de OpenStreetMap, válidos para la demo; para producción hay que cambiar a un proveedor con plan propio.
