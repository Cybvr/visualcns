import { AuthProvider } from "@/components/auth-provider"
import { GaiaIntro } from "@/components/gaia-intro"
import { publicPageMetadata } from "@/lib/public-page-metadata"

export const metadata = publicPageMetadata({
  title: "Chat with Gaia",
  description: "Tell Gaia about your business and get help with your marketing.",
  path: "/gaia",
  image: "/gaia-social.png",
})

export default function GaiaPage() {
  return <AuthProvider><GaiaIntro /></AuthProvider>
}
