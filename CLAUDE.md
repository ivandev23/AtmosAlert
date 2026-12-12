# CLAUDE.md

@AGENTS.md

Las normas comunes están en `AGENTS.md`; edítalas allí, no aquí. Esto es solo para Claude Code.

- El usuario escribe en español: responde en español y con lenguaje sencillo.
- Antes de afirmar que algo funciona, ejecuta las pruebas y el build, y di qué no comprobaste.
- Al delegar en un subagente, dale la tarea del plan, los archivos que puede tocar y los que no. Que no haga
  commits: revisa su diff, ejecuta las pruebas y haz tú el commit.
- No delegues a la vez dos tareas que tocan el mismo archivo.
