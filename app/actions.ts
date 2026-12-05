"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { words } from "@/db/schema";
import { addDays, today } from "@/lib/date";
import { listWords } from "@/lib/queries";
import { schedule, type ReviewResult } from "@/lib/srs";

export type FormState = {
  error?: string;
  ok?: string;
  at?: number;
  saved?: { word: string; meaning: string };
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
  await db.insert(words).values({
    word: input.word,
    meaning: input.meaning,
    createdOn: t,
    // คำใหม่เริ่มทบทวนพรุ่งนี้ ตามแนวคิด "เพิ่มวันนี้ ทบทวนวันถัดไป"
    dueOn: addDays(t, 1),
  });

  revalidatePath("/", "layout");
  return { ok: `บันทึก “${input.word}” แล้ว`, at: Date.now() };
}

export async function updateWord(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const input = readWord(formData);
  if ("error" in input) return { error: input.error };

  await db
    .update(words)
    .set({ word: input.word, meaning: input.meaning })
    .where(eq(words.id, id));

  revalidatePath("/", "layout");
  return { ok: "บันทึกแล้ว", at: Date.now(), saved: { word: input.word, meaning: input.meaning } };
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
