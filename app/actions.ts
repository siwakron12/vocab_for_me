"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { db } from "@/db";
import { words } from "@/db/schema";
import { addDays, today } from "@/lib/date";
import { fillExamples, fillPronunciation, markPending, markPronunciationPending, queueMissing, runQueue } from "@/lib/examples";
import { listWords } from "@/lib/queries";
import { schedule, type ReviewResult } from "@/lib/srs";

export type FormState = {
  error?: string;
  ok?: string;
  at?: number;
  saved?: { word: string; meaning: string; regenerating: boolean; wordChanged: boolean };
};

/* ---------- Vocabulary ---------- */

function readWord(formData: FormData) {
  const word = String(formData.get("word") ?? "").trim();
  const meaning = String(formData.get("meaning") ?? "").trim();
  if (!word) return { error: "ใส่คำศัพท์ก่อน" } as const;
  if (!meaning) return { error: "ใส่ความหมายก่อน" } as const;
  if (word.length > 200 || meaning.length > 2000) return { error: "ข้อความยาวเกินไป" } as const;
  return { word, meaning } as const;
}

export async function addWord(_: FormState, formData: FormData): Promise<FormState> {
  const input = readWord(formData);
  if ("error" in input) return { error: input.error };

  const t = today();
  const [row] = await db
    .insert(words)
    .values({
      word: input.word,
      meaning: input.meaning,
      createdOn: t,
      // คำใหม่เริ่มทบทวนพรุ่งนี้ ตามแนวคิด "เพิ่มวันนี้ ทบทวนวันถัดไป"
      dueOn: addDays(t, 1),
      examplesStatus: "pending",
      examplesUpdatedAt: new Date(),
      pronunciationStatus: "pending",
      pronunciationUpdatedAt: new Date(),
    })
    .returning({ id: words.id });

  // สร้างประโยคตัวอย่างและคำอ่านหลังตอบกลับแล้ว ผู้ใช้ไม่ต้องรอ AI
  if (row) after(() => Promise.all([fillExamples(row.id), fillPronunciation(row.id)]));

  revalidatePath("/", "layout");
  return { ok: `บันทึก “${input.word}” แล้ว`, at: Date.now() };
}

export async function updateWord(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const input = readWord(formData);
  if ("error" in input) return { error: input.error };

  const [prev] = await db
    .select({ word: words.word, meaning: words.meaning })
    .from(words)
    .where(eq(words.id, id))
    .limit(1);
  if (!prev) return { error: "ไม่พบคำนี้แล้ว" };

  // แก้คำหรือความหมาย → ตัวอย่างเดิมไม่ตรงแล้ว สร้างใหม่ให้อัตโนมัติ
  const changed = prev.word !== input.word || prev.meaning !== input.meaning;
  // คำอ่านขึ้นกับตัวคำอย่างเดียว แก้แค่ความหมายไม่ต้องสร้างคำอ่านใหม่
  const wordChanged = prev.word !== input.word;
  await db
    .update(words)
    .set({
      word: input.word,
      meaning: input.meaning,
      ...(changed ? { examplesStatus: "pending" as const, examplesUpdatedAt: new Date() } : {}),
      ...(wordChanged ? { pronunciationStatus: "pending" as const, pronunciationUpdatedAt: new Date() } : {}),
    })
    .where(eq(words.id, id));
  if (changed || wordChanged)
    after(() => Promise.all([changed ? fillExamples(id) : null, wordChanged ? fillPronunciation(id) : null]));

  revalidatePath("/", "layout");
  return {
    ok: "บันทึกแล้ว",
    at: Date.now(),
    saved: { word: input.word, meaning: input.meaning, regenerating: changed, wordChanged },
  };
}

export async function deleteWord(id: string) {
  await db.delete(words).where(eq(words.id, id));
  revalidatePath("/", "layout");
}

/** โหลดหน้าถัดไปของรายการคำ (เรียกจาก infinite scroll) */
export async function loadMoreWords(q: string, cursor: string) {
  if (typeof q !== "string" || typeof cursor !== "string") throw new Error("Invalid input");
  return listWords(q.slice(0, 200), cursor);
}

/* ---------- Examples ---------- */

/** อ่านสถานะประโยคตัวอย่าง (หน้าเว็บเรียกซ้ำระหว่างรอ AI) */
export async function getExamples(id: string) {
  const [row] = await db
    .select({
      status: words.examplesStatus,
      examples: words.examples,
      updatedAt: words.examplesUpdatedAt,
    })
    .from(words)
    .where(eq(words.id, id))
    .limit(1);
  if (!row) return null;
  return { status: row.status, examples: row.examples ?? [], updatedAt: row.updatedAt?.toISOString() ?? null };
}

/** สร้างประโยคตัวอย่างใหม่ (ปุ่ม "สร้างใหม่" / "ลองใหม่") */
export async function regenerateExamples(id: string) {
  await markPending([id]);
  after(() => fillExamples(id));
}

/** อ่านสถานะคำอ่านภาษาไทย (หน้าเว็บเรียกซ้ำระหว่างรอ AI) */
export async function getPronunciation(id: string) {
  const [row] = await db
    .select({
      status: words.pronunciationStatus,
      pronunciation: words.pronunciation,
      updatedAt: words.pronunciationUpdatedAt,
    })
    .from(words)
    .where(eq(words.id, id))
    .limit(1);
  if (!row) return null;
  return { status: row.status, pronunciation: row.pronunciation, updatedAt: row.updatedAt?.toISOString() ?? null };
}

/** สร้างคำอ่านภาษาไทย (ปุ่ม "สร้างคำอ่านไทย" / "สร้างใหม่") */
export async function regeneratePronunciation(id: string) {
  await markPronunciationPending([id]);
  after(() => fillPronunciation(id));
}

const BACKFILL_BATCH = 20;

/** สร้างประโยคตัวอย่างและคำอ่านให้คำที่ยังไม่มี ครั้งละไม่เกิน 20 คำ */
export async function backfillExamples() {
  const jobs = await queueMissing(BACKFILL_BATCH);
  if (jobs.length > 0) after(() => runQueue(jobs));
  revalidatePath("/words");
  return { queued: jobs.length };
}

/* ---------- Review ---------- */

export async function recordReview(id: string, result: ReviewResult) {
  if (result !== "remembered" && result !== "forgot") throw new Error("Invalid result");

  const [card] = await db
    .select({ streak: words.streak, lapses: words.lapses })
    .from(words)
    .where(eq(words.id, id))
    .limit(1);
  if (!card) return;

  const next = schedule(card, result, today());
  await db
    .update(words)
    .set({ ...next, lastReviewedAt: new Date() })
    .where(eq(words.id, id));

  revalidatePath("/", "layout");
}
