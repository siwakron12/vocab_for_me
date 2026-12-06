import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { words } from "@/db/schema";
import { generateExamples } from "./ai";

/**
 * สร้างประโยคตัวอย่างให้คำเดียว แล้วบันทึกลงฐานข้อมูล
 * เรียกจาก after() หลังตอบกลับผู้ใช้แล้ว ผู้ใช้จึงไม่ต้องรอ
 */
export async function fillExamples(id: string) {
  const [row] = await db
    .select({ word: words.word, meaning: words.meaning })
    .from(words)
    .where(eq(words.id, id))
    .limit(1);
  if (!row) return;

  try {
    const examples = await generateExamples(row.word, row.meaning);
    // บันทึกเฉพาะเมื่อคำและความหมายยังเหมือนเดิม
    // (ถ้าผู้ใช้แก้คำระหว่างรอ การแก้นั้นจะสั่งสร้างใหม่อยู่แล้ว)
    await db
      .update(words)
      .set({ examples, examplesStatus: "done", examplesUpdatedAt: new Date() })
      .where(and(eq(words.id, id), eq(words.word, row.word), eq(words.meaning, row.meaning)));
  } catch (err) {
    console.error(`[examples] สร้างตัวอย่างไม่สำเร็จ (${row.word}):`, err instanceof Error ? err.message : err);
    await db
      .update(words)
      .set({ examplesStatus: "failed", examplesUpdatedAt: new Date() })
      .where(and(eq(words.id, id), eq(words.word, row.word), eq(words.meaning, row.meaning)));
  }
}

/** ตั้งสถานะเป็นกำลังสร้าง (เรียกก่อน after) */
export async function markPending(ids: string[]) {
  if (ids.length === 0) return;
  await db
    .update(words)
    .set({ examplesStatus: "pending", examplesUpdatedAt: new Date() })
    .where(inArray(words.id, ids));
}

/** สร้างทีละคำต่อกัน เว้นช่วงเล็กน้อยไม่ให้ชน rate limit ของ Groq แผนฟรี */
export async function fillExamplesSequential(ids: string[], gapMs = 1500) {
  for (const [i, id] of ids.entries()) {
    await fillExamples(id);
    if (i < ids.length - 1) await new Promise((r) => setTimeout(r, gapMs));
  }
}
