"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { getPronunciation, regeneratePronunciation } from "@/app/actions";
import type { ExamplesStatus, Pronunciation as Pron } from "@/db/schema";
import { PENDING_STALE_MS } from "@/lib/constants";

type Props = {
  id: string;
  status: ExamplesStatus;
  pronunciation: Pron | null;
  updatedAt: string | null;
  /** แสดงทริคการออกเสียงด้วยไหม */
  showTip?: boolean;
};

const POLL_MS = 2500;
const POLL_LIMIT_MS = 60_000;

/** คำอ่านภาษาไทย เช่น คัมฟ์-เตอ-เบิ้ล (พยางค์ที่เน้นเป็นตัวหนา) */
export function Pronunciation({ id, status: s0, pronunciation: p0, updatedAt: u0, showTip = true }: Props) {
  const [status, setStatus] = useState(s0);
  const [pron, setPron] = useState(p0);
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
        const r = await getPronunciation(id);
        if (!mounted.current || !r) return;
        setStatus(r.status);
        setPron(r.pronunciation);
        setUpdatedAt(r.updatedAt);
        if (r.status === "pending" && Date.now() - pollStart < POLL_LIMIT_MS) timer = setTimeout(tick, POLL_MS);
      } catch {
        if (Date.now() - pollStart < POLL_LIMIT_MS) timer = setTimeout(tick, POLL_MS * 2);
      }
    };
    timer = setTimeout(tick, POLL_MS);
    return () => clearTimeout(timer);
  }, [waiting, id, pollStart]);

  const regenerate = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      setBusy(true);
      try {
        await regeneratePronunciation(id);
        setStatus("pending");
        setUpdatedAt(new Date().toISOString());
        setPollStart(Date.now());
      } finally {
        setBusy(false);
      }
    },
    [id],
  );

  if (waiting) {
    return (
      <div className="pron pron-wait" aria-live="polite">
        <span className="dot" /> กำลังสร้างคำอ่าน…
      </div>
    );
  }

  if (status !== "done" || !pron) {
    return (
      <div className="pron">
        <button className="linkbtn" onClick={regenerate} disabled={busy}>
          {busy ? "กำลังส่ง…" : status === "failed" ? "สร้างคำอ่านไม่สำเร็จ ลองใหม่" : "สร้างคำอ่านไทย"}
        </button>
      </div>
    );
  }

  return (
    <div className="pron">
      <div className="pron-line">
        <span className="pron-th" aria-label="คำอ่านภาษาไทย">
          {pron.parts.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              {part.syllables.map((syl, j) => (
                <Fragment key={j}>
                  {j > 0 && <span className="pron-sep">-</span>}
                  {syl.stressed ? <strong>{syl.th}</strong> : <span>{syl.th}</span>}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </span>
        {pron.ipa && <span className="pron-ipa">{pron.ipa}</span>}
      </div>
      {showTip && pron.tip && <div className="pron-tip">💡 {pron.tip}</div>}
      <button className="linkbtn" onClick={regenerate} disabled={busy}>
        {busy ? "กำลังส่ง…" : "สร้างคำอ่านใหม่"}
      </button>
    </div>
  );
}
