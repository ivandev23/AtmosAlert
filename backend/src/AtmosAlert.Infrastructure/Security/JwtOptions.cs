namespace AtmosAlert.Infrastructure.Security;

public sealed class JwtOptions
{
    public const string Seccion = "Jwt";

    /// <summary>Clave secreta. Sale de la variable de entorno Jwt__Key; nunca del repositorio.</summary>
    public string Key { get; set; } = "";
    public string Issuer { get; set; } = "AtmosAlert";
    public string Audience { get; set; } = "AtmosAlert";
    public int ExpiraMinutos { get; set; } = 60;
}
