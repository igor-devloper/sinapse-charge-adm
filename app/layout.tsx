import type { Metadata } from "next";
import { Sora, Inter, JetBrains_Mono, Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const sora = Sora({ subsets: ["latin"], variable: "--font-display", weight: ["600", "700"] });
const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });
export const metadata: Metadata = { title: { default: "Sinapse Charge", template: "%s | Sinapse Charge" }, description: "Gestão inteligente de estações de recarga." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR" className={cn("font-sans", geist.variable)}><body className={`${sora.variable} ${inter.variable} ${mono.variable} antialiased`}><TooltipProvider>{children}</TooltipProvider><Toaster richColors position="top-right" /></body></html>; }
