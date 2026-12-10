namespace AtmosAlert.Api.Contracts;

// ToString sobrescrito a propósito: un record imprime todas sus propiedades y la contraseña
// no debe terminar nunca en un log.
public sealed record RegistroRequest(string? Email, string? Password)
{
    public override string ToString() => nameof(RegistroRequest);
}

public sealed record LoginRequest(string? Email, string? Password)
{
    public override string ToString() => nameof(LoginRequest);
}
