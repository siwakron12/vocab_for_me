"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { recordReview } from "@/app/actions";
import type { ExamplesData } from "@/lib/queries";
import type { ReviewResult } from "@/lib/srs";
import { Examples } from "../examples";
import { Pronunciation } from "../pronunciation";
import { SpeakButtons, speak } from "../speak";

type Card = { id: string; word: string; meaning: string } & ExamplesData;

export function Reviewer({ cards, practice = false }: { cards: Card[]; practice?: boolean }) {
  const total = cards.length;
  const [queue, setQueue] = useState<Card[]>(cards);
  const [revealed, setRevealed] = useState(false);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [firstTry, setFirstTry] = useState(0); // จำได้ตั้งแต่ครั้งแรก
  const [forgotIds, setForgotIds] = useState<Set<string>>(new Set());
  const [saveError, setSaveError] = useState(false);

  // ส่งผลไป server ตามลำดับ (ไม่ให้ผลของคำเดียวกันสลับลำดับกัน) โดยไม่ต้องรอก่อนแสดงคำถัดไป
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const send = (id: string, result: ReviewResult) => {
    if (practice) return; // โหมดฝึก: ไม่บันทึกผล ตารางทบทวนไม่เปลี่ยน
    chain.current = chain.current
      .then(() => recordReview(id, result))
      .catch(() => setSaveError(true));
  };

  const current = queue[0];

  const answer = useCallback(
    (result: ReviewResult) => {
      if (!current || !revealed) return;
      send(current.id, result);
      setRevealed(false);

      if (result === "forgot") {
        setForgotIds((s) => new Set(s).add(current.id));
        // ลืม: วนกลับไปท้ายคิว จนกว่าจะจำได้
        setQueue((q) => [...q.slice(1), q[0]]);
      } else {
        if (!forgotIds.has(current.id)) setFirstTry((n) => n + 1);
        setDoneIds((s) => new Set(s).add(current.id));
        setQueue((q) => q.slice(1));
      }
    },
    [current, revealed, forgotIds],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "s" || e.key === "S") {
        // s = ฟังเสียง, Shift+S = ฟังช้า
        if (current) speak(current.word, { slow: e.shiftKey });
      } else if ((e.key === " " || e.key === "Enter") && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && (e.key === "1" || e.key === "ArrowLeft")) answer("forgot");
      else if (revealed && (e.key === "2" || e.key === "ArrowRight")) answer("remembered");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, answer, current]);

  if (total === 0) {
    return (
      <>
        <h1>{practice ? "วันนี้ยังไม่ได้เพิ่มคำ" : "ไม่มีคำที่ต้องทบทวน"}</h1>
        <p className="muted">
          {practice ? "เพิ่มคำศัพท์ก่อน แล้วกลับมาฝึกได้" : "วันนี้ทบทวนครบแล้ว หรือยังไม่มีคำที่ถึงกำหนด"}
        </p>
        <div className="actions" style={{ marginTop: 16 }}>
          <Link href="/add" className="btn primary block">
            + เพิ่มคำศัพท์
          </Link>
          <Link href="/" className="btn block">
            กลับหน้าแรก
          </Link>
        </div>
      </>
    );
  }

  if (!current) {
    return (
      <>
        <h1>{practice ? "ฝึกครบแล้ว 🎉" : "ทบทวนครบแล้ว 🎉"}</h1>
        {practice && (
          <p className="muted">ผลรอบนี้ไม่ถูกบันทึก คำเหล่านี้จะขึ้นให้ทบทวนจริงพรุ่งนี้</p>
        )}
        <div className="stats">
          <div className="stat hl">
            <b>{total}</b>
            <span>คำที่ทบทวน</span>
          </div>
          <div className="stat">
            <b>{firstTry}</b>
            <span>จำได้ครั้งแรก</span>
          </div>
          <div className="stat">
            <b>{forgotIds.size}</b>
            <span>เคยลืมในรอบนี้</span>
          </div>
        </div>
        {saveError && <p className="msg error">บันทึกผลบางคำไม่สำเร็จ ลองเชื่อมต่ออินเทอร์เน็ตแล้วทบทวนใหม่</p>}
        <Link href="/" className="btn primary block">
          กลับหน้าแรก
        </Link>
      </>
    );
  }

  const pct = Math.round((doneIds.size / total) * 100);

  return (
    <>
      <div className="progress" aria-hidden>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="muted" style={{ fontSize: 14 }}>
        {practice && "โหมดฝึกคำวันนี้ (ไม่บันทึกผล) · "}
        {doneIds.size} / {total} คำ
        {queue.length > total - doneIds.size && ` · วนซ้ำคำที่ลืม`}
      </div>

      <div className="card" aria-live="polite">
        <div className="w">{current.word}</div>
        <Pronunciation
          key={`p-${current.id}`}
          id={current.id}
          status={current.pronunciationStatus}
          pronunciation={current.pronunciation}
          updatedAt={current.pronunciationUpdatedAt}
          showTip={revealed}
        />
        <SpeakButtons text={current.word} />
        {revealed ? (
          <>
            <div className="m">{current.meaning}</div>
            <Examples
              key={current.id}
              id={current.id}
              word={current.word}
              status={current.examplesStatus}
              examples={current.examples}
              updatedAt={current.examplesUpdatedAt}
            />
          </>
        ) : (
          <div className="hint">ลองนึกความหมายก่อน แล้วค่อยเปิดดู</div>
        )}
      </div>

      {revealed ? (
        <div className="answer">
          <button className="btn forgot" onClick={() => answer("forgot")}>
            Forgot · จำไม่ได้
          </button>
          <button className="btn primary" onClick={() => answer("remembered")}>
            Remembered · จำได้
          </button>
        </div>
      ) : (
        <button className="btn primary block" onClick={() => setRevealed(true)} autoFocus>
          Reveal · เปิดดูความหมาย
        </button>
      )}
      <p className="kbd">คีย์ลัด: Space = เปิดดู · 1 = จำไม่ได้ · 2 = จำได้ · S = ฟังเสียง · Shift+S = ฟังช้า</p>
      {saveError && <p className="msg error">บันทึกผลบางคำไม่สำเร็จ</p>}
    </>
  );
}
