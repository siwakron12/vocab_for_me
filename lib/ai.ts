import type { Example, Pronunciation } from "@/db/schema";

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

/** เรียก Groq แบบ Structured Outputs แล้วคืนข้อความ JSON */
async function callGroq(system: string, user: unknown, name: string, schema: object): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiError("ไม่พบ GROQ_API_KEY");

  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.5,
      reasoning_effort: "low",
      include_reasoning: false,
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(user) },
      ],
      response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new AiError(`Groq ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new AiError("Groq ไม่ส่งข้อความกลับมา");
  return content;
}

export async function generateExamples(word: string, meaning: string): Promise<Example[]> {
  const content = await callGroq(SYSTEM_PROMPT, { word, meaning }, "vocab_examples", SCHEMA);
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

/* ---------- คำอ่านภาษาไทย ---------- */

const PRONUNCIATION_PROMPT = `คุณคือครูสอนการออกเสียงภาษาอังกฤษให้คนไทย หน้าที่ของคุณคือเขียนคำอ่านภาษาไทยของคำหรือวลีภาษาอังกฤษ ให้คนไทยอ่านแล้วออกเสียงได้ใกล้เคียงเจ้าของภาษามากที่สุด

ผู้เรียนจะส่ง word มา (คำเดียวหรือวลี) ให้ตอบดังนี้:

1. parts: แยกตามคำภาษาอังกฤษแต่ละคำใน word ตามลำดับ
   - en: คำภาษาอังกฤษคำนั้น
   - syllables: แบ่งพยางค์ตาม "เสียงที่ออกจริง" ไม่ใช่ตามตัวสะกด เช่น comfortable ออกเสียง 3 พยางค์ ไม่ใช่ 4
   - th: เขียนพยางค์นั้นด้วยอักษรไทยให้ใกล้เสียงจริงแบบสำเนียงอเมริกัน
   - เสียงท้ายที่คนไทยมักไม่ออก ให้เขียนไว้ด้วยการันต์ เช่น ไนซ์ (nice), ไฟฟ์ (five), เวิร์คท์ (worked)
   - เสียงที่ไม่ได้เน้นและออกเสียงเบา (schwa) ให้เขียนเป็น เออะ/เตอะ/เบิ้ล ฯลฯ ไม่ใช่ตามตัวสะกด
   - stressed: true เฉพาะพยางค์ที่เน้นเสียงหลักของคำนั้น (คำละ 1 พยางค์ คำพยางค์เดียวก็ true) ยกเว้นคำเล็กในวลีที่ปกติไม่เน้น เช่น a, the, to, of, at ให้เป็น false ทุกพยางค์
2. ipa: IPA สำเนียงอเมริกัน มีเครื่องหมาย ˈ หน้าพยางค์ที่เน้น ครอบด้วย / /
3. tip: ทริคภาษาไทย 1 ประโยคสั้น ๆ ชี้จุดที่คนไทยมักออกเสียงคำนี้ผิด เช่น ลืมเสียงท้าย, th, v กับ w, r กับ l, z, sh กับ ch, ตัวอักษรที่ไม่ออกเสียง, เน้นผิดพยางค์, ออกเสียงเกินพยางค์ ถ้าไม่มีจุดพิเศษให้บอกว่าเน้นพยางค์ไหน
4. ห้ามใช้ markdown

ตัวอย่าง:
- comfortable → syllables: คัมฟ์ (stressed), เตอ, เบิ้ล; ipa: /ˈkʌmf.tɚ.bəl/; tip: ออกเสียงแค่ 3 พยางค์ ไม่ใช่ คอม-ฟอร์-เท-เบิ้ล
- figure out → figure: ฟิก (stressed), เกอร์; out: เอาท์ (stressed); ipa: /ˈfɪɡ.jɚ ˈaʊt/; tip: พูดติดกันเป็น ฟิก-เกอ-เรา-ท์ และอย่าลืมเสียง t ท้ายคำ out`;

const PRONUNCIATION_SCHEMA = {
  type: "object",
  properties: {
    parts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          en: { type: "string" },
          syllables: {
            type: "array",
            items: {
              type: "object",
              properties: { th: { type: "string" }, stressed: { type: "boolean" } },
              required: ["th", "stressed"],
              additionalProperties: false,
            },
          },
        },
        required: ["en", "syllables"],
        additionalProperties: false,
      },
    },
    ipa: { type: "string" },
    tip: { type: "string" },
  },
  required: ["parts", "ipa", "tip"],
  additionalProperties: false,
} as const;

export async function generatePronunciation(word: string): Promise<Pronunciation> {
  const content = await callGroq(PRONUNCIATION_PROMPT, { word }, "thai_pronunciation", PRONUNCIATION_SCHEMA);
  return parsePronunciation(content);
}

export function parsePronunciation(content: string): Pronunciation {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new AiError("ผลลัพธ์ไม่ใช่ JSON");
  }
  const p = parsed as { parts?: unknown; ipa?: unknown; tip?: unknown };
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const parts = (Array.isArray(p.parts) ? p.parts : [])
    .slice(0, 12)
    .map((x) => ({
      en: str(x?.en, 60),
      syllables: (Array.isArray(x?.syllables) ? x.syllables : [])
        .slice(0, 12)
        .map((y: { th?: unknown; stressed?: unknown }) => ({ th: str(y?.th, 30), stressed: y?.stressed === true }))
        .filter((y: { th: string }) => y.th),
    }))
    .filter((x) => x.syllables.length > 0);

  if (parts.length === 0) throw new AiError("ไม่มีคำอ่านที่ใช้ได้");
  return { parts, ipa: str(p.ipa, 120), tip: str(p.tip, 300) };
}
