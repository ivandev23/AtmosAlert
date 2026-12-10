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

