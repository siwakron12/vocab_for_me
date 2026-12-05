import { getDueCards, getTodayCards } from "@/lib/queries";
import { Reviewer } from "./reviewer";

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  const practice = mode === "today";
  const cards = practice ? await getTodayCards() : await getDueCards();
  // key ใหม่ทุกครั้งที่เข้าหน้า เพื่อเริ่มรอบใหม่จากข้อมูลล่าสุด
  return <Reviewer key={`${mode}-${Date.now()}`} cards={cards} practice={practice} />;
}
