import Link from "next/link";
import { getStats } from "@/lib/queries";

export default async function Dashboard() {
  const s = await getStats();

  return (
    <>
      <h1>ทบทวนวันนี้</h1>
      <div className="stats">
        <div className="stat hl">
          <b>{s.due}</b>
          <span>ต้องทบทวน</span>
        </div>
        <div className="stat">
          <b>{s.addedToday}</b>
          <span>เพิ่มวันนี้</span>
        </div>
        <div className="stat">
          <b>{s.total}</b>
          <span>ทั้งหมด</span>
        </div>
      </div>

      <div className="actions">
        <Link
          href="/review"
          className="btn primary block"
          aria-disabled={s.due === 0}
          tabIndex={s.due === 0 ? -1 : undefined}
        >
          {s.due === 0 ? "วันนี้ทบทวนครบแล้ว" : `เริ่มทบทวน (${s.due} คำ)`}
        </Link>
        {s.addedToday > 0 && (
          <Link href="/review?mode=today" className="btn block">
            ฝึกคำที่เพิ่มวันนี้ ({s.addedToday} คำ)
          </Link>
        )}
        <Link href="/add" className="btn block">
          + เพิ่มคำศัพท์
        </Link>
      </div>

      {s.total > 0 && (
        <p className="muted" style={{ marginTop: 20 }}>
          จำได้ดีแล้ว {s.known} จาก {s.total} คำ
        </p>
      )}
      {s.total === 0 && (
        <p className="muted" style={{ marginTop: 20 }}>
          ยังไม่มีคำศัพท์ เริ่มจากเพิ่มคำที่เจอวันนี้ แล้วพรุ่งนี้กลับมาทบทวน
        </p>
      )}
    </>
  );
}
