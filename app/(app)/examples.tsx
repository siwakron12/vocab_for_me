"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getExamples, regenerateExamples } from "@/app/actions";
import type { Example, ExamplesStatus } from "@/db/schema";
import { PENDING_STALE_MS } from "@/lib/constants";
import { SpeakButtons } from "./speak";

type Props = {
  id: string;
  word: string;
  status: ExamplesStatus;
  examples: Example[];
  updatedAt: string | null;
};

const POLL_MS = 2500;
const POLL_LIMIT_MS = 60_000;

/** แสดงประโยคตัวอย่าง ถ้ายังสร้างไม่เสร็จจะเช็กซ้ำเองจนกว่าจะได้ */
export function Examples({ id, word, status: s0, examples: e0, updatedAt: u0 }: Props) {
  const [status, setStatus] = useState(s0);
  const [examples, setExamples] = useState(e0);
  const [updatedAt, setUpdatedAt] = useState(u0);
  const [busy, setBusy] = useState(false);
  const [pollStart, setPollStart] = useState(() => Date.now());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const stale = status === "pending" && (!updatedAt || Date.now() - Date.parse(updatedAt) > PENDING_STALE_MS);
  const waiting = status === "pending" && !stale;

  // ระหว่างรอ AI: ถามสถานะซ้ำทุก 2.5 วินาที สูงสุด 1 นาที
  useEffect(() => {
    if (!waiting) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const r = await getExamples(id);
        if (!mounted.current || !r) return;
        setStatus(r.status);
        setExamples(r.examples);
        setUpdatedAt(r.updatedAt);
        if (r.status === "pending" && Date.now() - pollStart < POLL_LIMIT_MS) timer = setTimeout(tick, POLL_MS);
      } catch {
        if (Date.now() - pollStart < POLL_LIMIT_MS) timer = setTimeout(tick, POLL_MS * 2);
      }
    };
    timer = setTimeout(tick, POLL_MS);
    return () => clearTimeout(timer);
  }, [waiting, id, pollStart]);

  const regenerate = useCallback(async () => {
    setBusy(true);
    try {
      await regenerateExamples(id);
      setStatus("pending");
      setUpdatedAt(new Date().toISOString());
      setPollStart(Date.now());
    } finally {
      setBusy(false);
    }
  }, [id]);

  if (waiting) {
    return (
      <div className="ex ex-wait" aria-live="polite">
        <span className="dot" /> กำลังสร้างประโยคตัวอย่าง…
      </div>
    );
  }

  if (status !== "done" || examples.length === 0) {
    const label = status === "none" ? "สร้างประโยคตัวอย่าง" : "สร้างไม่สำเร็จ ลองใหม่";
    return (
      <div className="ex">
        <button className="btn sm" onClick={regenerate} disabled={busy}>
          {busy ? "กำลังส่ง…" : label}
        </button>
      </div>
    );
  }

  return (
    <div className="ex">
      <ol className="ex-list">
        {examples.map((e, i) => (
          <li key={i}>
            <div className="ex-en">
              {highlight(e.en, word)} <SpeakButtons text={e.en} size="sm" />
            </div>
            <div className="ex-th">{e.th}</div>
            {e.note && <div className="ex-note">{e.note}</div>}
          </li>
        ))}
      </ol>
      <button className="linkbtn" onClick={regenerate} disabled={busy}>
        {busy ? "กำลังส่ง…" : "สร้างตัวอย่างใหม่"}
      </button>
    </div>
  );
}

/** ทำตัวหนาให้คำศัพท์ในประโยค (รวมรูปที่เติม -s/-ed/-ing) */
function highlight(sentence: string, word: string) {
  const parts = word
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (parts.length === 0) return sentence;
  // อนุญาตให้คำแรกของวลีมีคำลงท้ายต่างกันได้ เช่น figure out → figured out
  const pattern = new RegExp(`\\b(${parts[0]}\\w*${parts.slice(1).map((p) => `\\s+${p}`).join("")})`, "gi");
  const pieces = sentence.split(pattern);
  return pieces.map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : p));
}
