import { Router } from "express";
import { db } from "../db.js";
import { verificarToken } from "../middlewares/middlewares.js";
import { validarArtistaCrear } from "../validaciones.js";

const router = Router();

router.param("id", (req, res, next, id) => {
    if (!/^\d+$/.test(id)) return res.status(404).json({ error: "Artista no encontrado" });
    next();
});

// OBTENER TODOS
router.get("/", async (req, res) => {
    try {
        const [artistas] = await db.query(`
            SELECT ar.id, ar.nombre, ar.pais,
                   (SELECT COUNT(*) FROM albumes al WHERE al.artista_id = ar.id) AS total_albumes
            FROM artistas ar
            ORDER BY ar.nombre`);
        res.json(artistas);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener los artistas" });
    }
});

// OBTENER POR ID (incluye sus álbumes)
router.get("/:id", async (req, res) => {
    try {
        const [filas] = await db.query("SELECT id, nombre, pais FROM artistas WHERE id = ?", [req.params.id]);
        if (filas.length === 0) {
            return res.status(404).json({ error: "Artista no encontrado" });
        }

        const [albumes] = await db.query(
            "SELECT id, titulo, anio, genero, portada_url FROM albumes WHERE artista_id = ? ORDER BY anio",
            [req.params.id]
        );
        res.json({ ...filas[0], albumes });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener el artista" });
    }
});

// CREAR
router.post("/", verificarToken, validarArtistaCrear, async (req, res) => {
    try {
        const nombre = req.body.nombre.trim();
        const pais = req.body.pais?.trim() || null;

        const [resultado] = await db.query(
            "INSERT INTO artistas (nombre, pais) VALUES (?, ?)",
            [nombre, pais]
        );

        res.status(201).json({ id: resultado.insertId, nombre, pais });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                error: "Datos inválidos",
                errores: { nombre: "Ya existe un artista con ese nombre" },
            });
        }
        console.error(error);
        res.status(500).json({ error: "Error al crear el artista" });
    }
});

export default router;
