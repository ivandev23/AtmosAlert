using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using SkiaSharp;

namespace AtmosAlert.Tests.Integracion;

[Collection("api")]
public class FotoTests(ApiFixture api)
{
    private const string RutaFoto = "/api/perfil/foto";
    private const string RutaPerfil = "/api/perfil";

    private static byte[] CrearPng(SKColor color)
    {
        using var bmp = new SKBitmap(64, 64);
        using (var canvas = new SKCanvas(bmp)) canvas.Clear(color);
        using var img = SKImage.FromBitmap(bmp);
        using var data = img.Encode(SKEncodedImageFormat.Png, 100);
        return data.ToArray();
    }

    private static MultipartFormDataContent FormularioConArchivo(
        byte[] bytes, string nombreArchivo = "avatar.png", string campo = "foto", string contentType = "image/png")
    {
        var form = new MultipartFormDataContent();
        var contenido = new ByteArrayContent(bytes);
        contenido.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(contenido, campo, nombreArchivo);
        return form;
    }

    private static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();

    [Fact]
    public async Task Sin_token_responde_401()
    {
        var anon = api.Anonimo();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.GetAsync(RutaFoto)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await anon.PostAsync(RutaFoto, FormularioConArchivo(CrearPng(SKColors.Red)))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anon.DeleteAsync(RutaFoto)).StatusCode);
    }

    [Fact]
    public async Task Subir_ver_reemplazar_y_borrar_foto()
    {
        var c = await api.UsuarioNuevoAsync();

        // Sin foto inicial
        Assert.Equal(HttpStatusCode.NotFound, (await c.GetAsync(RutaFoto)).StatusCode);
        var perfilInicial = await c.GetFromJsonAsync<JsonElement>(RutaPerfil);
        Assert.Equal(JsonValueKind.Null, perfilInicial.GetProperty("fotoVersion").ValueKind);

        // Subir primera foto (incluso con extensión .jpg siendo PNG, se acepta por bytes reales)
        var r1 = await c.PostAsync(RutaFoto, FormularioConArchivo(CrearPng(SKColors.Crimson), "falsa.jpg", contentType: "image/jpeg"));
        Assert.Equal(HttpStatusCode.OK, r1.StatusCode);
        var p1 = await Json(r1);
        var version1 = p1.GetProperty("fotoVersion").GetString();
        Assert.False(string.IsNullOrWhiteSpace(version1));

        var get1 = await c.GetAsync(RutaFoto);
        Assert.Equal(HttpStatusCode.OK, get1.StatusCode);
        Assert.Equal("image/webp", get1.Content.Headers.ContentType?.MediaType);
        var cacheControl = get1.Headers.CacheControl;
        Assert.NotNull(cacheControl);
        Assert.True(cacheControl!.Private);
        Assert.True(cacheControl.NoStore);
        var bytes1 = await get1.Content.ReadAsByteArrayAsync();
        Assert.NotEmpty(bytes1);

        // Reemplazar tras breve pausa para asegurar nuevo timestamp
        await Task.Delay(15);
        var r2 = await c.PostAsync(RutaFoto, FormularioConArchivo(CrearPng(SKColors.RoyalBlue)));
        Assert.Equal(HttpStatusCode.OK, r2.StatusCode);
        var version2 = (await Json(r2)).GetProperty("fotoVersion").GetString();
        Assert.NotEqual(version1, version2);

        var bytes2 = await (await c.GetAsync(RutaFoto)).Content.ReadAsByteArrayAsync();
        Assert.NotEqual(bytes1, bytes2);

        // El perfil refleja la última fotoVersion
        var perfilActual = await c.GetFromJsonAsync<JsonElement>(RutaPerfil);
        Assert.Equal(version2, perfilActual.GetProperty("fotoVersion").GetString());

        // Borrar foto existente y verificar idempotencia al borrar sin foto
        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync(RutaFoto)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await c.GetAsync(RutaFoto)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync(RutaFoto)).StatusCode);

        var perfilSinFoto = await c.GetFromJsonAsync<JsonElement>(RutaPerfil);
        Assert.Equal(JsonValueKind.Null, perfilSinFoto.GetProperty("fotoVersion").ValueKind);
    }

    [Fact]
    public async Task Rechaza_archivo_mayor_a_2_mb()
    {
        var c = await api.UsuarioNuevoAsync();
        var pesado = new byte[2 * 1024 * 1024 + 1];

        var r = await c.PostAsync(RutaFoto, FormularioConArchivo(pesado, "grande.png"));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        var body = await Json(r);
        var errores = body.GetProperty("errors").GetProperty("foto");
        Assert.Contains("La foto no puede superar 2 MB.", errores[0].GetString());
    }

    [Fact]
    public async Task Rechaza_formato_invalido_y_peticion_sin_archivo()
    {
        var c = await api.UsuarioNuevoAsync();

        var invalido = await c.PostAsync(
            RutaFoto, FormularioConArchivo(Encoding.UTF8.GetBytes("no imagen"), "texto.png"));
        Assert.Equal(HttpStatusCode.BadRequest, invalido.StatusCode);
        var bodyInvalido = await Json(invalido);
        Assert.Contains("Usa una imagen JPG, PNG o WebP.",
            bodyInvalido.GetProperty("errors").GetProperty("foto")[0].GetString());

        using var vacio = new MultipartFormDataContent();
        vacio.Add(new StringContent("valor"), "otroCampo");
        var sinArchivo = await c.PostAsync(RutaFoto, vacio);
        Assert.Equal(HttpStatusCode.BadRequest, sinArchivo.StatusCode);
        var bodySin = await Json(sinArchivo);
        Assert.True(bodySin.GetProperty("errors").TryGetProperty("foto", out _));
    }
}
