// ตรวจ DATABASE_URL ตอนเริ่ม แล้วเขียนคำเตือนลง log ของ Vercel
export function checkDatabaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("[vocab-review] ไม่พบ DATABASE_URL: ตั้งค่าใน Vercel → Settings → Environment Variables แล้ว Redeploy");
    return;
  }
  try {
    const u = new URL(url);
    if (u.hostname.startsWith("db.") && u.hostname.endsWith(".supabase.co")) {
      console.error(
        "[vocab-review] DATABASE_URL เป็น Direct connection (IPv6) ซึ่ง Vercel ต่อไม่ได้ ให้ใช้ Transaction pooler (port 6543)",
      );
    }
  } catch {
    console.error("[vocab-review] DATABASE_URL ไม่ใช่ URL ที่ถูกต้อง (ถ้ารหัสผ่านมีอักขระพิเศษต้องแปลงก่อน)");
  }
}
