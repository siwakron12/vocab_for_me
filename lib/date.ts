// วันที่ทั้งหมดเก็บเป็น "YYYY-MM-DD" ตามเขตเวลาของผู้ใช้
// เพราะ Vercel รันด้วยเวลา UTC ถ้าไม่ระบุ "วันนี้" จะเปลี่ยนตอน 7 โมงเช้าเวลาไทย
const TZ = process.env.APP_TIMEZONE || "Asia/Bangkok";

export function today(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function formatThaiDate(day: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}
