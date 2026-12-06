import { AddForm } from "./add-form";

// เผื่อเวลาให้งานสร้างประโยคตัวอย่างเบื้องหลัง (วินาที)
export const maxDuration = 120;

export default function AddPage() {
  return (
    <>
      <h1>เพิ่มคำศัพท์</h1>
      <AddForm />
      <p className="muted" style={{ marginTop: 20, fontSize: 14 }}>
        กดบันทึกแล้วเพิ่มคำต่อได้ทันที ประโยคตัวอย่างจะถูกสร้างเองเบื้องหลัง คำที่เพิ่มวันนี้จะเริ่มให้ทบทวนพรุ่งนี้ กด Enter ในช่องคำศัพท์เพื่อไปช่องความหมาย และกด Ctrl/⌘ + Enter
        เพื่อบันทึก
      </p>
    </>
  );
}
