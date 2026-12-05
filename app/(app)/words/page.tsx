import Link from "next/link";
import { countWords, listWords } from "@/lib/queries";
import { WordList } from "./word-list";

export default async function WordsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  // ดึงหน้าแรกกับจำนวนทั้งหมดพร้อมกัน
  const [first, total] = await Promise.all([listWords(q), countWords(q)]);

  return (
    <>
      <h1>คำศัพท์ทั้งหมด</h1>
      <form className="search" role="search">
        <input name="q" defaultValue={q} placeholder="ค้นหาคำหรือความหมาย" aria-label="ค้นหา" />
        <button className="btn">ค้นหา</button>
      </form>

      {q ? (
        <p className="muted">
          พบ {total} คำสำหรับ “{q}” · <Link href="/words">ล้างการค้นหา</Link>
        </p>
      ) : (
        total > 0 && <p className="muted">ทั้งหมด {total} คำ</p>
      )}

      {total === 0 && !q && (
        <p className="muted">
          ยังไม่มีคำศัพท์ <Link href="/add">เพิ่มคำแรก</Link>
        </p>
      )}

      {/* key ตามคำค้นหา: ค้นหาใหม่ = เริ่มรายการใหม่ */}
      <WordList key={q} q={q} initialItems={first.items} initialCursor={first.nextCursor} />
    </>
  );
}
