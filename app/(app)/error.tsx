"use client";

// แสดงเมื่อหน้าใดโหลดไม่สำเร็จ เช่น ต่อฐานข้อมูลไม่ได้
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <>
      <h1>โหลดข้อมูลไม่สำเร็จ</h1>
      <p className="muted">
        มักเกิดจากต่อฐานข้อมูลไม่ได้ ตรวจว่า DATABASE_URL บน Vercel เป็น Transaction pooler (port 6543)
        แล้ว Redeploy อีกครั้ง
      </p>
      {error.digest && (
        <p className="muted" style={{ fontSize: 13 }}>
          รหัสอ้างอิง: {error.digest} (ค้นหารหัสนี้ใน Vercel → Logs เพื่อดูรายละเอียด)
        </p>
      )}
      <button className="btn primary" onClick={reset} style={{ marginTop: 12 }}>
        ลองใหม่
      </button>
    </>
  );
}
