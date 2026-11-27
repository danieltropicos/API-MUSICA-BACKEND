// Validaciones (middlewares).
// Si hay errores responden 400 con un mensaje POR CAMPO:
//   { "error": "Datos inválidos", "errores": { "titulo": "...", "anio": "..." } }
// Si todo está bien llaman a next().

const vacio = (v) =>
    v === undefined || v === null || (typeof v === "string" && v.trim() === "");

const esEntero = (v) =>
    (typeof v === "number" || typeof v === "string") && !vacio(v) && Number.isInteger(Number(v));

const anioMax = new Date().getFullYear() + 1;

// ---------- Reglas por campo: devuelven un mensaje si hay error ----------
const requerido = (mensaje) => (v) => (vacio(v) ? mensaje : undefined);

const texto = (etiqueta, max) => (v) => {
    if (typeof v !== "string") return `${etiqueta} debe ser texto`;
    if (v.trim().length > max) return `${etiqueta} no puede tener más de ${max} caracteres`;
};

const reglas = {
    // álbumes
    artista_id(v) {
        if (vacio(v)) return "El artista es obligatorio";
        if (!esEntero(v) || Number(v) < 1) return "El artista debe ser un id válido";
    },
    titulo(v) {
        if (vacio(v)) return "El título es obligatorio";
        return texto("El título", 150)(v);
    },
    anio(v) {
        if (vacio(v)) return "El año es obligatorio";
        if (!esEntero(v)) return "El año debe ser un número entero";
        if (Number(v) < 1900 || Number(v) > anioMax) return `El año debe estar entre 1900 y ${anioMax}`;
    },
    genero(v) {
        if (vacio(v)) return "El género es obligatorio";
        return texto("El género", 60)(v);
    },
    generoOpcional(v) {
        if (vacio(v)) return;
        return texto("El género", 60)(v);
    },
    portada_url(v) {
        if (vacio(v)) return;
        if (typeof v !== "string" || !/^https?:\/\/\S+$/.test(v.trim())) {
            return "La portada debe ser una URL que empiece por http:// o https://";
        }
        if (v.trim().length > 255) return "La portada no puede tener más de 255 caracteres";
    },
    // canciones
    album_id(v) {
        if (vacio(v)) return "El álbum es obligatorio";
        if (!esEntero(v) || Number(v) < 1) return "El álbum debe ser un id válido";
    },
    numero(v) {
        if (vacio(v)) return "El número de pista es obligatorio";
        if (!esEntero(v) || Number(v) < 1 || Number(v) > 99) return "El número de pista debe ser un entero entre 1 y 99";
    },
    // artistas
    nombre(v) {
        if (vacio(v)) return "El nombre es obligatorio";
        return texto("El nombre", 100)(v);
    },
    paisOpcional(v) {
        if (vacio(v)) return;
        return texto("El país", 60)(v);
    },
    // usuarios
    email(v) {
        if (vacio(v)) return "El email es obligatorio";
        if (typeof v !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "El email no es válido";
        if (v.length > 100) return "El email no puede tener más de 100 caracteres";
    },
    password(v) {
        if (vacio(v)) return "La contraseña es obligatoria";
        if (typeof v !== "string" || v.length < 6) return "La contraseña debe tener al menos 6 caracteres";
        if (v.length > 72) return "La contraseña no puede tener más de 72 caracteres";
    },
};

// ---------- Fábrica de middlewares ----------
// parcial = true -> solo valida los campos que llegaron (PATCH)
function crearValidador(reglasDelCampo, { parcial = false } = {}) {
    const campos = Object.keys(reglasDelCampo);

    return (req, res, next) => {
        const body = req.body ?? {};
        const errores = {};

        if (parcial && campos.every((c) => body[c] === undefined)) {
            errores.general = `Envía al menos un campo: ${campos.join(", ")}`;
        } else {
            for (const campo of campos) {
                if (parcial && body[campo] === undefined) continue;
                const mensaje = reglasDelCampo[campo](body[campo]);
                if (mensaje) errores[campo] = mensaje;
            }
        }

        if (Object.keys(errores).length > 0) {
            return res.status(400).json({ error: "Datos inválidos", errores });
        }
        next();
    };
}

// ---------- Álbumes ----------
const albumCrear = {
    artista_id: reglas.artista_id,
    titulo: reglas.titulo,
    anio: reglas.anio,
    genero: reglas.generoOpcional,
    portada_url: reglas.portada_url,
};
const albumCompleto = { ...albumCrear, genero: reglas.genero };

export const validarAlbumCrear = crearValidador(albumCrear);                                  // POST
export const validarAlbumReemplazo = crearValidador(albumCompleto);                           // PUT
export const validarAlbumParcial = crearValidador(albumCrear, { parcial: true });             // PATCH

// ---------- Canciones ----------
export const validarCancionCrear = crearValidador({
    album_id: reglas.album_id,
    numero: reglas.numero,
    titulo: reglas.titulo,
});
export const validarCancionParcial = crearValidador(
    { numero: reglas.numero, titulo: reglas.titulo },
    { parcial: true }
);

// ---------- Artistas ----------
export const validarArtistaCrear = crearValidador({
    nombre: reglas.nombre,
    pais: reglas.paisOpcional,
});

// ---------- Usuarios ----------
export const validarRegistro = crearValidador({ email: reglas.email, password: reglas.password });
export const validarLogin = crearValidador({
    email: requerido("El email es obligatorio"),
    password: requerido("La contraseña es obligatoria"),
});
