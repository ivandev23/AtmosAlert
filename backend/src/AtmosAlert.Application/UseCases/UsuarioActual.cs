using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.UseCases;

/// <summary>Lo que se expone de un usuario hacia afuera. Nunca incluye el hash.</summary>
public sealed record UsuarioActual(Guid Id, string Email, DateTimeOffset CreadoEn)
{
    public static UsuarioActual De(Usuario u) => new(u.Id, u.Email, u.CreadoEn);
}
