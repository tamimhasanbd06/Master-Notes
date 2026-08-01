import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders=await headers();
  const host=requestHeaders.get("x-forwarded-host")??requestHeaders.get("host")??"localhost:3010";
  const protocol=requestHeaders.get("x-forwarded-proto")??(host.startsWith("localhost")?"http":"https");
  const socialImage=`${protocol}://${host}/og.png`;
  return {
    title:"Master Notes — Your notes. Your device. Your data.",
    description:"A premium privacy-first, local-first note-taking application.",
    applicationName:"Master Notes",
    manifest:"/manifest.webmanifest",
    icons:{icon:"/icon-192.png",apple:"/icon-192.png"},
    appleWebApp:{capable:true,statusBarStyle:"black-translucent",title:"Master Notes"},
    openGraph:{title:"Master Notes",description:"Your notes. Your device. Your data.",type:"website",images:[{url:socialImage,width:1536,height:1024,alt:"Master Notes private local-first application"}]},
    twitter:{card:"summary_large_image",title:"Master Notes",description:"Your notes. Your device. Your data.",images:[socialImage]},
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0e14" },
  ],
};

const themeScript = `
try {
  const preference = localStorage.getItem("mn-theme") || "system";
  const dark = preference === "dark" || (preference === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themePreference = preference;
} catch {}
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
