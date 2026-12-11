# AGENTS.md

Guía para cualquier agente de código que trabaje en AtmosAlert. Qué es la app y cómo arrancarla está en
`README.md`; el porqué de las decisiones, en `docs/decisiones.md`.

## Comandos

```bash
dotnet test backend/AtmosAlert.slnx                          # todo el backend; necesita Docker encendido
dotnet test backend/AtmosAlert.slnx --filter MotorPuntaje    # una parte
cd frontend && npm run lint && npm test && npm run build     # las tres deben pasar
```

`npm test` no comprueba los tipos: un cambio puede pasar las pruebas y romper `npm run build`.

Migraciones, desde `backend/`:

```bash
dotnet ef migrations add Nombre -p src/AtmosAlert.Infrastructure -s src/AtmosAlert.Api -o Persistence/Migrations
```

## Arquitectura

Dependencias: `Api -> Application, Infrastructure`; `Infrastructure -> Application -> Domain`.

| Capa | Qué va aquí |
|---|---|
| `Domain` | Entidades y reglas puras, sin paquetes externos |
| `Application` | Casos de uso (`UseCases/`) y puertos (`Ports/`) |
| `Infrastructure` | EF Core, proveedores de clima, seguridad, imágenes |
| `Api` | Controladores delgados, contratos y validación de entrada |
| `frontend/src` | `services/` llama a la API, `hooks/`, `lib/` funciones puras, `components/`, `pages/` |

Los casos de uso se registran en `Program.cs`; los adaptadores, en `Infrastructure/DependencyInjection.cs`.

## Convenciones

- Código, comentarios, pruebas, textos de la interfaz y commits en español. Commits tipo `feat(perfil): ...`.
- Primero la prueba que falla, después el código.
- Los comentarios explican por qué, no qué.
- Errores de la API: `ValidationProblemDetails` por campo (400) o `ProblemDetails` (409 y similares).
- Frontend: sin librerías de UI ni de rutas. Se reutilizan las clases `card`, `btn`, `field`, `badge` y los
  componentes de `components/ui/`. Todo control es accesible con teclado y respeta "reducir movimiento".
- Las pruebas de integración usan `[Collection("api")]` y `ApiFixture`: PostgreSQL real en Docker y clima
  simulado. Ninguna prueba sale a internet.

## Reglas que no se deben romper

- **Mejor día:** un día que supera cualquier límite nunca es `Conviene`. Se compara con `CumpleLimites`, no
  con el puntaje, porque un exceso mínimo se pierde al redondear.
- **Temperaturas:** se guardan y se envían en °C. Solo se convierten al mostrarlas.
- **Identidad:** el usuario sale del token con `User.UsuarioId()`, nunca de la petición.
- **Recursos ajenos:** responden 404, igual que los inexistentes.
- **401 significa sesión inválida:** el frontend cierra la sesión al recibirlo. Una contraseña actual
  incorrecta es un 400 en su campo.
- **Alertas:** si el proveedor falla, se dice. Nunca se presenta como "no hay alertas".
- **Secretos:** `Jwt__Key` y la cadena de conexión solo por entorno o user-secrets.

## Trabajar a la vez que otros

Varias personas y agentes comparten esta carpeta.

- Mira `git status` antes de empezar y antes de cada commit.
- Añade solo tus archivos, por ruta. Nunca `git add -A`, `git stash` ni `git checkout` sobre cambios ajenos.
- No cambies de rama si hay cambios sin commit que no son tuyos.
- No detengas procesos que no iniciaste: puede haber una API o un IDE en marcha.
- Push, PR y merge solo si lo pide una persona. `main` y `develop` están protegidas.

## Trabajo en curso: perfil y favoritos

Rama `feature/perfil-favoritos`. Qué está hecho, qué falta y qué archivos toca cada quien:
`backend/TRASPASO.md`. Léelo antes de tocar código. Borra esta sección cuando se integre.
