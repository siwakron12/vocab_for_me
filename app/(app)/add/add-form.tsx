"use client";

import { useActionState, useEffect, useRef } from "react";
import { addWord, type FormState } from "@/app/actions";

export function AddForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addWord, {});
  const formRef = useRef<HTMLFormElement>(null);
  const wordRef = useRef<HTMLInputElement>(null);
  const meaningRef = useRef<HTMLTextAreaElement>(null);

  // บันทึกสำเร็จ: ล้างฟอร์มแล้วกลับไปช่องคำศัพท์ เพื่อเพิ่มคำต่อไปได้ทันที
  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      wordRef.current?.focus();
    }
  }, [state.at, state.ok]);

  return (
    <form ref={formRef} action={action}>
      <label htmlFor="word">คำศัพท์ (Word)</label>
      <input
        ref={wordRef}
        id="word"
        name="word"
        autoFocus
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="เช่น figure out"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            meaningRef.current?.focus();
          }
        }}
      />
      <label htmlFor="meaning">ความหมาย (Meaning)</label>
      <textarea
        ref={meaningRef}
        id="meaning"
        name="meaning"
        placeholder="เขียนแบบที่คุณเข้าใจ เช่น คิดออก, หาทางแก้ได้"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            formRef.current?.requestSubmit();
          }
        }}
      />
      <div style={{ marginTop: 16 }}>
        <button className="btn primary block" disabled={pending}>
          {pending ? "กำลังบันทึก…" : "บันทึก"}
        </button>
      </div>
      {state.error && <p className="msg error">{state.error}</p>}
      {state.ok && !pending && <p className="msg ok">{state.ok}</p>}
    </form>
  );
}
