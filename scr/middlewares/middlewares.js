import jwt from "jsonwebtoken";

import { db } from "../db.js";   // arriba del archivo (ajusta la ruta si tu db.js está en otro lado)

export async function soloAdmin(req, res, next) {
    try {
        const [filas] = await db.query(
            "SELECT rol FROM usuarios WHERE id = ?",
            [req.usuario.id]
        );

        if (filas.length === 0) {
            return res.status(401).json({ error: "El usuario ya no existe" });
        }
        if (filas[0].rol !== "admin") {
            return res.status(403).json({ error: "Solo el admin puede hacer esto" });
        }
        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al verificar el rol" });
    }
}
export function verificarToken (req, res, next){
    const header = req.headers.authorization ?? "";
    const [tipo, token] = header.split(" ");
    if (tipo !== "Bearer" || !token) {
        return res.status(401).json({error: "Falta el TOKEN"});
    }
    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        res.status(401).json({error: "Token INVÁLIDO O VENCIDO"})
    }
}