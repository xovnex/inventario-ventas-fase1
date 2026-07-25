// drizzle.config.js
// Configuración usada por drizzle-kit para generar y aplicar migraciones.
// Se ejecuta localmente con: npm run db:generate

require("dotenv").config({ path: ".env.local" });

/** @type {import('drizzle-kit').Config} */
module.exports = {
  schema: "./db/schema.js",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
  verbose: true,
  strict: true,
};
