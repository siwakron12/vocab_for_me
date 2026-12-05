import type { ReviewStatus } from "@/db/schema";
import { addDays } from "./date";

// ระยะห่างการทบทวน (วัน) ตามจำนวนครั้งที่จำได้ติดต่อกัน
// จำได้ครั้งที่ 1 → อีก 1 วัน, ครั้งที่ 2 → 3 วัน, ... สูงสุด 120 วัน
export const INTERVALS = [1, 3, 7, 14, 30, 60, 120];

// จำได้ติดต่อกันกี่ครั้งถึงนับว่า "จำได้ดีแล้ว"
const KNOWN_AT_STREAK = 4;

export type ReviewResult = "remembered" | "forgot";

export function schedule(
  card: { streak: number; lapses: number },
  result: ReviewResult,
  todayStr: string,
): {
  streak: number;
  intervalDays: number;
  lapses: number;
  dueOn: string;
  status: ReviewStatus;
} {
  if (result === "remembered") {
    const streak = card.streak + 1;
    const intervalDays = INTERVALS[Math.min(streak - 1, INTERVALS.length - 1)];
    return {
      streak,
      intervalDays,
      lapses: card.lapses,
      dueOn: addDays(todayStr, intervalDays),
      status: streak >= KNOWN_AT_STREAK ? "known" : "learning",
    };
  }
  // ลืม: เริ่มนับใหม่ และให้ถึงกำหนดวันนี้เลย
  // ในรอบทบทวน คำนี้จะถูกวนกลับมาท้ายคิวจนกว่าจะจำได้
  return {
    streak: 0,
    intervalDays: 0,
    lapses: card.lapses + 1,
    dueOn: todayStr,
    status: "learning",
  };
}
