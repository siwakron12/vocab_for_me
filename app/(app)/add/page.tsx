import { AddForm } from "./add-form";

export default function AddPage() {
  return (
    <>
      <h1>เพิ่มคำศัพท์</h1>
      <AddForm />
      <p className="muted" style={{ marginTop: 20, fontSize: 14 }}>
        คำที่เพิ่มวันนี้จะเริ่มให้ทบทวนพรุ่งนี้ กด Enter ในช่องคำศัพท์เพื่อไปช่องความหมาย และกด Ctrl/⌘ + Enter
        เพื่อบันทึก
      </p>
    </>
  );
}
