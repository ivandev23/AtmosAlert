namespace AtmosAlert.Domain.Services;

public enum CategoriaCiclon
{
    DepresionTropical,
    TormentaTropical,
    Categoria1,
    Categoria2,
    Categoria3,
    Categoria4,
    Categoria5,
}

/// <summary>Escala Saffir-Simpson con viento sostenido en km/h.</summary>
public static class ClasificacionCiclon
{
    public static CategoriaCiclon Categoria(double vientoKmh) => vientoKmh switch
    {
        < 63 => CategoriaCiclon.DepresionTropical,
        < 119 => CategoriaCiclon.TormentaTropical,
        < 154 => CategoriaCiclon.Categoria1,
        < 178 => CategoriaCiclon.Categoria2,
        < 209 => CategoriaCiclon.Categoria3,
        < 252 => CategoriaCiclon.Categoria4,
        _ => CategoriaCiclon.Categoria5,
    };

    public static bool EsHuracan(CategoriaCiclon c) => c >= CategoriaCiclon.Categoria1;
}
