import { NavLinks } from "./nav-links";

// ทุกหน้าอ่านข้อมูลสดจากฐานข้อมูล ไม่ prerender ตอน build
export const dynamic = "force-dynamic";

// เผื่อเวลาให้งานสร้างประโยคตัวอย่างเบื้องหลัง (วินาที)
export const maxDuration = 120;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <nav className="nav">
        <NavLinks />
      </nav>
      <main className="container">{children}</main>
    </>
  );
}
