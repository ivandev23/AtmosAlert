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

## Configuración secreta (nunca en el repositorio)

La API lee dos secretos de la configuración: la cadena de conexión y la clave del JWT
(mínimo 32 caracteres). Sin `Jwt__Key` la API no arranca y lo dice en el error.

Opción A, variables de entorno (PowerShell):

    $env:ConnectionStrings__Default = "Host=localhost;Database=atmosalert;Username=atmosalert;Password=TU_CLAVE"
    $env:Jwt__Key = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))

Opción B, user-secrets (se guardan fuera del repo, solo en tu máquina):

    cd backend/src/AtmosAlert.Api
    dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Database=atmosalert;Username=atmosalert;Password=TU_CLAVE"
    dotnet user-secrets set "Jwt:Key" "una-clave-larga-y-aleatoria-de-al-menos-32-caracteres"

## Migraciones de EF Core

Una sola vez: `dotnet tool install --global dotnet-ef`. Desde la carpeta `backend/`:

    # crear una migración nueva (no necesita la base encendida)
    dotnet ef migrations add NombreDeLaMigracion -p src/AtmosAlert.Infrastructure -s src/AtmosAlert.Api -o Persistence/Migrations

    # aplicar las migraciones a la base (necesita docker compose up -d y ConnectionStrings__Default)
    dotnet ef database update -p src/AtmosAlert.Infrastructure -s src/AtmosAlert.Api

## Autenticación

| Método | Ruta | Respuesta |
|---|---|---|
| POST | `/api/auth/registro` | 201 creada · 409 correo ya existe · 400 datos inválidos |
| POST | `/api/auth/login` | 200 con `token` · 401 "Credenciales incorrectas" (mismo mensaje exista o no el correo) |
| GET | `/api/auth/yo` | 200 usuario · 401 sin token o token vencido |

El token es un JWT de 1 hora (`Jwt__ExpiraMinutos`) y se envía como `Authorization: Bearer <token>`.

## Ramas

main y develop protegidas; trabajo en feature/*, con PR y 1 aprobación.

## Pendiente

- CRUD de perfiles y lugares favoritos
- Integración real con NWS y Open-Meteo (hoy lanzan NotImplementedException)
- Cálculo del puntaje
- Proceso en segundo plano de alertas
- Iconos PNG de la PWA (192 y 512 px) y prueba de instalación en celular
