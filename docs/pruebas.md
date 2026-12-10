# Pruebas y errores

| Fecha | Caso | Resultado | Error o nota |
|---|---|---|---|
| 2026-12-09 | Registro exitoso, email duplicado, registro inválido, login correcto, login incorrecto, hash distinto de la contraseña, JWT válido, usuario actual (xUnit, `AuthTests`) | Superado (43/43) | `dotnet test AtmosAlert.slnx`: 43 superadas, 0 errores, 0 omitidas |
| 2026-12-09 | Lint y compilación del frontend (`oxlint`, `tsc -b`, `vite build`) | Superado | 0 advertencias y 0 errores en `npm run lint` y `npm run build` |
| 2026-12-09 | Migración `CrearUsuarios` y endpoints `/api/auth/registro`, `/login`, `/yo` contra Neon | Superado (HTTP) | Migración aplicada en Neon; 201, 409, 401 (clave mala/email inexistente), 200 con JWT y hash verificado |

