import "./globals.css";
import "./workspace.css";

export const metadata = { title: "CARE | Personal care" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
