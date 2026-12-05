// แสดงทันทีตอนกดเปลี่ยนหน้า ระหว่างรอข้อมูลจาก server
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="กำลังโหลด">
      <div className="sk" style={{ width: "45%", height: 30, marginBottom: 20 }} />
      <div className="sk" style={{ height: 76, marginBottom: 12 }} />
      <div className="sk" style={{ height: 48, marginBottom: 10 }} />
      <div className="sk" style={{ height: 48 }} />
    </div>
  );
}
