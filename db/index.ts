import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { checkDatabaseUrl } from "@/lib/check-env";
import * as schema from "./schema";

checkDatabaseUrl();

// ใช้ Transaction pooler ของ Supabase (port 6543)
//
// ปัญหาที่แก้: บน Vercel function จะถูก "แช่แข็ง" ระหว่างที่ไม่มีคนใช้
// ระหว่างนั้น pooler ตัดการเชื่อมต่อทิ้ง พอ function ตื่นมาใช้การเชื่อมต่อเดิมจะค้างไม่มีกำหนด
// - attachDatabasePool: ให้ Vercel ปิดการเชื่อมต่อที่ว่างก่อนแช่แข็ง function
// - idleTimeoutMillis: ปิดการเชื่อมต่อที่ว่างเกิน 5 วินาที
// - connectionTimeoutMillis / query_timeout: ถ้าต่อไม่ติดหรือ query ค้าง ให้ error แทนการรอไปเรื่อย ๆ
const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,
    // เข้ารหัสการเชื่อมต่อ (Supabase ใช้ใบรับรองของตัวเอง จึงไม่ตรวจ CA)
    ssl: { rejectUnauthorized: false },
  });
  // การเชื่อมต่อที่ว่างอยู่ถูกตัดจากฝั่ง server: แค่ log ไว้ ไม่ให้ function พัง
  pool.on("error", (err) => console.error("[db] idle client error:", err.message));
  attachDatabasePool(pool);
  return pool;
}

const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle({ client: pool, schema });
