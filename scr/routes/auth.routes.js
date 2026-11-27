import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db } from "../db.js";
import { validarLogin, validarRegistro } from "../validaciones.js";

const router = Router();

// POST /auth/login
router.post("/login", validarLogin, async (req, res) => {
    try {
        const { email, password } = req.body;

        const [filas] = await db.query("SELECT * FROM usuarios WHERE email = ?", [email]);
        const usuario = filas[0];
        if (!usuario) return res.status(401).json({ error: "Email o clave incorrectos" });

        const ok = await bcrypt.compare(password, usuario.password);
        if (!ok) return res.status(401).json({ error: "Email o clave incorrectos" });

        const token = jwt.sign(
            { id: usuario.id, rol: usuario.rol },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );
        res.status(200).json({ token });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al iniciar sesión" });
    }
});

// POST /auth/registro
router.post("/registro", validarRegistro, async (req, res) => {
    try {
        const { email, password } = req.body;
        const hash = await bcrypt.hash(password, 10);

        const [resultado] = await db.query(
            "INSERT INTO usuarios (email, password, rol) VALUES (?, ?, ?)",
            [email, hash, "usuario"]
        );

        res.status(201).json({ id: resultado.insertId, email, rol: "usuario" });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                error: "Datos inválidos",
                errores: { email: "Ese email ya está registrado" },
            });
        }
        console.error(error);
        res.status(500).json({ error: "Error al registrar el usuario" });
    }
});

export default router;
