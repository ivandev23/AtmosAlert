namespace AtmosAlert.Api.Contracts;

public sealed record ActualizarPerfilRequest(
    string? Nombre, string? Email, string? UnidadTemperatura, string? PasswordActual)
{
    public override string ToString() => nameof(ActualizarPerfilRequest); // lleva contraseña: nunca a un log
}
