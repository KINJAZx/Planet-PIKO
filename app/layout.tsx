import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/caveat/latin-700.css";
import "./piko.css";
export const metadata: Metadata = {
  title: "Planet Piko · Satu Koin Lagi",
  description: "Keliling planet kecil bersama Piko.",
  robots: { index: false, follow: false },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
