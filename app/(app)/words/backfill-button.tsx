"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { backfillExamples } from "@/app/actions";

/** สร้างประโยคตัวอย่างและคำอ่านให้คำที่ยังไม่มี (เช่น คำที่เพิ่มก่อนมีฟีเจอร์นี้) */
export function BackfillButton({ missing }: { missing: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");

  return (
    <div className="backfill">
      <span className="muted">{missing} คำยังไม่มีประโยคตัวอย่างหรือคำอ่าน</span>
      <button
        className="btn sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const { queued } = await backfillExamples();
            setMsg(
              missing > queued
                ? `กำลังสร้าง ${queued} คำ เสร็จแล้วกดอีกครั้งสำหรับคำที่เหลือ`
                : `กำลังสร้าง ${queued} คำ ใช้เวลาประมาณ ${Math.ceil((queued * 3) / 60)} นาที`,
            );
            router.refresh();
          })
        }
      >
        {pending ? "กำลังส่ง…" : "สร้างให้ทั้งหมด"}
      </button>
      {msg && <span className="msg ok" style={{ margin: 0 }}>{msg}</span>}
    </div>
  );
}
