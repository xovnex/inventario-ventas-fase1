CREATE TABLE IF NOT EXISTS "productos" (
	"id" serial PRIMARY KEY NOT NULL,
	"codigo_ean" varchar(20) NOT NULL,
	"nombre" varchar(200) NOT NULL,
	"categoria" varchar(100),
	"precio_compra" numeric(10, 2) NOT NULL,
	"precio_venta" numeric(10, 2) NOT NULL,
	"stock_actual" integer DEFAULT 0 NOT NULL,
	"stock_minimo" integer DEFAULT 5 NOT NULL,
	"creado_en" timestamp DEFAULT now() NOT NULL,
	"actualizado_en" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "productos_codigo_ean_unique" UNIQUE("codigo_ean")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ventas" (
	"id" serial PRIMARY KEY NOT NULL,
	"producto_id" integer NOT NULL,
	"nombre_producto" varchar(200) NOT NULL,
	"codigo_ean" varchar(20) NOT NULL,
	"cantidad" integer NOT NULL,
	"precio_unitario" numeric(10, 2) NOT NULL,
	"total" numeric(10, 2) NOT NULL,
	"fecha" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ventas" ADD CONSTRAINT "ventas_producto_id_productos_id_fk" FOREIGN KEY ("producto_id") REFERENCES "public"."productos"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_productos_codigo_ean" ON "productos" USING btree ("codigo_ean");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_ventas_fecha" ON "ventas" USING btree ("fecha");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_ventas_producto_id" ON "ventas" USING btree ("producto_id");