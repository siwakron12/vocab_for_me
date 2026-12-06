import type { Example } from "@/db/schema";

// เรียก Groq (API แบบเดียวกับ OpenAI) เพื่อสร้างประโยคตัวอย่าง
// ใช้ Structured Outputs แบบ strict ให้ได้ JSON ตามรูปแบบที่กำหนดเสมอ

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
export const EXAMPLE_COUNT = 3;

const SYSTEM_PROMPT = `คุณคือครูสอนภาษาอังกฤษให้คนไทยระดับ B1 หน้าที่ของคุณคือยกตัวอย่างประโยคที่ใช้คำศัพท์ที่ผู้เรียนจดไว้

ผู้เรียนจะส่งมา 2 อย่าง:
- word: คำศัพท์หรือวลีภาษาอังกฤษ
- meaning: ความหมายที่ผู้เรียนเขียนเองเป็นภาษาไทย

กติกา:
1. เขียนประโยคตัวอย่าง ${EXAMPLE_COUNT} ประโยค ที่ใช้ word ใน "ความหมายเดียวกับ meaning" เท่านั้น ถ้าคำนั้นมีหลายความหมาย ให้ยึดตาม meaning
2. เป็นสถานการณ์ที่เจอได้จริงในชีวิตประจำวัน และให้แต่ละประโยคต่างสถานการณ์กัน เช่น ที่ทำงาน คุยกับเพื่อน แชต/โซเชียล ซื้อของ เดินทาง ดูซีรีส์
3. ประโยคสั้นและง่าย ยาว 6–15 คำ ใช้คำศัพท์ระดับ B1 เป็นภาษาพูดที่เจ้าของภาษาใช้จริง ไม่ใช่ภาษาตำรา
4. ใช้ word ตามรูปที่ถูกไวยากรณ์ได้ (เช่น เติม -s, -ed, -ing) ถ้าเป็นวลีหรือ phrasal verb ให้ใช้ทั้งวลี
5. en: ประโยคภาษาอังกฤษ
6. th: คำแปลภาษาไทยที่เป็นธรรมชาติแบบที่คนไทยพูดจริง ไม่แปลตรงตัวทีละคำ
7. note: อธิบายเป็นภาษาไทย 1 ประโยคสั้น ๆ ว่า word ในประโยคนี้หมายถึงอะไร หรือใช้ในสถานการณ์แบบไหน
8. ห้ามใช้ markdown หรือเครื่องหมายพิเศษ
9. ถ้า word ไม่ใช่ภาษาอังกฤษหรือไม่มีความหมาย ให้ยกตัวอย่างจาก meaning ให้ดีที่สุดเท่าที่ทำได้`;

const SCHEMA = {
  type: "object",
  properties: {
    examples: {
      type: "array",
      items: {
        type: "object",
        properties: {
          en: { type: "string" },
          th: { type: "string" },
          note: { type: "string" },
        },
        required: ["en", "th", "note"],
        additionalProperties: false,
      },
    },
  },
  required: ["examples"],
  additionalProperties: false,
} as const;

export class AiError extends Error {}

export async function generateExamples(word: string, meaning: string): Promise<Example[]> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiError("ไม่พบ GROQ_API_KEY");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.7,
      reasoning_effort: "low",
      include_reasoning: false,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: JSON.stringify({ word, meaning }) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "vocab_examples", strict: true, schema: SCHEMA },
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new AiError(`Groq ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new AiError("Groq ไม่ส่งข้อความกลับมา");

  return parseExamples(content);
}

/** ตรวจและทำความสะอาดผลลัพธ์จาก AI */
export function parseExamples(content: string): Example[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new AiError("ผลลัพธ์ไม่ใช่ JSON");
  }
  const list = (parsed as { examples?: unknown })?.examples;
  if (!Array.isArray(list)) throw new AiError("ผลลัพธ์ไม่มี examples");

  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const examples = list
    .map((e) => ({ en: clean(e?.en, 300), th: clean(e?.th, 300), note: clean(e?.note, 300) }))
    .filter((e) => e.en && e.th)
    .slice(0, EXAMPLE_COUNT);

  if (examples.length === 0) throw new AiError("ไม่มีประโยคตัวอย่างที่ใช้ได้");
  return examples;
}
