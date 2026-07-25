# Inventario y Ventas

Sistema web de inventario y ventas con escaneo de código de barras EAN.
Stack: HTML/CSS/JS plano + Vercel Functions + Neon (Postgres) + Drizzle ORM + ZXing-js.

---

## FASE 1 — Estructura base y conexión a la base de datos

Esta fase deja lista la conexión a Neon y el esquema de la base (tablas
`productos` y `ventas`), pero **todavía no hay interfaz funcional**. Eso
es normal: la Fase 2 construye el CRUD sobre esta base.

### Paso 1 — Crear el proyecto en Neon

1. Ve a https://neon.tech y crea una cuenta (o inicia sesión).
2. Clic en **"New Project"**.
3. Ponle un nombre, por ejemplo `inventario-ventas`.
4. Elige la región más cercana a tus usuarios (si estás en Perú, `us-east` suele ser la más cercana disponible en el plan gratuito).
5. Neon crea automáticamente una base de datos llamada `neondb`.
6. En el Dashboard del proyecto, busca **"Connection string"** (a veces dice "Connection Details"). Cópiala completa. Se ve así:
   ```
   postgresql://usuario:password@ep-xxxxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
   **Importante:** usa la connection string que dice **"Pooled connection"** (con `-pooler` en el hostname), no la directa. El driver serverless de Neon está optimizado para funcionar con el pooler.

### Paso 2 — Configurar variables de entorno localmente

1. En la raíz del proyecto, copia `.env.example` como `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Abre `.env.local` y pega tu connection string:
   ```
   DATABASE_URL=postgresql://usuario:password@ep-xxxxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
3. Verifica que `.env.local` **NO** aparezca cuando ejecutes `git status` más adelante (ya está en `.gitignore`).

### Paso 3 — Instalar dependencias

```bash
npm install
```

### Paso 4 — Generar y aplicar la migración inicial

Esto crea las tablas `productos` y `ventas` en tu base de Neon.

```bash
npm run db:generate
npm run db:migrate
```

Deberías ver:
```
✅ Migraciones aplicadas correctamente.
```

### Paso 5 — Verificar que las tablas se crearon

Opción A (rápida, visual):
```bash
npm run db:studio
```
Esto abre Drizzle Studio en el navegador, donde puedes ver las tablas `productos` y `ventas` vacías.

Opción B (desde Neon directamente):
1. Ve a tu proyecto en Neon Console.
2. Abre la pestaña **"SQL Editor"**.
3. Ejecuta:
   ```sql
   SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
   ```
4. Deberías ver `productos`, `ventas`, y una tabla interna de Drizzle (`__drizzle_migrations` o similar).

### ✅ Cómo saber que la Fase 1 está completa

- [ ] `npm run db:migrate` corrió sin errores.
- [ ] Puedes ver las tablas `productos` y `ventas` en Neon (SQL Editor o Drizzle Studio).
- [ ] `.env.local` existe localmente y contiene tu `DATABASE_URL` real.
- [ ] `.env.local` NO aparece en `git status` (no se sube a git).

Si todo lo anterior se cumple, avísame y seguimos con la **Fase 2: CRUD de productos con formulario manual**.

---

## ⚠️ Puntos de fallo a vigilar en esta fase

1. **Connection string equivocada (directa vs pooled):** si usas la conexión directa en vez de la "pooled", puedes agotar las conexiones disponibles del plan gratuito de Neon más rápido. Usa siempre la que tiene `-pooler` en el hostname para las funciones serverless.
2. **`sslmode=require` faltante:** si copias la connection string de otro lugar y falta `?sslmode=require` al final, la conexión falla. Verifícalo si ves errores de conexión.
3. **`.env.local` mal nombrado:** debe llamarse exactamente `.env.local` (no `.env` ni `env.local`), porque `drizzle.config.js` y `db/migrate.js` están apuntando específicamente a ese nombre.
4. **Node version:** `@neondatabase/serverless` requiere Node 18+. Si `npm install` falla raro, revisa tu versión con `node -v`.

---

## Próximamente en este README (se irá completando por fase)

- Fase 2: CRUD de productos
- Fase 3: Escáner de código EAN
- Fase 4: Módulo de ventas
- Fase 5: Historial + alertas de stock bajo
- Fase 6: Deploy final y checklist de pruebas en celular real
