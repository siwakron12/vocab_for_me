# คลังศัพท์: Vocabulary Review App

แอปจดและทบทวนคำศัพท์ภาษาอังกฤษสำหรับใช้คนเดียว ไม่มีระบบล็อกอิน เปิดมาใช้ได้เลย
ลำดับการใช้: **Add → Review → Reveal → Remembered / Forgot**

- **Next.js 16** (App Router + Server Actions) โปรเจกต์เดียว ไม่ต้องมี backend แยก
- **Supabase**: ใช้เป็นฐานข้อมูล Postgres อย่างเดียว
- **Drizzle ORM**: ใช้กำหนด schema, ทำ migration และเขียน query ทั้งหมด
- **Vercel**: ใช้ deploy

## โครงสร้าง

```
app/
  (app)/            ทุกหน้าของแอป
    page.tsx        Dashboard: ทั้งหมด / ต้องทบทวน / เพิ่มวันนี้ / ปุ่มเริ่มทบทวน
    add/            เพิ่มคำ (บันทึกแล้วล้างฟอร์ม พิมพ์คำต่อไปได้ทันที)
    words/          รายการคำ + ค้นหา + แก้ไข + ลบ
    review/         Flashcard: Reveal → Remembered / Forgot + progress
  actions.ts        Server Actions ทั้งหมด (เพิ่ม/แก้/ลบคำ, บันทึกผลทบทวน)
db/schema.ts        ตาราง words (Drizzle)
db/index.ts         การเชื่อมต่อ Postgres
lib/srs.ts          อัลกอริทึม Spaced Repetition
lib/queries.ts      query สำหรับ dashboard, คิวทบทวน, ค้นหา
drizzle/            ไฟล์ migration SQL
```

## ระบบทบทวน (SRS)

| ผล | สิ่งที่เกิดขึ้น |
|---|---|
| คำใหม่ | เริ่มให้ทบทวน**พรุ่งนี้** |
| Remembered | ทบทวนครั้งถัดไปในอีก 1 → 3 → 7 → 14 → 30 → 60 → 120 วัน |
| Forgot | นับใหม่ คำจะวนกลับมาท้ายคิวในรอบนั้นจนกว่าจะตอบว่าจำได้ แล้วจะกลับมาให้ทบทวนพรุ่งนี้ |

ลำดับในคิว: คำที่เพิ่งลืม → คำที่ถึงรอบ (ค้างนานสุดก่อน) → คำใหม่
คำที่จำได้ติดต่อกัน 4 ครั้งจะมีสถานะ "จำได้แล้ว"

ปรับระยะห่างได้ที่ `INTERVALS` ใน `lib/srs.ts`
ถ้าอยากให้คำใหม่ทบทวนได้ตั้งแต่วันที่เพิ่ม ให้เปลี่ยน `dueOn: addDays(t, 1)` เป็น `dueOn: t` ใน `app/actions.ts`

คีย์ลัดตอนทบทวน: `Space` = เปิดดู, `1` = จำไม่ได้, `2` = จำได้

---

## ติดตั้ง

### 1. สร้างโปรเจกต์ Supabase
1. สร้างโปรเจกต์ใหม่ที่ supabase.com (Region แนะนำ Singapore)
2. กดปุ่ม **Connect** ด้านบน → เลือก **Transaction pooler** (port `6543`) คัดลอก connection string แล้วแทน `[YOUR-PASSWORD]` ด้วยรหัสผ่านฐานข้อมูล

### 2. รันบนเครื่อง
```bash
npm install
cp .env.example .env.local      # แล้วใส่ค่าจริง
npm run db:migrate              # สร้างตาราง words
npm run dev                     # เปิด http://localhost:3000
```

ถ้าแก้ `db/schema.ts` ภายหลัง:
```bash
npm run db:generate   # สร้างไฟล์ migration ใหม่
npm run db:migrate    # นำไปใช้กับฐานข้อมูล
```
(ตอนทดลองจะใช้ `npm run db:push` เพื่อ sync schema ตรง ๆ ก็ได้)

### 3. Deploy บน Vercel
1. Push โค้ดขึ้น GitHub (`.env.local` ถูก ignore ไว้แล้ว)
2. ใน Vercel: Add New → Project → import repo นี้
3. ใส่ Environment Variables 2 ตัวตาม `.env.example`: `DATABASE_URL` และ `APP_TIMEZONE`
4. กด Deploy
5. Region ของ function ถูกตั้งเป็น **Singapore (sin1)** ไว้แล้วใน `vercel.json` ให้อยู่ใกล้ฐานข้อมูล (ถ้าสร้าง Supabase ไว้ region อื่น ให้แก้ในไฟล์นี้ให้ตรงกัน)

## ความปลอดภัย
- แอปนี้**ไม่มีระบบล็อกอิน** ใครรู้ URL ก็เปิดดู เพิ่ม แก้ หรือลบคำศัพท์ได้ ไม่ควรแชร์ลิงก์ของแอป
- ถ้าอยากกันคนอื่นแบบง่าย ๆ ให้เปิด **Vercel Authentication** (Project Settings → Deployment Protection) ซึ่งจะให้เข้าได้เฉพาะคนที่ล็อกอิน Vercel ในทีมของคุณ ไม่ต้องแก้โค้ด
- ตาราง `words` เปิด RLS ไว้โดยไม่มี policy จึงเข้าถึงผ่าน Supabase Data API ไม่ได้ ข้อมูลอ่านเขียนผ่าน Drizzle ฝั่ง server เท่านั้น
- `DATABASE_URL` มีรหัสผ่านฐานข้อมูล ห้ามใส่ `NEXT_PUBLIC_` นำหน้า และห้าม commit `.env.local`
