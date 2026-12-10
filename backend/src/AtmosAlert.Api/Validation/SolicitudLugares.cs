using AtmosAlert.Application.UseCases;

namespace AtmosAlert.Api.Validation;

public static class SolicitudLugares
{
    public const int MaximoCodigosPais = 50;

    public static bool TryCrear(
        string? q,
        string? pais,
        out string consulta,
        out IReadOnlyList<string> codigosPais,
        out Dictionary<string, string[]> errores)
    {
        errores = [];
        consulta = (q ?? "").Trim();
        codigosPais = [];

        if (consulta.Length < BuscarLugares.MinimoConsulta)
        {
            errores["q"] = [$"q es obligatoria y debe tener al menos {BuscarLugares.MinimoConsulta} caracteres."];
        }
        else if (consulta.Length > BuscarLugares.MaximoConsulta)
        {
            errores["q"] = [$"q no puede superar {BuscarLugares.MaximoConsulta} caracteres."];
        }

        if (!string.IsNullOrWhiteSpace(pais))
        {
            var partes = pais.Split(',');
            var lista = new List<string>(partes.Length);
            var valido = partes.Length <= MaximoCodigosPais;

            foreach (var parte in partes)
            {
                var codigo = parte.Trim().ToUpperInvariant();
                if (codigo.Length != 2 || !codigo.All(char.IsAsciiLetter))
                {
                    valido = false;
                    break;
                }
                lista.Add(codigo);
            }

            if (!valido)
                errores["pais"] = ["pais debe ser uno o varios códigos ISO de 2 letras separados por coma (ej. CO o AR,BO,CO)."];
            else
                codigosPais = lista.Distinct(StringComparer.Ordinal).ToList();
        }

        return errores.Count == 0;
    }
}
