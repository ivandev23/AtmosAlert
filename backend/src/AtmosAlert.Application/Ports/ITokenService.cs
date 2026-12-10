using AtmosAlert.Domain.Entities;

namespace AtmosAlert.Application.Ports;

public sealed record TokenEmitido(string Token, DateTimeOffset ExpiraEn);

public interface ITokenService
{
    TokenEmitido Generar(Usuario usuario);
}
