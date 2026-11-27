# API Música (back-end)

API REST hecha con **Node.js + Express** que trabaja con **MySQL** (`mysql2`).
Maneja **artistas, álbumes y canciones**, con registro e inicio de sesión (bcrypt + JWT).
El recurso principal es **álbumes**; cada álbum tiene sus canciones.

## Requisitos

- Node.js 20 o superior
- MySQL 8

## Cómo ejecutarla

1. Instalar dependencias:

   ```bash
   npm install
   ```

2. Crear la base de datos con sus tablas y datos de ejemplo (16 álbumes, 204 canciones):

   ```bash
   mysql -u root -p < musica.sql
   ```

3. Crear el archivo `.env` en la raíz (puedes copiar `.env.example`):

   ```
   DB_PASSWORD=tu_clave_de_mysql
   JWT_SECRET=una_frase_larga_y_dificil_de_adivinar
   ```

4. Iniciar el servidor:

   ```bash
   npm start
   ```

   Queda en `http://localhost:3003`. Con `npm run dev` se reinicia solo al guardar cambios.

## Usuarios de prueba

| Email | Contraseña | Rol |
|---|---|---|
| admin@musica.com | admin123 | admin |
| user@musica.com | user123 | usuario |

## Endpoints

Las rutas protegidas necesitan el header `Authorization: Bearer <token>`.
El token se obtiene en `/auth/login` y dura 1 hora.

### Autenticación

| Método | Ruta | Protección | Respuestas |
|---|---|---|---|
| POST | `/auth/registro` | — | 201, 400, 409 |
| POST | `/auth/login` | — | 200, 400, 401 |

### Álbumes (recurso principal)

| Método | Ruta | Protección | Respuestas |
|---|---|---|---|
| GET | `/albumes` (filtros: `?q=texto`, `?artista_id=1`) | — | 200 |
| GET | `/albumes/:id` (incluye sus canciones) | — | 200, 404 |
| POST | `/albumes` | Token | 201, 400, 401, 409 |
| PUT | `/albumes/:id` | Token | 200, 400, 401, 404, 409 |
| PATCH | `/albumes/:id` | Token | 200, 400, 401, 404, 409 |
| DELETE | `/albumes/:id` (borra también sus canciones) | Token + admin | 204, 401, 403, 404 |

### Canciones

| Método | Ruta | Protección | Respuestas |
|---|---|---|---|
| GET | `/canciones` (filtros: `?album_id=1`, `?q=texto`) | — | 200 |
| POST | `/canciones` | Token | 201, 400, 401, 409 |
| PATCH | `/canciones/:id` | Token | 200, 400, 401, 404, 409 |
| DELETE | `/canciones/:id` | Token + admin | 204, 401, 403, 404 |

### Artistas

| Método | Ruta | Protección | Respuestas |
|---|---|---|---|
| GET | `/artistas` | — | 200 |
| GET | `/artistas/:id` (incluye sus álbumes) | — | 200, 404 |
| POST | `/artistas` | Token | 201, 400, 401, 409 |

## Ejemplos de body

Crear álbum (`POST /albumes`):

```json
{
  "artista_id": 3,
  "titulo": "Favourite Worst Nightmare",
  "anio": 2007,
  "genero": "Rock alternativo"
}
```

Crear canción (`POST /canciones`):

```json
{
  "album_id": 17,
  "numero": 1,
  "titulo": "Brianstorm"
}
```

`genero` y `portada_url` son opcionales al crear un álbum.

## Errores de validación

Cuando los datos llegan mal, la API responde **400** con un mensaje por cada campo:

```json
{
  "error": "Datos inválidos",
  "errores": {
    "titulo": "El título es obligatorio",
    "anio": "El año debe estar entre 1900 y 2027"
  }
}
```

Así el front-end puede mostrar cada error debajo de su campo.
Si un valor choca con la base de datos (álbum repetido, artista inexistente, pista repetida)
también llega por campo, con 409 o 400.

## Estructura

```
scr/
├── server.js             configuración, CORS y rutas
├── db.js                 pool de conexión a MySQL
├── validaciones.js       validaciones por campo
├── middlewares/          verificarToken y soloAdmin
└── routes/               auth, albumes, artistas y canciones
postman/                  colección para probar los endpoints
musica.sql                script para crear la base de datos
```

## Postman

Importa `postman/musica-api.postman_collection.json`. Ejecuta primero **Login admin**:
el token se guarda solo y las demás peticiones lo usan. Para correr todo de una vez,
usa **Run collection** (las carpetas están en orden: el álbum que se crea se edita y se elimina al final).
