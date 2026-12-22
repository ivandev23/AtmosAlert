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

public sealed record ForgotPasswordRequest(string? Email)
{
    public override string ToString() => nameof(ForgotPasswordRequest);
}

public sealed record ResetPasswordRequest(string? Email, string? Token, string? NuevaPassword)
{
    public override string ToString() => nameof(ResetPasswordRequest);
}
