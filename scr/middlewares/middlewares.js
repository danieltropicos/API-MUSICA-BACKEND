import jwt from "jsonwebtoken";

export function soloAdmin(req, res, next) {
    if (req.usuario?.rol !== "admin") {
        return res.status(403).json({ error: "Solo el admin puede hacer esto" });
    }
    next();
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