import Link from "next/link";
import { listWords } from "@/lib/queries";
import { WordItem } from "./word-item";

export default async function WordsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const rows = await listWords(q);

  return (
    <>
      <h1>คำศัพท์ทั้งหมด</h1>
      <form className="search" role="search">
        <input name="q" defaultValue={q} placeholder="ค้นหาคำหรือความหมาย" aria-label="ค้นหา" />
        <button className="btn">ค้นหา</button>
      </form>

      {q && (
        <p className="muted">
          พบ {rows.length} คำสำหรับ “{q}” · <Link href="/words">ล้างการค้นหา</Link>
        </p>
      )}

      {rows.length === 0 && !q && (
        <p className="muted">
          ยังไม่มีคำศัพท์ <Link href="/add">เพิ่มคำแรก</Link>
        </p>
      )}

      <ul className="list">
        {rows.map((w) => (
          <WordItem
            key={w.id}
            word={{
              id: w.id,
              word: w.word,
              meaning: w.meaning,
              status: w.status,
              dueOn: w.dueOn,
              createdOn: w.createdOn,
            }}
          />
        ))}
      </ul>
    </>
  );
}
