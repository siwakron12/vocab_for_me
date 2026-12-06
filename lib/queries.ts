import { and, asc, count, desc, eq, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { words, type Example, type ExamplesStatus, type Pronunciation } from "@/db/schema";
import { today } from "./date";

/** ข้อมูลประโยคตัวอย่างที่ส่งไปหน้าเว็บ */
export type ExamplesData = {
  examplesStatus: ExamplesStatus;
  examples: Example[];
  examplesUpdatedAt: string | null;
  pronunciationStatus: ExamplesStatus;
  pronunciation: Pronunciation | null;
  pronunciationUpdatedAt: string | null;
};

const exampleFields = {
  examplesStatus: words.examplesStatus,
  examples: words.examples,
  examplesUpdatedAt: words.examplesUpdatedAt,
  pronunciationStatus: words.pronunciationStatus,
  pronunciation: words.pronunciation,
  pronunciationUpdatedAt: words.pronunciationUpdatedAt,
};

function toExamplesData<
  T extends { examples: Example[] | null; examplesUpdatedAt: Date | null; pronunciationUpdatedAt: Date | null },
>(row: T) {
  return {
    ...row,
    examples: row.examples ?? [],
    examplesUpdatedAt: row.examplesUpdatedAt?.toISOString() ?? null,
    pronunciationUpdatedAt: row.pronunciationUpdatedAt?.toISOString() ?? null,
  };
}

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

  const rows = await db
    .select({ id: words.id, word: words.word, meaning: words.meaning, status: words.status, ...exampleFields })
    .from(words)
    .where(lte(words.dueOn, t))
    .orderBy(priority, asc(words.dueOn), asc(words.createdAt));
  return rows.map(toExamplesData);
}

export const PAGE_SIZE = 30;

export type WordListItem = {
  id: string;
  word: string;
  meaning: string;
  status: "new" | "learning" | "known";
  dueOn: string;
  createdOn: string;
} & ExamplesData;

function searchFilter(q: string) {
  const term = q.trim();
  if (!term) return undefined;
  const like = `%${escapeLike(term)}%`;
  return or(ilike(words.word, like), ilike(words.meaning, like));
}

/**
 * ดึงรายการคำทีละหน้าแบบ cursor (keyset pagination)
 * เรียงจากคำล่าสุด ใช้ (created_at, id) เป็น cursor จึงเร็วเท่ากันทุกหน้า ไม่ว่าจะมีคำมากแค่ไหน
 * cursor เก็บเวลาแบบละเอียดถึงไมโครวินาทีเป็นข้อความ เพื่อไม่ให้ข้ามหรือซ้ำคำ
 */
export async function listWords(
  q: string,
  cursor?: string | null,
): Promise<{ items: WordListItem[]; nextCursor: string | null }> {
  let after;
  if (cursor) {
    const [ts, id] = cursor.split("|");
    if (ts && id) after = sql`(${words.createdAt}, ${words.id}) < (${ts}::timestamptz, ${id}::uuid)`;
  }

  const rows = await db
    .select({
      id: words.id,
      word: words.word,
      meaning: words.meaning,
      status: words.status,
      dueOn: words.dueOn,
      createdOn: words.createdOn,
      ...exampleFields,
      ts: sql<string>`to_char(${words.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(words)
    .where(and(searchFilter(q), after))
    .orderBy(desc(words.createdAt), desc(words.id))
    .limit(PAGE_SIZE + 1);

  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const last = page[page.length - 1];
  return {
    items: page.map(({ ts: _ts, ...w }) => toExamplesData(w)),
    nextCursor: hasMore && last ? `${last.ts}|${last.id}` : null,
  };
}

export async function countWords(q: string) {
  const [row] = await db.select({ n: count() }).from(words).where(searchFilter(q));
  return row?.n ?? 0;
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** คำที่เพิ่มวันนี้ ใช้ในโหมดฝึก (ไม่มีผลกับตารางทบทวน) */
export async function getTodayCards() {
  const rows = await db
    .select({ id: words.id, word: words.word, meaning: words.meaning, status: words.status, ...exampleFields })
    .from(words)
    .where(eq(words.createdOn, today()))
    .orderBy(asc(words.createdAt));
  return rows.map(toExamplesData);
}

/** จำนวนคำที่ยังไม่มีประโยคตัวอย่างหรือคำอ่าน (ยังไม่เคยสร้าง หรือสร้างไม่สำเร็จ) */
export async function countMissingExamples() {
  const [row] = await db
    .select({ n: count() })
    .from(words)
    .where(
      or(
        inArray(words.examplesStatus, ["none", "failed"]),
        inArray(words.pronunciationStatus, ["none", "failed"]),
      ),
    );
  return row?.n ?? 0;
}
