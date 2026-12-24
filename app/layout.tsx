import type React from "react"
import type { Metadata, Viewport } from "next"

import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { ServiceWorkerRegister } from "@/components/service-worker-register"
import { Toaster } from "sonner"

import { Big_Shoulders, DM_Sans, EB_Garamond, Geist_Mono, Inter, Inter_Tight, Poppins, Space_Mono } from "next/font/google"
import localFont from "next/font/local"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })
// The dashboard and company pages.
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })
const geistPixel = localFont({ src: "./fonts/GeistPixel-Line.woff2", variable: "--font-geist-pixel", preload: false })
const ebGaramond = EB_Garamond({ subsets: ["latin"], variable: "--font-eb-garamond" })
const poppins = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  weight: ["500", "600", "700"],
})
const bigShoulders = Big_Shoulders({ subsets: ["latin"], weight: "800", variable: "--font-vs50-display" })
const spaceMono = Space_Mono({ subsets: ["latin"], weight: "400", variable: "--font-vs50-mono" })
const interTight = Inter_Tight({ subsets: ["latin"], variable: "--vs-font" })

const FAVICON_URL = "/visualhqlogo.svg"

export const metadata: Metadata = {
  metadataBase: new URL("https://visualcns.com"),
  title: "VisualCNS - Dream. Execute.",
  description:
    "VisualCNS builds software systems, product businesses, and AI-enabled tools from Lagos for modern teams.",
  keywords: ["software development", "AI", "VisualHQ", "VisualCNS", "Lagos", "Nigeria", "product company"],
  applicationName: "Gaia",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    // The name under the icon on an iPhone home screen.
    title: "Gaia",
  },
  icons: {
    icon: FAVICON_URL,
    apple: { url: "/gaia/icon-180.png", sizes: "180x180", type: "image/png" },
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(display-mode: standalone)", color: "#ffffff" },
    { media: "(display-mode: browser)", color: "#110e2c" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${dmSans.variable} ${geistMono.variable} ${ebGaramond.variable} ${poppins.variable} ${bigShoulders.variable} ${spaceMono.variable} ${interTight.variable} ${geistPixel.variable}`}
    >
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          {children}
          {/* Sonner defaults to an absurd z-index (999999999) that floats above every
              sheet and dialog (z-50). Capped below them so an open modal always wins. */}
          <Toaster richColors position="top-right" style={{ zIndex: 45 }} />
        </ThemeProvider>
        <ServiceWorkerRegister />
        <Analytics />
      </body>
    </html>
  )
}
