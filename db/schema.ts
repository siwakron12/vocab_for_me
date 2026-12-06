import { date, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const REVIEW_STATUS = ["new", "learning", "known"] as const;
export type ReviewStatus = (typeof REVIEW_STATUS)[number];

// สถานะประโยคตัวอย่าง: none = ยังไม่เคยสร้าง, pending = กำลังสร้าง, done = เสร็จ, failed = สร้างไม่สำเร็จ
export const EXAMPLES_STATUS = ["none", "pending", "done", "failed"] as const;
export type ExamplesStatus = (typeof EXAMPLES_STATUS)[number];

/** คำอ่านภาษาไทย แบ่งตามคำและพยางค์ พร้อมบอกพยางค์ที่เน้นเสียง */
export type Pronunciation = {
  parts: { en: string; syllables: { th: string; stressed: boolean }[] }[];
  ipa: string; // IPA สำเนียงอเมริกัน
  tip: string; // จุดที่คนไทยมักออกเสียงผิด
};

/** ประโยคตัวอย่าง 1 ประโยค */
export type Example = {
  en: string; // ประโยคภาษาอังกฤษ
  th: string; // คำแปลไทย
  note: string; // อธิบายสั้น ๆ ว่าคำนี้ใช้ยังไงในประโยค
};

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

    // ประโยคตัวอย่างจาก AI สร้างครั้งเดียวแล้วเก็บไว้
    examples: jsonb("examples").$type<Example[]>(),
    examplesStatus: text("examples_status", { enum: EXAMPLES_STATUS }).notNull().default("none"),
    examplesUpdatedAt: timestamp("examples_updated_at", { withTimezone: true }),

    // คำอ่านภาษาไทยจาก AI สร้างครั้งเดียวแล้วเก็บไว้ (ใช้สถานะชุดเดียวกับประโยคตัวอย่าง)
    pronunciation: jsonb("pronunciation").$type<Pronunciation>(),
    pronunciationStatus: text("pronunciation_status", { enum: EXAMPLES_STATUS }).notNull().default("none"),
    pronunciationUpdatedAt: timestamp("pronunciation_updated_at", { withTimezone: true }),
  },
  (t) => [
    index("words_due_idx").on(t.dueOn),
    index("words_created_idx").on(t.createdOn),
  ],
  // เปิด RLS แบบไม่มี policy: ปิดการเข้าถึงผ่าน Supabase Data API ทั้งหมด
  // แอปเข้าถึงผ่าน DATABASE_URL ฝั่ง server เท่านั้น
).enableRLS();

export type Word = typeof words.$inferSelect;
