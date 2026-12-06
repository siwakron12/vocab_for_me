"use client";

import { useEffect, useState } from "react";

// อ่านออกเสียงด้วย Web Speech API ที่มีในเบราว์เซอร์ ฟรี ไม่ต้องใช้ server

export type Accent = "en-US" | "en-GB";
const ACCENT_KEY = "vocab-accent";
export const SLOW_RATE = 0.7;

// เสียงที่ฟังเป็นธรรมชาติ เรียงตามลำดับที่อยากได้ก่อน (ชื่อขึ้นกับระบบปฏิบัติการ)
const PREFERRED = [
  /natural/i, // Microsoft ... Online (Natural) บน Edge
  /google/i, // Chrome / Android
  /samantha|ava|allison|evan|nathan|zoe/i, // macOS / iOS (US)
  /daniel|kate|serena|arthur|martha/i, // macOS / iOS (UK)
  /aria|jenny|guy|libby|sonia|ryan/i, // Windows
];

export function speechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function getAccent(): Accent {
  try {
    return localStorage.getItem(ACCENT_KEY) === "en-GB" ? "en-GB" : "en-US";
  } catch {
    return "en-US";
  }
}

export function setAccent(a: Accent) {
  try {
    localStorage.setItem(ACCENT_KEY, a);
  } catch {}
}

function pickVoice(accent: Accent): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  const lang = accent.toLowerCase();
  const exact = voices.filter((v) => v.lang.replace("_", "-").toLowerCase() === lang);
  const pool = exact.length ? exact : voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  for (const re of PREFERRED) {
    const v = pool.find((x) => re.test(x.name));
    if (v) return v;
  }
  return pool.find((v) => v.localService) ?? pool[0];
}

/** อ่านข้อความ (หยุดเสียงที่กำลังพูดอยู่ก่อน) */
export function speak(text: string, opts: { slow?: boolean; onEnd?: () => void } = {}) {
  if (!speechSupported() || !text.trim()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const accent = getAccent();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = accent;
  const voice = pickVoice(accent);
  if (voice) u.voice = voice;
  u.rate = opts.slow ? SLOW_RATE : 0.95;
  u.onend = u.onerror = () => opts.onEnd?.();
  synth.speak(u);
}

// รายการเสียงบางเบราว์เซอร์โหลดช้า เรียกครั้งแรกไว้ก่อนให้พร้อม
function useWarmVoices() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!speechSupported()) return;
    setOk(true);
    const synth = window.speechSynthesis;
    synth.getVoices();
    const onChange = () => synth.getVoices();
    synth.addEventListener?.("voiceschanged", onChange);
    return () => synth.removeEventListener?.("voiceschanged", onChange);
  }, []);
  return ok;
}

/** ปุ่มฟังเสียง 🔊 และฟังช้า 🐢 */
export function SpeakButtons({ text, size = "md" }: { text: string; size?: "sm" | "md" }) {
  const supported = useWarmVoices();
  const [playing, setPlaying] = useState<"" | "normal" | "slow">("");
  if (!supported) return null;

  const play = (mode: "normal" | "slow") => (e: React.MouseEvent) => {
    e.stopPropagation();
    setPlaying(mode);
    speak(text, { slow: mode === "slow", onEnd: () => setPlaying("") });
  };

  return (
    <span className={`speak ${size}`}>
      <button
        type="button"
        className={playing === "normal" ? "on" : ""}
        onClick={play("normal")}
        aria-label={`ฟังเสียง: ${text}`}
        title="ฟังเสียง"
      >
        🔊
      </button>
      <button
        type="button"
        className={playing === "slow" ? "on" : ""}
        onClick={play("slow")}
        aria-label={`ฟังช้า: ${text}`}
        title="ฟังช้า"
      >
        🐢
      </button>
    </span>
  );
}

/** สลับสำเนียงอเมริกัน / อังกฤษ (จำไว้ในเบราว์เซอร์นี้) */
export function AccentToggle() {
  const supported = useWarmVoices();
  const [accent, setA] = useState<Accent>("en-US");
  useEffect(() => setA(getAccent()), []);
  if (!supported) return null;

  const choose = (a: Accent) => {
    setAccent(a);
    setA(a);
    speak("Hello, how are you?");
  };

  return (
    <span className="accent" role="group" aria-label="สำเนียง">
      <button type="button" aria-pressed={accent === "en-US"} onClick={() => choose("en-US")}>
        US
      </button>
      <button type="button" aria-pressed={accent === "en-GB"} onClick={() => choose("en-GB")}>
        UK
      </button>
    </span>
  );
}
