import "./globals.css";
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "../lib/auth";
import AdProvider from "../components/AdProvider";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata = {
  title: "Align It — Morabaraba. Connect. Strategize. Conquer.",
  description:
    "Play Morabaraba instantly against 6 AI difficulty levels or compete online with real-time multiplayer, puzzles, tournaments, clubs, and rankings.",
};

export default function RootLayout({ children }) {
  return (
    <ClerkProvider>
      <html
        lang="en"
        data-scroll-behavior="smooth"
        className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      >
        <body className="font-[family-name:var(--font-dm-sans)] antialiased">
          <AdProvider>{children}</AdProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}