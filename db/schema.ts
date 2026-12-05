import { date, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const REVIEW_STATUS = ["new", "learning", "known"] as const;
export type ReviewStatus = (typeof REVIEW_STATUS)[number];

export const words = pgTable(
  "words",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    word: text("word").notNull(),
    meaning: text("meaning").notNull(),

    // Review Status: new = ยังไม่เคยทบทวน, learning = กำลังจำ, known = จำได้ดีแล้ว
    status: text("status", { enum: REVIEW_STATUS }).notNull().default("new"),
    // จำได้ติดต่อกันกี่ครั้ง (ลืมเมื่อไหร่ กลับเป็น 0)
    streak: integer("streak").notNull().default(0),
    intervalDays: integer("interval_days").notNull().default(0),
    // ลืมไปแล้วกี่ครั้งทั้งหมด
    lapses: integer("lapses").notNull().default(0),
    // วันที่ถึงกำหนดทบทวน (วันตามเขตเวลา APP_TIMEZONE)
    dueOn: date("due_on", { mode: "string" }).notNull(),
    // วันที่เพิ่มคำ (วันตามเขตเวลา APP_TIMEZONE) ใช้นับ "เพิ่มวันนี้"
    createdOn: date("created_on", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
  },
  (t) => [
    index("words_due_idx").on(t.dueOn),
    index("words_created_idx").on(t.createdOn),
  ],
  // เปิด RLS แบบไม่มี policy: ปิดการเข้าถึงผ่าน Supabase Data API ทั้งหมด
  // แอปเข้าถึงผ่าน DATABASE_URL ฝั่ง server เท่านั้น
).enableRLS();

export type Word = typeof words.$inferSelect;
