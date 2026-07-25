// db/index.js
// Conexión a Neon (Postgres) para usarse SOLO desde funciones serverless
// (carpeta /api). Este archivo NUNCA debe importarse desde código que
// corra en el navegador (public/js/*), porque usa DATABASE_URL, una
// variable de entorno que vive únicamente en Vercel/local .env.local.

// Carga explícita de dotenv como respaldo: en producción real de Vercel,
// las variables de entorno ya vienen inyectadas automáticamente y esta
// llamada no hace nada (no encuentra .env.local y sigue de largo sin
// error). En desarrollo local con `vercel dev`, garantiza que
// DATABASE_URL esté disponible sin depender del comportamiento variable
// del CLI entre versiones.
require("dotenv").config({ path: ".env.local" });

const { neon } = require("@neondatabase/serverless");
const { drizzle } = require("drizzle-orm/neon-http");
const schema = require("./schema");

if (!process.env.DATABASE_URL) {
  throw new Error(
    "Falta la variable de entorno DATABASE_URL. " +
      "Configúrala en .env.local (desarrollo) o en Vercel > Settings > Environment Variables (producción)."
  );
}

const sql = neon(process.env.DATABASE_URL);
const db = drizzle(sql, { schema });

module.exports = { db, sql };
