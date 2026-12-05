import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// ใช้ Transaction pooler ของ Supabase (port 6543) เหมาะกับ serverless บน Vercel
// pooler แบบ transaction ไม่รองรับ prepared statements จึงต้องตั้ง prepare: false
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

const client =
  globalForDb.pg ??
  postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max: 1,
  });

if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle({ client, schema });
