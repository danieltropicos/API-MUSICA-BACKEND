import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/middlewares.js";
import { validarAlbumCrear, validarAlbumReemplazo, validarAlbumParcial } from "../validaciones.js";

const router = Router();

// Texto opcional: "" o undefined se guardan como NULL
const aNull = (v) => (v === undefined || v === null || String(v).trim() === "" ? null : String(v).trim());

// Si el :id no es un número, responde 404 sin tocar la base de datos
router.param("id", (req, res, next, id) => {
    if (!/^\d+$/.test(id)) return res.status(404).json({ error: "Álbum no encontrado" });
    next();
});

const SELECT_ALBUM = `
    SELECT al.id, al.titulo, al.anio, al.genero, al.portada_url, al.artista_id,
           ar.nombre AS artista,
           (SELECT COUNT(*) FROM canciones c WHERE c.album_id = al.id) AS total_canciones
    FROM albumes al
    JOIN artistas ar ON ar.id = al.artista_id`;

// Errores de MySQL -> respuesta por campo (devuelve true si ya respondió)
function errorDeBD(error, res) {
    if (error.code === "ER_DUP_ENTRY") {
        res.status(409).json({
            error: "Datos inválidos",
            errores: { titulo: "Ese artista ya tiene un álbum con ese título" },
        });
        return true;
    }
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
        res.status(400).json({
            error: "Datos inválidos",
            errores: { artista_id: "El artista no existe" },
        });
        return true;
    }
    return false;
}

// OBTENER TODOS  (filtros opcionales: ?artista_id=1  ?q=texto)
router.get("/", async (req, res) => {
    try {
        const condiciones = [];
        const params = [];

        if (req.query.artista_id !== undefined) {
            if (!/^\d+$/.test(req.query.artista_id)) return res.json([]);
            condiciones.push("al.artista_id = ?");
            params.push(Number(req.query.artista_id));
        }
        if (req.query.q) {
            condiciones.push("(al.titulo LIKE ? OR ar.nombre LIKE ?)");
            params.push(`%${req.query.q}%`, `%${req.query.q}%`);
        }

        const where = condiciones.length ? ` WHERE ${condiciones.join(" AND ")}` : "";
        const [albumes] = await db.query(`${SELECT_ALBUM}${where} ORDER BY ar.nombre, al.anio`, params);
        res.json(albumes);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener los álbumes" });
    }
});

// OBTENER POR ID (incluye sus canciones)
router.get("/:id", async (req, res) => {
    try {
        const [filas] = await db.query(`${SELECT_ALBUM} WHERE al.id = ?`, [req.params.id]);
        if (filas.length === 0) {
            return res.status(404).json({ error: "Álbum no encontrado" });
        }

        const [canciones] = await db.query(
            "SELECT id, numero, titulo FROM canciones WHERE album_id = ? ORDER BY numero",
            [req.params.id]
        );
        res.json({ ...filas[0], canciones });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener el álbum" });
    }
});

// CREAR
router.post("/", verificarToken, validarAlbumCrear, async (req, res) => {
    try {
        const { artista_id, titulo, anio, genero, portada_url } = req.body;

        const [resultado] = await db.query(
            "INSERT INTO albumes (artista_id, titulo, anio, genero, portada_url) VALUES (?, ?, ?, ?, ?)",
            [artista_id, titulo.trim(), anio, aNull(genero), aNull(portada_url)]
        );

        const [filas] = await db.query(`${SELECT_ALBUM} WHERE al.id = ?`, [resultado.insertId]);
        res.status(201).json(filas[0]);
    } catch (error) {
        if (errorDeBD(error, res)) return;
        console.error(error);
        res.status(500).json({ error: "Error al crear el álbum" });
    }
});

// REEMPLAZAR
router.put("/:id", verificarToken, validarAlbumReemplazo, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { artista_id, titulo, anio, genero, portada_url } = req.body;

        const [resultado] = await db.query(
            "UPDATE albumes SET artista_id = ?, titulo = ?, anio = ?, genero = ?, portada_url = ? WHERE id = ?",
            [artista_id, titulo.trim(), anio, aNull(genero), aNull(portada_url), id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Álbum no encontrado" });
        }

        const [filas] = await db.query(`${SELECT_ALBUM} WHERE al.id = ?`, [id]);
        res.status(200).json(filas[0]);
    } catch (error) {
        if (errorDeBD(error, res)) return;
        console.error(error);
        res.status(500).json({ error: "Error al actualizar el álbum" });
    }
});

// PATCH (solo los campos enviados)
router.patch("/:id", verificarToken, validarAlbumParcial, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const permitidos = ["artista_id", "titulo", "anio", "genero", "portada_url"];

        const campos = [];
        const valores = [];
        for (const campo of permitidos) {
            const valor = req.body[campo];
            if (valor === undefined) continue;
            campos.push(`${campo} = ?`);
            valores.push(campo === "genero" || campo === "portada_url" ? aNull(valor)
                       : campo === "titulo" ? valor.trim()
                       : valor);
        }

        const [resultado] = await db.query(
            `UPDATE albumes SET ${campos.join(", ")} WHERE id = ?`,
            [...valores, id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Álbum no encontrado" });
        }

        const [filas] = await db.query(`${SELECT_ALBUM} WHERE al.id = ?`, [id]);
        res.status(200).json(filas[0]);
    } catch (error) {
        if (errorDeBD(error, res)) return;
        console.error(error);
        res.status(500).json({ error: "Error al actualizar el álbum" });
    }
});

// ELIMINAR (borra también sus canciones)
router.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
    try {
        const [resultado] = await db.query("DELETE FROM albumes WHERE id = ?", [Number(req.params.id)]);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Álbum no encontrado" });
        }

        res.status(204).end();
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al eliminar el álbum" });
    }
});

export default router;
