import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/middlewares.js";
import { validarCancionCrear, validarCancionParcial } from "../validaciones.js";

const router = Router();

router.param("id", (req, res, next, id) => {
    if (!/^\d+$/.test(id)) return res.status(404).json({ error: "Canción no encontrada" });
    next();
});

const SELECT_CANCION = `
    SELECT c.id, c.numero, c.titulo, c.album_id,
           al.titulo AS album, ar.nombre AS artista
    FROM canciones c
    JOIN albumes al ON al.id = c.album_id
    JOIN artistas ar ON ar.id = al.artista_id`;

// Errores de MySQL -> respuesta por campo (devuelve true si ya respondió)
function errorDeBD(error, res) {
    if (error.code === "ER_DUP_ENTRY") {
        res.status(409).json({
            error: "Datos inválidos",
            errores: { numero: "Ese número de pista ya existe en el álbum" },
        });
        return true;
    }
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
        res.status(400).json({
            error: "Datos inválidos",
            errores: { album_id: "El álbum no existe" },
        });
        return true;
    }
    return false;
}

// OBTENER TODAS  (filtros opcionales: ?album_id=1  ?q=texto)
router.get("/", async (req, res) => {
    try {
        const condiciones = [];
        const params = [];

        if (req.query.album_id !== undefined) {
            if (!/^\d+$/.test(req.query.album_id)) return res.json([]);
            condiciones.push("c.album_id = ?");
            params.push(Number(req.query.album_id));
        }
        if (req.query.q) {
            condiciones.push("c.titulo LIKE ?");
            params.push(`%${req.query.q}%`);
        }

        const where = condiciones.length ? ` WHERE ${condiciones.join(" AND ")}` : "";
        const [canciones] = await db.query(
            `${SELECT_CANCION}${where} ORDER BY ar.nombre, al.anio, c.numero`,
            params
        );
        res.json(canciones);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener las canciones" });
    }
});

// CREAR
router.post("/", verificarToken, validarCancionCrear, async (req, res) => {
    try {
        const { album_id, numero, titulo } = req.body;

        const [resultado] = await db.query(
            "INSERT INTO canciones (album_id, numero, titulo) VALUES (?, ?, ?)",
            [album_id, numero, titulo.trim()]
        );

        const [filas] = await db.query(`${SELECT_CANCION} WHERE c.id = ?`, [resultado.insertId]);
        res.status(201).json(filas[0]);
    } catch (error) {
        if (errorDeBD(error, res)) return;
        console.error(error);
        res.status(500).json({ error: "Error al crear la canción" });
    }
});

// PATCH (numero y/o titulo)
router.patch("/:id", verificarToken, validarCancionParcial, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { numero, titulo } = req.body;

        const campos = [];
        const valores = [];
        if (numero !== undefined) { campos.push("numero = ?"); valores.push(numero); }
        if (titulo !== undefined) { campos.push("titulo = ?"); valores.push(titulo.trim()); }

        const [resultado] = await db.query(
            `UPDATE canciones SET ${campos.join(", ")} WHERE id = ?`,
            [...valores, id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Canción no encontrada" });
        }

        const [filas] = await db.query(`${SELECT_CANCION} WHERE c.id = ?`, [id]);
        res.status(200).json(filas[0]);
    } catch (error) {
        if (errorDeBD(error, res)) return;
        console.error(error);
        res.status(500).json({ error: "Error al actualizar la canción" });
    }
});

// ELIMINAR
router.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
    try {
        const [resultado] = await db.query("DELETE FROM canciones WHERE id = ?", [Number(req.params.id)]);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: "Canción no encontrada" });
        }

        res.status(204).end();
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al eliminar la canción" });
    }
});

export default router;
