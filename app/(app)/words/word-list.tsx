"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadMoreWords } from "@/app/actions";
import type { WordListItem } from "@/lib/queries";
import { WordItem } from "./word-item";

export function WordList({
  q,
  initialItems,
  initialCursor,
}: {
  q: string;
  initialItems: WordListItem[];
  initialCursor: string | null;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (!cursor || busy.current) return;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const next = await loadMoreWords(q, cursor);
      setItems((prev) => {
        // กันคำซ้ำ เผื่อมีการเพิ่มหรือลบระหว่างเลื่อน
        const seen = new Set(prev.map((w) => w.id));
        return [...prev, ...next.items.filter((w) => !seen.has(w.id))];
      });
      setCursor(next.nextCursor);
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [cursor, q]);

  // เลื่อนใกล้ถึงท้ายรายการ → โหลดหน้าถัดไปอัตโนมัติ
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || failed) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), {
      rootMargin: "600px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, failed, loadMore]);

  return (
    <>
      <ul className="list">
        {items.map((w) => (
          <WordItem key={w.id} word={w} />
        ))}
      </ul>

      <div ref={sentinel} className="more">
        {loading && <span className="muted">กำลังโหลด…</span>}
        {failed && (
          <button className="btn sm" onClick={loadMore}>
            โหลดไม่สำเร็จ ลองอีกครั้ง
          </button>
        )}
        {!cursor && items.length > 30 && <span className="muted">แสดงครบทุกคำแล้ว</span>}
      </div>
    </>
  );
}
