import { defineConfig } from "drizzle-kit";

// โหลดไฟล์ env ให้ drizzle-kit (Node 20.12+) ใช้ไฟล์แรกที่เจอ: .env.local แล้วค่อย .env
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
    break;
  } catch {
    // ไม่มีไฟล์นี้ ลองไฟล์ถัดไป
  }
}

if (!process.env.DATABASE_URL) {
  throw new Error("ไม่พบ DATABASE_URL: ใส่ไว้ในไฟล์ .env.local หรือ .env");
}

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
