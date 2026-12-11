using AtmosAlert.Application.Ports;
using SkiaSharp;

namespace AtmosAlert.Infrastructure.Images;

public sealed class ProcesadorImagenSkia : IProcesadorImagen
{
    private const int TamanoSalida = 256;
    private const long MaxPixeles = 25_000_000;
    private const int CalidadWebp = 85;

    public ResultadoImagen RecortarAvatar(byte[] bytes)
    {
        if (!EsFormatoPermitidoPorFirma(bytes))
            return new(false, Motivo: MotivoImagenInvalida.FormatoNoPermitido);

        using var ms = new MemoryStream(bytes, writable: false);
        using var codec = SKCodec.Create(ms);
        if (codec is null)
            return new(false, Motivo: MotivoImagenInvalida.Ilegible);

        if (codec.EncodedFormat is not (SKEncodedImageFormat.Jpeg or SKEncodedImageFormat.Png or SKEncodedImageFormat.Webp))
            return new(false, Motivo: MotivoImagenInvalida.FormatoNoPermitido);

        var info = codec.Info;
        if (info.Width <= 0 || info.Height <= 0)
            return new(false, Motivo: MotivoImagenInvalida.Ilegible);

        // Validar dimensiones antes de decodificar evita reservar gigabytes con bombas de descompresión.
        if ((long)info.Width * info.Height > MaxPixeles)
            return new(false, Motivo: MotivoImagenInvalida.DemasiadosPixeles);

        var infoDecodificada = new SKImageInfo(info.Width, info.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
        using var crudo = new SKBitmap(infoDecodificada);
        if (codec.GetPixels(infoDecodificada, crudo.GetPixels()) != SKCodecResult.Success)
            return new(false, Motivo: MotivoImagenInvalida.Ilegible);

        using var rotado = AplicarOrientacion(crudo, codec.EncodedOrigin);
        var origen = rotado ?? crudo;

        int lado = Math.Min(origen.Width, origen.Height);
        int x = (origen.Width - lado) / 2;
        int y = (origen.Height - lado) / 2;

        using var destino = new SKBitmap(
            new SKImageInfo(TamanoSalida, TamanoSalida, SKColorType.Rgba8888, SKAlphaType.Premul));
        using (var canvas = new SKCanvas(destino))
        using (var imgOrigen = SKImage.FromBitmap(origen))
        {
            canvas.Clear(SKColors.Transparent);
            canvas.DrawImage(
                imgOrigen,
                SKRect.Create(x, y, lado, lado),
                SKRect.Create(0, 0, TamanoSalida, TamanoSalida),
                new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
        }

        // Re-codificar desde el lienzo limpio descarta cualquier bloque EXIF/GPS original.
        using var imgSalida = SKImage.FromBitmap(destino);
        using var data = imgSalida.Encode(SKEncodedImageFormat.Webp, CalidadWebp);
        if (data is null)
            return new(false, Motivo: MotivoImagenInvalida.Ilegible);

        return new(true, Webp: data.ToArray());
    }

    private static bool EsFormatoPermitidoPorFirma(byte[] b)
    {
        if (b.Length >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF)
            return true; // JPEG

        if (b.Length >= 8
            && b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47
            && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A)
            return true; // PNG

        if (b.Length >= 12
            && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
            && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P')
            return true; // WebP

        return false;
    }

    private static SKBitmap? AplicarOrientacion(SKBitmap origen, SKEncodedOrigin orientacion)
    {
        if (orientacion is SKEncodedOrigin.TopLeft or SKEncodedOrigin.Default)
            return null;

        bool intercambiaEjes = orientacion is
            SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop or
            SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;

        int w = origen.Width;
        int h = origen.Height;
        int destinoAncho = intercambiaEjes ? h : w;
        int destinoAlto = intercambiaEjes ? w : h;

        var salida = new SKBitmap(new SKImageInfo(destinoAncho, destinoAlto, SKColorType.Rgba8888, SKAlphaType.Premul));
        using (var canvas = new SKCanvas(salida))
        using (var img = SKImage.FromBitmap(origen))
        {
            switch (orientacion)
            {
                case SKEncodedOrigin.TopRight:
                    canvas.Translate(w, 0);
                    canvas.Scale(-1, 1);
                    break;
                case SKEncodedOrigin.BottomRight:
                    canvas.Translate(w, h);
                    canvas.RotateDegrees(180);
                    break;
                case SKEncodedOrigin.BottomLeft:
                    canvas.Translate(0, h);
                    canvas.Scale(1, -1);
                    break;
                case SKEncodedOrigin.LeftTop:
                    canvas.RotateDegrees(90);
                    canvas.Scale(1, -1);
                    break;
                case SKEncodedOrigin.RightTop:
                    canvas.Translate(h, 0);
                    canvas.RotateDegrees(90);
                    break;
                case SKEncodedOrigin.RightBottom:
                    canvas.Translate(h, w);
                    canvas.RotateDegrees(-90);
                    canvas.Scale(1, -1);
                    break;
                case SKEncodedOrigin.LeftBottom:
                    canvas.Translate(0, w);
                    canvas.RotateDegrees(270);
                    break;
            }
            canvas.DrawImage(img, 0, 0, SKSamplingOptions.Default);
        }
        return salida;
    }
}
