// รัน migration ในโฟลเดอร์ drizzle/ โดยไม่ผ่าน drizzle-kit
// (drizzle-kit แครชบน Windows บางเวอร์ชันของ Node และไม่แสดง error)
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
    break;
  } catch {}
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("✗ ไม่พบ DATABASE_URL: ใส่ไว้ในไฟล์ .env.local หรือ .env");
  process.exit(1);
}

let host = "?";
try {
  const u = new URL(url);
  host = `${u.hostname}:${u.port || 5432} (user: ${decodeURIComponent(u.username)})`;
} catch {
  console.error("✗ DATABASE_URL ไม่ใช่ URL ที่ถูกต้อง ถ้ารหัสผ่านมีอักขระพิเศษ (@ # / ? %) ต้องแปลงก่อน เช่น @ → %40");
  process.exit(1);
}

console.log(`→ กำลังเชื่อมต่อ ${host}`);
const client = new pg.Pool({
  connectionString: url,
  max: 1,
  connectionTimeoutMillis: 15_000,
  ssl: { rejectUnauthorized: false },
});

try {
  await client.query("select 1");
  console.log("✓ เชื่อมต่อฐานข้อมูลได้");
  await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
  console.log("✓ migrate สำเร็จ ตาราง words พร้อมใช้งาน");
} catch (err) {
  console.error("✗ ผิดพลาด:", err?.message ?? err);
  if (err?.code) console.error("  code:", err.code);
  const msg = String(err?.message ?? "");
  if (host.includes("db.") && host.includes(".supabase.co"))
    console.error("  คำแนะนำ: นี่คือ Direct connection (ต้องใช้ IPv6) ให้เปลี่ยนไปใช้ Transaction pooler จากปุ่ม Connect ใน Supabase");
  else if (/password|authentication/i.test(msg))
    console.error("  คำแนะนำ: รหัสผ่านไม่ถูกต้อง ลองรีเซ็ตใน Supabase → Database → Settings");
  else if (/tenant|user not found/i.test(msg))
    console.error("  คำแนะนำ: username ของ pooler ต้องเป็น postgres.<project-id>");
  process.exitCode = 1;
} finally {
  await client.end();
}
