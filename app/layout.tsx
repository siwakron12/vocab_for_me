import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";

// ฟอนต์หลักของแอป รองรับทั้งไทยและอังกฤษ
// อยากเปลี่ยนฟอนต์: เปลี่ยนชื่อ import และชื่อฟังก์ชันด้านล่างเป็นฟอนต์อื่นจาก Google Fonts
const font = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "600", "700"],
  display: "swap",
  variable: "--font-main",
});

export const metadata: Metadata = {
  title: "คลังศัพท์",
  description: "จดและทบทวนคำศัพท์ภาษาอังกฤษ",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#121417" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
