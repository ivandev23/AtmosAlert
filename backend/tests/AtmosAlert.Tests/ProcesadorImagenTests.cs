using System.Text;
using AtmosAlert.Application.Ports;
using AtmosAlert.Infrastructure.Images;
using SkiaSharp;

namespace AtmosAlert.Tests;

public class ProcesadorImagenTests
{
    private readonly ProcesadorImagenSkia _sut = new();

    private static byte[] CrearImagen(int ancho, int alto, SKEncodedImageFormat formato, Action<SKCanvas>? pintar = null)
    {
        using var bmp = new SKBitmap(ancho, alto, SKColorType.Rgba8888, SKAlphaType.Premul);
        using (var canvas = new SKCanvas(bmp))
        {
            canvas.Clear(SKColors.SeaGreen);
            pintar?.Invoke(canvas);
        }
        using var img = SKImage.FromBitmap(bmp);
        using var data = img.Encode(formato, 90);
        return data.ToArray();
    }

    private static byte[] InyectarExifOrientacion6(byte[] jpeg)
    {
        // Segmento APP1 con etiqueta TIFF Orientation=6 (rotar 90° sentido horario para mostrar derecho).
        byte[] app1 =
        [
            0xFF, 0xE1, 0x00, 0x22,
            0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
            0x4D, 0x4D, 0x00, 0x2A, 0x00, 0x00, 0x00, 0x08,
            0x00, 0x01,
            0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00,
            0x00, 0x00, 0x00, 0x00,
        ];
        var resultado = new byte[jpeg.Length + app1.Length];
        Buffer.BlockCopy(jpeg, 0, resultado, 0, 2); // SOI (FF D8)
        Buffer.BlockCopy(app1, 0, resultado, 2, app1.Length);
        Buffer.BlockCopy(jpeg, 2, resultado, 2 + app1.Length, jpeg.Length - 2);
        return resultado;
    }

    [Theory]
    [InlineData(SKEncodedImageFormat.Jpeg)]
    [InlineData(SKEncodedImageFormat.Png)]
    [InlineData(SKEncodedImageFormat.Webp)]
    public void Acepta_jpg_png_y_webp_y_devuelve_webp_256_recortado_al_centro(SKEncodedImageFormat formato)
    {
        // Imagen 400x200: bordes izquierdo y derecho azules, cuadrado central rojo.
        var entrada = CrearImagen(400, 200, formato, canvas =>
        {
            canvas.Clear(SKColors.Blue);
            using var paint = new SKPaint { Color = SKColors.Red };
            canvas.DrawRect(100, 0, 200, 200, paint);
        });

        var r = _sut.RecortarAvatar(entrada);

        Assert.True(r.EsValida);
        Assert.NotNull(r.Webp);
        using var codec = SKCodec.Create(new MemoryStream(r.Webp!));
        Assert.NotNull(codec);
        Assert.Equal(SKEncodedImageFormat.Webp, codec!.EncodedFormat);
        Assert.Equal(256, codec.Info.Width);
        Assert.Equal(256, codec.Info.Height);

        using var salida = SKBitmap.Decode(r.Webp);
        var centro = salida.GetPixel(128, 128);
        var esquina = salida.GetPixel(5, 5);
        Assert.True(centro.Red > 200 && centro.Blue < 50);
        Assert.True(esquina.Red > 200 && esquina.Blue < 50);
    }

    [Fact]
    public void Acepta_png_aunque_venga_sin_extension_o_renombrado_porque_detecta_por_bytes()
    {
        var pngBytes = CrearImagen(300, 300, SKEncodedImageFormat.Png);
        var r = _sut.RecortarAvatar(pngBytes);
        Assert.True(r.EsValida);
        Assert.NotNull(r.Webp);
    }

    [Fact]
    public void Rechaza_gif_y_texto_como_formato_no_permitido()
    {
        byte[] gif1x1 =
        [
            0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00,
            0x80, 0x00, 0x00, 0x00, 0x00, 0x00, 0xFF, 0xFF, 0xFF, 0x21,
            0xF9, 0x04, 0x01, 0x00, 0x00, 0x00, 0x00, 0x2C, 0x00, 0x00,
            0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44,
            0x01, 0x00, 0x3B,
        ];
        var texto = Encoding.UTF8.GetBytes("esto no es una imagen");

        var rGif = _sut.RecortarAvatar(gif1x1);
        var rTxt = _sut.RecortarAvatar(texto);

        Assert.False(rGif.EsValida);
        Assert.Equal(MotivoImagenInvalida.FormatoNoPermitido, rGif.Motivo);
        Assert.False(rTxt.EsValida);
        Assert.Equal(MotivoImagenInvalida.FormatoNoPermitido, rTxt.Motivo);
    }

    [Fact]
    public void Rechaza_png_truncado_como_ilegible()
    {
        // Ruido visual para asegurar cuerpo IDAT grande y detectable al truncar.
        var completo = CrearImagen(300, 300, SKEncodedImageFormat.Png, canvas =>
        {
            var rnd = new Random(42);
            for (int y = 0; y < 300; y += 4)
            for (int x = 0; x < 300; x += 4)
            {
                using var p = new SKPaint
                {
                    Color = new SKColor((byte)rnd.Next(256), (byte)rnd.Next(256), (byte)rnd.Next(256)),
                };
                canvas.DrawRect(x, y, 4, 4, p);
            }
        });
        var truncado = completo[..(completo.Length / 2)];

        var r = _sut.RecortarAvatar(truncado);

        Assert.False(r.EsValida);
        Assert.Equal(MotivoImagenInvalida.Ilegible, r.Motivo);
    }

    [Fact]
    public void Rechaza_imagen_que_supera_25_megapixeles()
    {
        var enorme = CrearImagen(6000, 5000, SKEncodedImageFormat.Png);

        var r = _sut.RecortarAvatar(enorme);

        Assert.False(r.EsValida);
        Assert.Equal(MotivoImagenInvalida.DemasiadosPixeles, r.Motivo);
    }

    [Fact]
    public void Aplica_orientacion_exif_6_y_elimina_metadatos_exif_de_la_salida()
    {
        // Orientación 6 (RightTop): col 0 es arriba visual, col max es abajo visual.
        // Guardamos 200x100 con x<100 rojo (quedará arriba) y x>=100 azul (quedará abajo).
        var jpegCrudo = CrearImagen(200, 100, SKEncodedImageFormat.Jpeg, canvas =>
        {
            canvas.Clear(SKColors.Blue);
            using var p = new SKPaint { Color = SKColors.Red };
            canvas.DrawRect(0, 0, 100, 100, p);
        });
        var conExif = InyectarExifOrientacion6(jpegCrudo);

        using (var codecEntrada = SKCodec.Create(new MemoryStream(conExif)))
        {
            Assert.Equal(SKEncodedOrigin.RightTop, codecEntrada!.EncodedOrigin);
        }

        var r = _sut.RecortarAvatar(conExif);

        Assert.True(r.EsValida);
        using var codecSalida = SKCodec.Create(new MemoryStream(r.Webp!));
        Assert.Equal(SKEncodedOrigin.TopLeft, codecSalida!.EncodedOrigin);

        using var salida = SKBitmap.Decode(r.Webp);
        var arriba = salida.GetPixel(128, 32);
        var abajo = salida.GetPixel(128, 224);
        Assert.True(arriba.Red > 180 && arriba.Blue < 70);
        Assert.True(abajo.Blue > 180 && abajo.Red < 70);

        var textoSalida = Encoding.Latin1.GetString(r.Webp!);
        Assert.DoesNotContain("Exif\0\0", textoSalida);
    }
}
