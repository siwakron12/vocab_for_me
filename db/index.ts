import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { checkDatabaseUrl } from "@/lib/check-env";

checkDatabaseUrl();

// ใช้ Transaction pooler ของ Supabase (port 6543) เหมาะกับ serverless บน Vercel
// pooler แบบ transaction ไม่รองรับ prepared statements จึงต้องตั้ง prepare: false
const globalForDb = globalThis as unknown as { pg?: ReturnType<typeof postgres> };

const client =
  globalForDb.pg ??
  postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max: 1,
    // ต่อไม่ติดภายใน 10 วินาทีให้แจ้ง error เลย แทนที่จะรอค้าง
    connect_timeout: 10,
    idle_timeout: 20,
  });

if (process.env.NODE_ENV !== "production") globalForDb.pg = client;

export const db = drizzle({ client, schema });
