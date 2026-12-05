"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteWord, updateWord, type FormState } from "@/app/actions";
import type { WordListItem as Item } from "@/lib/queries";


const STATUS_LABEL = { new: "ยังไม่ทบทวน", learning: "กำลังจำ", known: "จำได้แล้ว" } as const;

function shortDate(day: string) {
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

export function WordItem({ word: initial }: { word: Item }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [state, action, saving] = useActionState<FormState, FormData>(updateWord.bind(null, initial.id), {});
  const [deleting, startDelete] = useTransition();
  const [removed, setRemoved] = useState(false);
  // หลังแก้ไข แสดงค่าใหม่ทันทีโดยไม่ต้องโหลดรายการใหม่
  const word = state.saved ? { ...initial, ...state.saved } : initial;

  useEffect(() => {
    if (state.ok) setMode("view");
  }, [state.at, state.ok]);

  if (removed) return null;

  if (mode === "edit") {
    return (
      <li className="item">
        <form action={action}>
          <label htmlFor={`w-${word.id}`}>คำศัพท์</label>
          <input id={`w-${word.id}`} name="word" defaultValue={word.word} autoFocus />
          <label htmlFor={`m-${word.id}`}>ความหมาย</label>
          <textarea id={`m-${word.id}`} name="meaning" defaultValue={word.meaning} />
          <div className="row">
            <button className="btn primary sm" disabled={saving}>
              {saving ? "กำลังบันทึก…" : "บันทึก"}
            </button>
            <button type="button" className="btn sm" onClick={() => setMode("view")}>
              ยกเลิก
            </button>
          </div>
          {state.error && <p className="msg error">{state.error}</p>}
        </form>
      </li>
    );
  }

  return (
    <li className="item" style={{ opacity: deleting ? 0.4 : 1 }}>
      <div className="item-head">
        <span className="w">{word.word}</span>
        <span className={`badge ${word.status}`}>{STATUS_LABEL[word.status]}</span>
      </div>
      <div className="m">{word.meaning}</div>
      <div className="meta">
        <span>เพิ่ม {shortDate(word.createdOn)}</span>
        <span>ทบทวนครั้งถัดไป {shortDate(word.dueOn)}</span>
      </div>
      <div className="row">
        {mode === "confirm" ? (
          <>
            <span className="muted" style={{ alignSelf: "center", fontSize: 14 }}>
              ลบคำนี้ถาวร?
            </span>
            <button
              className="btn danger sm"
              disabled={deleting}
              onClick={() =>
                startDelete(async () => {
                  await deleteWord(word.id);
                  setRemoved(true);
                })
              }
            >
              ลบเลย
            </button>
            <button className="btn sm" onClick={() => setMode("view")}>
              ไม่ลบ
            </button>
          </>
        ) : (
          <>
            <button className="btn sm" onClick={() => setMode("edit")}>
              แก้ไข
            </button>
            <button className="btn danger sm" onClick={() => setMode("confirm")}>
              ลบ
            </button>
          </>
        )}
      </div>
    </li>
  );
}
