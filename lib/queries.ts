import { asc, count, desc, eq, ilike, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { words } from "@/db/schema";
import { today } from "./date";

export async function getStats() {
  const t = today();
  const [row] = await db
    .select({
      total: count(),
      due: sql<number>`count(*) filter (where ${words.dueOn} <= ${t})`.mapWith(Number),
      addedToday: sql<number>`count(*) filter (where ${words.createdOn} = ${t})`.mapWith(Number),
      known: sql<number>`count(*) filter (where ${words.status} = 'known')`.mapWith(Number),
    })
    .from(words);
  return row ?? { total: 0, due: 0, addedToday: 0, known: 0 };
}

/**
 * คำที่ถึงกำหนดทบทวนวันนี้ เรียงตามความสำคัญ:
 * 1) คำที่ลืมในการทบทวนครั้งล่าสุด (streak = 0 และ lapses > 0)
 * 2) คำที่ทบทวนตามรอบ เรียงตามวันที่ค้างนานสุดก่อน
 * 3) คำใหม่ที่ยังไม่เคยทบทวน เรียงตามวันที่เพิ่ม
 */
export async function getDueCards() {
  const t = today();
  const priority = sql`case
    when ${words.streak} = 0 and ${words.lapses} > 0 then 0
    when ${words.status} = 'new' then 2
    else 1 end`;

  return db
    .select({ id: words.id, word: words.word, meaning: words.meaning, status: words.status })
    .from(words)
    .where(lte(words.dueOn, t))
    .orderBy(priority, asc(words.dueOn), asc(words.createdAt));
}

export async function listWords(q: string) {
  const term = q.trim();
  const search = term
    ? or(ilike(words.word, `%${escapeLike(term)}%`), ilike(words.meaning, `%${escapeLike(term)}%`))
    : undefined;

  return db
    .select()
    .from(words)
    .where(search)
    .orderBy(desc(words.createdAt))
    .limit(500);
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** คำที่เพิ่มวันนี้ ใช้ในโหมดฝึก (ไม่มีผลกับตารางทบทวน) */
export async function getTodayCards() {
  return db
    .select({ id: words.id, word: words.word, meaning: words.meaning, status: words.status })
    .from(words)
    .where(eq(words.createdOn, today()))
    .orderBy(asc(words.createdAt));
}
