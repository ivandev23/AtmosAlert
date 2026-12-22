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

Backend (http://localhost:5080/api/health; `dotnet test` necesita Docker encendido porque las pruebas de integración usan PostgreSQL real con Testcontainers):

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

Para enviar códigos de recuperación, configura SMTP en el entorno (por ejemplo, `Smtp__Host`,
`Smtp__Puerto`, `Smtp__Usuario`, `Smtp__Clave`, `Smtp__Remitente` y `Smtp__UsarSsl`). En desarrollo,
si no se configura SMTP, el código se escribe en el log; en otros entornos no se envía y se registra
un aviso. Si la web se sirve desde otro origen, permite su URL exacta con
`Cors__OrigenesPermitidos__0` (y `__1`, etc., para más orígenes). CORS no aplica a clientes móviles.

## Traducción automática de alertas

La traducción usa MyMemory como respaldo; su cuota anónima es de 5.000 caracteres al día. Para elevarla a 50.000,
configura un correo válido en el entorno de la API con `Traduccion__MyMemoryEmail`. También se puede configurar
un endpoint compatible con LibreTranslate mediante `Traduccion__Endpoint`; si falla, la API intenta MyMemory.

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
| POST | `/api/auth/forgot-password` | 200 con mensaje genérico · 400 correo inválido · 429 límite superado |
| POST | `/api/auth/reset-password` | 200 · 400 datos inválidos o código incorrecto/expirado · 429 límite superado |
| GET | `/api/auth/yo` | 200 usuario · 401 sin token o token vencido |

El código de recuperación vence en 15 minutos, se invalida al usarse o al solicitar uno nuevo y se
almacena como hash. Los límites predeterminados son 3 solicitudes por correo y 5 por IP cada 15 minutos;
los intentos de restablecimiento también tienen límite. Los errores de validación usan
`ValidationProblemDetails`; un código inválido o expirado usa `ProblemDetails` con 400; el 429 incluye
`Retry-After`. El limitador es local al proceso, por lo que un despliegue con varias instancias requiere
un limitador distribuido para compartir los contadores.

El token de sesión es un JWT de 1 hora (`Jwt__ExpiraMinutos`) y se envía como `Authorization: Bearer <token>`.
Tras restablecer la contraseña se invalidan los JWT emitidos anteriormente.

## Perfil, foto y lugares favoritos

Migración `PerfilYFavoritos` (añade `Nombre`, `UnidadTemperatura` en `Usuarios` y crea `FotosPerfil`, `LugaresFavoritos` y `LimitesFavorito`). Todos los endpoints de usuario requieren `Authorization: Bearer <token>`:

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/perfil` | Devuelve datos del perfil (`nombre`, `email`, `unidadTemperatura`, `fotoVersion`) |
| PUT | `/api/perfil` | Actualiza `nombre`, `email` (requiere `passwordActual` si cambia) y `unidadTemperatura` (`C`/`F`); 400 o 409 |
| GET | `/api/perfil/foto` | Devuelve el avatar WebP 256×256 (`Cache-Control: private, no-store`) o 404 |
| POST | `/api/perfil/foto` | Sube JPG/PNG/WebP (máx. 2 MB), valida firma de bytes y recorta a WebP 256×256 |
| DELETE | `/api/perfil/foto` | Elimina la foto actual (204 incluso si no había foto) |
| GET | `/api/actividades` | Lista las 7 actividades soportadas y sus límites por defecto |
| GET | `/api/favoritos` | Lista el máximo permitido y los favoritos propios con sus límites |
| GET | `/api/favoritos/{id}` | Obtiene un favorito propio (404 si es ajeno o no existe) |
| POST | `/api/favoritos` | Crea un favorito con actividades (409 al superar el máximo por usuario) |
| PUT | `/api/favoritos/{id}` | Edita nombre, coordenadas y actividades del favorito |
| DELETE | `/api/favoritos/{id}` | Elimina un favorito propio (204 o 404) |
| GET | `/api/favoritos/{id}/mejor-dia` | Calcula el mejor día usando las coordenadas y límites guardados (`?actividad=...&unidad=c|f`) |

## Ramas

main y develop protegidas; trabajo en feature/*, con PR y 1 aprobación.

## Pendiente

- Proceso en segundo plano de alertas
- Iconos PNG de la PWA (192 y 512 px) y prueba de instalación en celular
