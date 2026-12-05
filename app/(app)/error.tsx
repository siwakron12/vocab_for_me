"use client";

import { useEffect } from "react";

// แสดงเมื่อหน้าใดโหลดไม่สำเร็จ
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  // หลัง deploy เวอร์ชันใหม่ แท็บที่เปิดค้างไว้จะยังใช้โค้ดเวอร์ชันเก่า กดปุ่มแล้วจะเกิด error
  // แก้ได้ด้วยการโหลดหน้าใหม่ทั้งหน้า
  const stale = /server action|failed to fetch|chunk|loading .* failed/i.test(error.message ?? "");

  return (
    <>
      <h1>โหลดข้อมูลไม่สำเร็จ</h1>
      <p className="muted">
        {stale
          ? "แอปเพิ่งอัปเดตเป็นเวอร์ชันใหม่ โหลดหน้าใหม่แล้วใช้ต่อได้เลย"
          : "ลองโหลดหน้าใหม่อีกครั้ง ถ้ายังเป็นอยู่ ให้ดูรายละเอียดใน Vercel → Logs"}
      </p>
      {error.digest && (
        <p className="muted" style={{ fontSize: 13 }}>
          รหัสอ้างอิง: {error.digest}
        </p>
      )}
      <button className="btn primary" onClick={() => window.location.reload()} style={{ marginTop: 12 }}>
        โหลดหน้าใหม่
      </button>
    </>
  );
}
