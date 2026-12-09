# AtmosAlert

Pronóstico, alertas oficiales y el mejor día para tu actividad. App informativa:
no detecta tornados (de momento) ni reemplaza las alertas oficiales.

## Estructura

    backend/src/AtmosAlert.Domain          entidades y reglas (sin dependencias)
    backend/src/AtmosAlert.Application     casos de uso y puertos
    backend/src/AtmosAlert.Infrastructure  adaptadores de salida (NWS, Open-Meteo, PostgreSQL)
    backend/src/AtmosAlert.Api             adaptador de entrada (HTTP)
    backend/tests/                         pruebas xUnit
    frontend/                              React + TypeScript + Vite (PWA)
    docs/                                  reuniones, decisiones, pruebas, uso de IA

Dependencias: Api -> Application e Infrastructure; Infrastructure -> Application;
Application -> Domain.

## Requisitos

.NET SDK 10, Node 22 y Docker (para PostgreSQL).

## Arrancar

Backend (http://localhost:5080/api/health):

    dotnet restore backend/AtmosAlert.slnx
    dotnet test backend/AtmosAlert.slnx
    dotnet run --project backend/src/AtmosAlert.Api

Frontend (otra terminal; muestra "API conectada"):

    cd frontend
    npm ci
    npm run dev

Base de datos (copia .env.example como .env y cambia la clave):

    docker compose up -d

La cadena de conexión va en una variable de entorno, nunca en el repositorio:

    ConnectionStrings__Default=Host=localhost;Database=atmosalert;Username=atmosalert;Password=TU_CLAVE

## Ramas

main y develop protegidas; trabajo en feature/*, con PR y 1 aprobación.

## Pendiente

- Autenticación JWT
- CRUD de perfiles y lugares favoritos
- Integración real con NWS y Open-Meteo (hoy lanzan NotImplementedException)
- Cálculo del puntaje
- Proceso en segundo plano de alertas
- Migraciones de EF Core
- Iconos PNG de la PWA (192 y 512 px) y prueba de instalación en celular
