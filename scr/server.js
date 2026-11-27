import express from "express";
import cors from "cors";
import "dotenv/config";
import authRouter from "./routes/auth.routes.js";
import albumesRouter from "./routes/albumes.routes.js";
import artistasRouter from "./routes/artistas.routes.js";
import cancionesRouter from "./routes/canciones.routes.js";

const app = express();
app.use(cors());              // permite peticiones desde el front (otro puerto)
app.use(express.json());
app.set("json spaces", 2);

app.use((req, res, next) => {
    console.log(req.method, req.url);
    next();
});

app.use("/auth", authRouter);
app.use("/albumes", albumesRouter);
app.use("/artistas", artistasRouter);
app.use("/canciones", cancionesRouter);

const PORT = process.env.PORT ?? 3003;
app.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));
