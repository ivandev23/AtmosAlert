namespace AtmosAlert.Domain.Services;

/// <summary>Información traducida y guía preventiva en español para una alerta oficial del NWS.</summary>
public sealed record InfoAlertaNws(
    string EventoEs,
    string Categoria,
    string Significado,
    string ComoEvitarPeligro,
    string Tipo = "general");

/// <summary>
/// Traduce eventos, severidades, urgencias, certezas y titulares del National Weather Service (NWS) al español,
/// asigna una categoría visual y provee explicaciones claras sobre cómo actuar.
/// </summary>
public static class TraductorAlertasNws
{
    private static readonly string[] Meses =
        ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

    private static readonly Dictionary<string, (string EventoEs, string Categoria, string Extra)> Eventos =
        new(StringComparer.OrdinalIgnoreCase)
        {
            // Inundaciones
            ["Flood Watch"] = ("Vigilancia de inundaciones", "inundacion",
                "Existen condiciones favorables para desbordamientos de ríos, arroyos o zonas bajas."),
            ["Flood Advisory"] = ("Aviso de inundación", "inundacion",
                "Se esperan acumulaciones de agua en calles y pasos a desnivel que pueden complicar la circulación."),
            ["Flood Warning"] = ("Aviso de inundación", "inundacion",
                "Hay inundaciones activas o inminentes en la zona señalada."),
            ["Flash Flood Watch"] = ("Vigilancia de inundación repentina", "inundacion",
                "Las lluvias intensas pueden provocar crecidas súbitas de agua en pocos minutos."),
            ["Flash Flood Warning"] = ("Aviso de inundación repentina", "inundacion",
                "Está ocurriendo o es inminente una crecida rápida y peligrosa de agua."),
            ["Coastal Flood Watch"] = ("Vigilancia de inundación costera", "inundacion",
                "La marea y el oleaje pueden inundar zonas costeras bajas."),
            ["Coastal Flood Advisory"] = ("Aviso de inundación costera", "inundacion",
                "Se prevé agua en vías y sectores costeros cercanos al nivel del mar."),
            ["Coastal Flood Warning"] = ("Aviso de inundación costera", "inundacion",
                "Inundación costera significativa en curso o inminente por marejada."),
            ["Areal Flood Advisory"] = ("Aviso de inundación zonal", "inundacion",
                "Acumulación de agua en sectores amplios por lluvia persistente o drenaje lento."),
            ["Areal Flood Warning"] = ("Aviso de inundación zonal", "inundacion",
                "Inundación extendida sobre carreteras, parques y zonas bajas."),

            // Tornados
            ["Tornado Watch"] = ("Vigilancia de tornado", "tornado",
                "El ambiente atmosférico puede generar tormentas con tornados en las próximas horas."),
            ["Tornado Warning"] = ("Aviso de tornado", "tornado",
                "Se detectó un tornado en radar o fue avistado; el peligro es inmediato."),

            // Tormentas eléctricas y tiempo severo
            ["Severe Thunderstorm Watch"] = ("Vigilancia de tormenta eléctrica severa", "tormenta",
                "Pueden formarse tormentas con descargas eléctricas, granizo y ráfagas fuertes."),
            ["Severe Thunderstorm Warning"] = ("Aviso de tormenta severa", "tormenta",
                "Tormenta severa en curso con ráfagas dañinas, rayos intensos o granizo."),
            ["Special Weather Statement"] = ("Boletín meteorológico especial", "tormenta",
                "Condiciones meteorológicas cambiantes o localmente adversas que requieren atención."),
            ["Severe Weather Statement"] = ("Boletín de tiempo severo", "tormenta",
                "Actualización de seguimiento ante una tormenta severa o tornado activo."),
            ["Marine Weather Statement"] = ("Boletín meteorológico marino", "costa",
                "Condiciones de viento, oleaje o tormentas relevantes en aguas cercanas a la costa."),

            // Clima invernal, hielo y frío extremo
            ["Winter Weather Advisory"] = ("Aviso de clima invernal", "invierno",
                "Se esperan nevadas, aguanieve o lluvia helada que vuelven resbaladizas las vías."),
            ["Winter Storm Watch"] = ("Vigilancia de tormenta invernal", "invierno",
                "Posible tormenta de nieve o hielo con acumulados importantes en camino."),
            ["Winter Storm Warning"] = ("Aviso de tormenta invernal", "invierno",
                "Tormenta invernal severa con nieve intensa, hielo o ráfagas gélidas."),
            ["Blizzard Warning"] = ("Aviso de ventisca", "invierno",
                "Nieve intensa combinada con viento fuerte y visibilidad casi nula."),
            ["Ice Storm Warning"] = ("Aviso de tormenta de hielo", "invierno",
                "Acumulación peligrosa de hielo sobre carreteras, cables y árboles."),
            ["Freeze Watch"] = ("Vigilancia de helada", "invierno",
                "Temperaturas cercanas o por debajo de 0 °C capaces de formar hielo y dañar cultivos."),
            ["Freeze Warning"] = ("Aviso de helada", "invierno",
                "Temperaturas bajo cero confirmadas o inminentes."),
            ["Hard Freeze Warning"] = ("Aviso de helada severa", "invierno",
                "Frío intenso muy por debajo de 0 °C con riesgo alto para tuberías, cultivos y personas."),
            ["Frost Advisory"] = ("Aviso de escarcha", "invierno",
                "Descenso térmico nocturno con formación de escarcha en superficies y vegetación."),
            ["Cold Weather Advisory"] = ("Aviso de frío extremo", "invierno",
                "Temperaturas muy bajas o sensación térmica peligrosa al permanecer afuera."),
            ["Extreme Cold Warning"] = ("Aviso de frío extremo", "invierno",
                "Frío extremo peligroso para la salud tras pocos minutos de exposición."),
            ["Wind Chill Advisory"] = ("Aviso de sensación térmica extrema", "invierno",
                "El viento intensifica el frío y acelera el enfriamiento corporal."),
            ["Wind Chill Warning"] = ("Aviso de sensación térmica extrema", "invierno",
                "Sensación térmica gélida peligrosa con riesgo de hipotermia o congelamiento."),

            // Viento
            ["Wind Advisory"] = ("Aviso de viento", "viento",
                "Ráfagas sostenidas fuertes que pueden dificultar la conducción y mover objetos sueltos."),
            ["High Wind Watch"] = ("Vigilancia de vientos fuertes", "viento",
                "Posibles vientos dañinos capaces de derribar ramas y afectar tendido eléctrico."),
            ["High Wind Warning"] = ("Aviso de vientos fuertes", "viento",
                "Vientos muy intensos en curso o inminentes en toda el área."),
            ["Extreme Wind Warning"] = ("Aviso de vientos extremos", "viento",
                "Vientos huracanados extremos con alto riesgo estructural."),
            ["Lake Wind Advisory"] = ("Aviso de viento en lago", "viento",
                "Vientos fuertes sobre cuerpos de agua y zonas abiertas."),
            ["Gale Warning"] = ("Aviso de vendaval", "viento",
                "Vientos intensos y oleaje picado peligrosos para navegación y costa."),

            // Ciclones tropicales y huracanes
            ["Tropical Storm Watch"] = ("Vigilancia de tormenta tropical", "ciclon",
                "Posibles condiciones de tormenta tropical en las próximas 48 horas."),
            ["Tropical Storm Warning"] = ("Aviso de tormenta tropical", "ciclon",
                "Condiciones de tormenta tropical esperadas dentro de las próximas 36 horas."),
            ["Hurricane Watch"] = ("Vigilancia de huracán", "ciclon",
                "Posibles vientos de huracán y marejada ciclónica en las próximas 48 horas."),
            ["Hurricane Warning"] = ("Aviso de huracán", "ciclon",
                "Condiciones de huracán esperadas dentro de las próximas 36 horas."),
            ["Typhoon Watch"] = ("Vigilancia de tifón", "ciclon",
                "Posibles vientos de tifón e inundaciones costeras en las próximas 48 horas."),
            ["Typhoon Warning"] = ("Aviso de tifón", "ciclon",
                "Condiciones de tifón esperadas dentro de las próximas 36 horas."),

            // Calor extremo
            ["Heat Advisory"] = ("Aviso de calor", "calor",
                "Calor y humedad elevados que aumentan el riesgo de agotamiento por calor."),
            ["Excessive Heat Watch"] = ("Vigilancia de calor excesivo", "calor",
                "Posible ola de calor peligroso en las próximas 24 a 72 horas."),
            ["Excessive Heat Warning"] = ("Aviso de calor excesivo", "calor",
                "Calor extremo peligroso con alto riesgo de golpe de calor."),

            // Niebla, costa, incendios y calidad del aire
            ["Dense Fog Advisory"] = ("Aviso de niebla densa", "niebla",
                "Visibilidad muy reducida en carreteras y autopistas."),
            ["Freezing Fog Advisory"] = ("Aviso de niebla helada", "niebla",
                "Niebla densa con temperaturas bajo cero que puede congelar la calzada."),
            ["Red Flag Warning"] = ("Aviso de riesgo crítico de incendio", "incendio",
                "Viento fuerte, baja humedad y calor favorecen incendios de rápida propagación."),
            ["Fire Weather Watch"] = ("Vigilancia de clima propicio para incendios", "incendio",
                "Condiciones secas y ventosas que podrían favorecer incendios forestales."),
            ["High Surf Advisory"] = ("Aviso de oleaje alto", "costa",
                "Olas peligrosas y corrientes fuertes en playas y escolleras."),
            ["Rip Current Statement"] = ("Boletín de corrientes de resaca", "costa",
                "Corrientes marinas peligrosas capaces de arrastrar a los bañistas mar adentro."),
            ["Air Quality Alert"] = ("Alerta de calidad del aire", "aire",
                "Concentración elevada de humo, ozono o partículas perjudiciales al respirar."),
            ["Dust Storm Warning"] = ("Aviso de tormenta de polvo", "aire",
                "Muro de polvo impulsado por viento fuerte con pérdida repentina de visibilidad."),
        };

    private static readonly Dictionary<string, string> Severidades = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Extreme"] = "Extrema",
        ["Severe"] = "Severa",
        ["Moderate"] = "Moderada",
        ["Minor"] = "Menor",
        ["Unknown"] = "Desconocida",
    };

    private static readonly Dictionary<string, string> Urgencias = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Immediate"] = "Inmediata",
        ["Expected"] = "Esperada",
        ["Future"] = "Futura",
        ["Past"] = "Pasada",
        ["Unknown"] = "Desconocida",
    };

    private static readonly Dictionary<string, string> Certezas = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Observed"] = "Observada",
        ["Likely"] = "Probable",
        ["Possible"] = "Posible",
        ["Unlikely"] = "Poco probable",
        ["Unknown"] = "Desconocida",
    };

    private static readonly Dictionary<string, (string SignificadoBase, string Recomendacion)> GuiaPorCategoria = new()
    {
        ["inundacion"] = (
            "Riesgo de acumulación o desbordamiento de agua en vías, ríos y zonas bajas.",
            "Nunca cruces calles ni corrientes de agua a pie o en vehículo, evita pasos subterráneos y estaciona en zonas altas."
        ),
        ["tornado"] = (
            "Riesgo severo de vientos rotatorios violentos y escombros proyectados.",
            "Refúgiate en una habitación interior sin ventanas en el piso más bajo, aléjate de vidrios y nunca permanezcas dentro de vehículos ni carpas."
        ),
        ["tormenta"] = (
            "Actividad eléctrica intensa con posibles ráfagas fuertes, lluvia súbita o granizo.",
            "Suspende actividades al aire libre, aléjate de árboles altos, postes y cuerpos de agua, y resguárdate bajo techo firme hasta 30 minutos después del último trueno."
        ),
        ["ciclon"] = (
            "Sistema ciclónico con vientos intensos, lluvias torrenciales y posible marejada ciclónica.",
            "Asegura puertas, ventanas y objetos en exteriores, revisa tu mochila de emergencia y sigue las rutas de evacuación o refugios oficiales."
        ),
        ["invierno"] = (
            "Frío intenso, nieve o hielo que aumentan el riesgo de resbalones, hipotermia y accidentes viales.",
            "Viste en varias capas térmicas (incluyendo gorro y guantes), evita salidas innecesarias, mantén distancia de frenado sobre hielo y revisa calefacción y batería."
        ),
        ["viento"] = (
            "Ráfagas fuertes capaces de desestabilizar vehículos ligeros, bicicletas, motos y desprender ramas.",
            "Evita andar en moto o bicicleta en vías expuestas, sujeta objetos sueltos en balcones o patios y no te detengas bajo árboles ni tendido eléctrico."
        ),
        ["calor"] = (
            "Estrés térmico elevado que puede provocar deshidratación o golpe de calor.",
            "Hidrátate de forma continua aunque no tengas sed, busca sombra en horas pico (11:00–16:00), usa ropa fresca, protector solar y nunca dejes personas ni mascotas en vehículos."
        ),
        ["niebla"] = (
            "Reducción severa de la visibilidad en rutas urbanas y carreteras.",
            "Reduce la velocidad, enciende luces bajas o antiniebla (no luces altas), aumenta la distancia de seguimiento y pospone actividades en ruta hasta que despeje."
        ),
        ["incendio"] = (
            "Ambiente muy seco y ventoso donde cualquier chispa puede iniciar un incendio rápido.",
            "No enciendas fogatas, asadores ni arrojes colillas, mantente atento a avisos de evacuación y evita zonas boscosas cerradas."
        ),
        ["costa"] = (
            "Oleaje elevado y corrientes peligrosas en la franja costera.",
            "No ingreses al mar si hay bandera roja o corriente de resaca, aléjate de espigones y rompeolas, y sigue las indicaciones de guardavidas."
        ),
        ["aire"] = (
            "Aire cargado con partículas o contaminantes que irritan vías respiratorias.",
            "Reduce el ejercicio intenso al aire libre, cierra ventanas si hay humo cercano y usa mascarilla filtrante (N95) si perteneces a grupos sensibles."
        ),
        ["general"] = (
            "Condición meteorológica adversa reportada por el servicio oficial.",
            "Evita actividades al aire libre innecesarias, sigue las indicaciones de autoridades locales y verifica actualizaciones antes de desplazarte."
        ),
    };

    public static InfoAlertaNws Traducir(string? eventoOriginal)
    {
        var limpio = string.IsNullOrWhiteSpace(eventoOriginal) ? "Alerta meteorológica" : eventoOriginal.Trim();
        var tipo = TipoDe(limpio);

        if (Eventos.TryGetValue(limpio, out var exacto))
        {
            var (_, rec) = GuiaPorCategoria[exacto.Categoria];
            return new InfoAlertaNws(exacto.EventoEs, exacto.Categoria, exacto.Extra, rec, tipo);
        }

        var categoria = InferirCategoria(limpio);
        var eventoEs = TraducirGenerico(limpio);
        var (sig, guia) = GuiaPorCategoria[categoria];
        return new InfoAlertaNws(eventoEs, categoria, sig, guia, tipo);
    }

    public static string TraducirSeveridad(string? severidadOriginal) =>
        TraducirDiccionario(Severidades, severidadOriginal, "Desconocida");

    public static string TraducirUrgencia(string? urgenciaOriginal) =>
        TraducirDiccionario(Urgencias, urgenciaOriginal, "Desconocida");

    public static string TraducirCerteza(string? certezaOriginal) =>
        TraducirDiccionario(Certezas, certezaOriginal, "Desconocida");

    public static string TipoDe(string eventoOriginal)
    {
        var e = eventoOriginal.Trim();
        if (e.EndsWith(" Watch", StringComparison.OrdinalIgnoreCase) || e.StartsWith("Vigilancia", StringComparison.OrdinalIgnoreCase))
            return "vigilancia";
        if (e.EndsWith(" Warning", StringComparison.OrdinalIgnoreCase))
            return "aviso";
        if (e.EndsWith(" Advisory", StringComparison.OrdinalIgnoreCase))
            return "aviso_informativo";
        return "general";
    }

    public static string FormatearTitular(
        string eventoEs,
        DateTimeOffset? inicio,
        DateTimeOffset expira,
        string? titularOriginal,
        string? eventoOriginal)
    {
        if (inicio is { } ini)
            return $"{eventoEs} vigente desde el {FechaCorta(ini)} hasta el {FechaCorta(expira)}.";

        return !string.IsNullOrWhiteSpace(titularOriginal) && !ContieneInglesNws(titularOriginal, eventoOriginal)
            ? titularOriginal.Trim()
            : $"{eventoEs} vigente hasta el {FechaCorta(expira)}.";
    }

    private static string TraducirDiccionario(Dictionary<string, string> mapa, string? valor, string defecto)
    {
        if (string.IsNullOrWhiteSpace(valor)) return defecto;
        return mapa.TryGetValue(valor.Trim(), out var es) ? es : valor.Trim();
    }

    private static string FechaCorta(DateTimeOffset f) =>
        $"{f.Day} {Meses[f.Month - 1]}, {f:HH:mm}";

    private static bool ContieneInglesNws(string t, string? eventoOriginal) =>
        t.Contains("issued", StringComparison.OrdinalIgnoreCase)
        || t.Contains("until", StringComparison.OrdinalIgnoreCase)
        || t.Contains("by NWS", StringComparison.OrdinalIgnoreCase)
        || (!string.IsNullOrWhiteSpace(eventoOriginal)
            && t.Contains(eventoOriginal.Trim(), StringComparison.OrdinalIgnoreCase));

    private static string InferirCategoria(string evento)
    {
        var e = evento.ToLowerInvariant();
        if (e.Contains("tornado")) return "tornado";
        if (e.Contains("hurricane") || e.Contains("tropical") || e.Contains("typhoon") || e.Contains("huracán") || e.Contains("ciclón") || e.Contains("ciclon") || e.Contains("tifón"))
            return "ciclon";
        if (e.Contains("flood") || e.Contains("inundaci")) return "inundacion";
        if (e.Contains("winter") || e.Contains("snow") || e.Contains("blizzard") || e.Contains("freeze") || e.Contains("frost") || e.Contains("cold") || e.Contains("ice") || e.Contains("chill") || e.Contains("invernal") || e.Contains("helada") || e.Contains("escarcha") || e.Contains("frío") || e.Contains("frio") || e.Contains("ventisca") || e.Contains("hielo"))
            return "invierno";
        if (e.Contains("thunderstorm") || e.Contains("lightning") || e.Contains("tormenta el") || e.Contains("tiempo severo") || e.Contains("storm")) return "tormenta";
        if (e.Contains("wind") || e.Contains("gale") || e.Contains("viento") || e.Contains("vendaval")) return "viento";
        if (e.Contains("heat") || e.Contains("calor")) return "calor";
        if (e.Contains("fog") || e.Contains("niebla")) return "niebla";
        if (e.Contains("fire") || e.Contains("red flag") || e.Contains("incendio")) return "incendio";
        if (e.Contains("surf") || e.Contains("rip") || e.Contains("marine") || e.Contains("beach") || e.Contains("oleaje") || e.Contains("resaca") || e.Contains("marino")) return "costa";
        if (e.Contains("air") || e.Contains("dust") || e.Contains("smoke") || e.Contains("aire") || e.Contains("polvo")) return "aire";
        return "general";
    }

    private static string TraducirGenerico(string evento)
    {
        if (evento.EndsWith(" Warning", StringComparison.OrdinalIgnoreCase))
            return $"Aviso: {evento[..^" Warning".Length]}";
        if (evento.EndsWith(" Watch", StringComparison.OrdinalIgnoreCase))
            return $"Vigilancia: {evento[..^" Watch".Length]}";
        if (evento.EndsWith(" Advisory", StringComparison.OrdinalIgnoreCase))
            return $"Aviso informativo: {evento[..^" Advisory".Length]}";
        if (evento.EndsWith(" Statement", StringComparison.OrdinalIgnoreCase))
            return $"Boletín: {evento[..^" Statement".Length]}";
        return evento;
    }
}
