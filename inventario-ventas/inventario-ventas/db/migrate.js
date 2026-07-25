// db/migrate.js
// Aplica las migraciones generadas (en db/migrations) directamente a la
// base de datos indicada por DATABASE_URL. Se ejecuta con: npm run db:migrate
//
// Flujo normal de trabajo cuando cambias db/schema.js:
//   1. npm run db:generate   -> crea un nuevo archivo SQL en db/migrations
//   2. npm run db:migrate    -> aplica ese SQL a la base de datos real

require("dotenv").config({ path: ".env.local" });
const { neon } = require("@neondatabase/serverless");
const { drizzle } = require("drizzle-orm/neon-http");
const { migrate } = require("drizzle-orm/neon-http/migrator");

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("❌ Falta DATABASE_URL en .env.local");
    process.exit(1);
  }

  const sql = neon(process.env.DATABASE_URL);
  const db = drizzle(sql);

  console.log("⏳ Aplicando migraciones...");
  await migrate(db, { migrationsFolder: "./db/migrations" });
  console.log("✅ Migraciones aplicadas correctamente.");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Error al aplicar migraciones:", err);
  process.exit(1);
});
