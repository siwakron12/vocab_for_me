import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { words } from "@/db/schema";
import { generateExamples, generatePronunciation } from "./ai";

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

/**
 * สร้างคำอ่านภาษาไทยให้คำเดียว แล้วบันทึกลงฐานข้อมูล
 * คำอ่านขึ้นกับตัวคำอย่างเดียว ไม่ขึ้นกับความหมาย
 */
export async function fillPronunciation(id: string) {
  const [row] = await db.select({ word: words.word }).from(words).where(eq(words.id, id)).limit(1);
  if (!row) return;

  try {
    const pronunciation = await generatePronunciation(row.word);
    await db
      .update(words)
      .set({ pronunciation, pronunciationStatus: "done", pronunciationUpdatedAt: new Date() })
      .where(and(eq(words.id, id), eq(words.word, row.word)));
  } catch (err) {
    console.error(`[pronunciation] สร้างคำอ่านไม่สำเร็จ (${row.word}):`, err instanceof Error ? err.message : err);
    await db
      .update(words)
      .set({ pronunciationStatus: "failed", pronunciationUpdatedAt: new Date() })
      .where(and(eq(words.id, id), eq(words.word, row.word)));
  }
}

export async function markPronunciationPending(ids: string[]) {
  if (ids.length === 0) return;
  await db
    .update(words)
    .set({ pronunciationStatus: "pending", pronunciationUpdatedAt: new Date() })
    .where(inArray(words.id, ids));
}

const MISSING = ["none", "failed"] as const;

/**
 * หาคำที่ยังไม่มีประโยคตัวอย่างหรือคำอ่าน ตั้งเป็นกำลังสร้าง แล้วคืนรายการที่ต้องทำ
 * ใช้กับปุ่ม "สร้างให้ทั้งหมด"
 */
export async function queueMissing(limit: number) {
  const rows = await db
    .select({ id: words.id, ex: words.examplesStatus, pr: words.pronunciationStatus })
    .from(words)
    .where(or(inArray(words.examplesStatus, [...MISSING]), inArray(words.pronunciationStatus, [...MISSING])))
    .limit(limit);
  const isMissing = (s: string) => (MISSING as readonly string[]).includes(s);
  const jobs = rows.map((r) => ({ id: r.id, examples: isMissing(r.ex), pronunciation: isMissing(r.pr) }));
  await markPending(jobs.filter((j) => j.examples).map((j) => j.id));
  await markPronunciationPending(jobs.filter((j) => j.pronunciation).map((j) => j.id));
  return jobs;
}

/** ทำงานในคิวทีละคำ เว้นช่วงเล็กน้อยไม่ให้ชน rate limit ของ Groq แผนฟรี */
export async function runQueue(
  jobs: { id: string; examples: boolean; pronunciation: boolean }[],
  gapMs = 1500,
) {
  for (const [i, job] of jobs.entries()) {
    await Promise.all([
      job.examples ? fillExamples(job.id) : null,
      job.pronunciation ? fillPronunciation(job.id) : null,
    ]);
    if (i < jobs.length - 1) await new Promise((r) => setTimeout(r, gapMs));
  }
}
