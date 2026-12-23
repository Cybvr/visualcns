import { GoogleBusinessLogo } from "@/components/company/google-business-logo"
import { SiGmail, SiGoogleanalytics, SiGooglecalendar, SiGoogledrive, SiInstagram, SiMeta } from "react-icons/si"

export const PLUGINS = {
  gmail: {
    name: "Gmail",
    description: "Send email from your Gmail",
    Icon: SiGmail,
    iconClassName: "size-5 text-[#EA4335]",
  },
  ga4: {
    name: "Google Analytics",
    description: "See who visits your website",
    Icon: SiGoogleanalytics,
    iconClassName: "size-5 text-[#E37400]",
  },
  drive: {
    name: "Google Drive",
    description: "Import files into Documents",
    Icon: SiGoogledrive,
    iconClassName: "size-5 text-[#0F9D58]",
  },
  calendar: {
    name: "Google Calendar",
    description: "View upcoming events",
    Icon: SiGooglecalendar,
    iconClassName: "size-5 text-[#4285F4]",
  },
  googlebusiness: {
    name: "Google Business",
    description: "See how people find and contact you on Google",
    Icon: GoogleBusinessLogo,
    iconClassName: "size-5",
  },
  social: {
    name: "social accounts",
    description: "See followers, reach and how your posts did",
    Icon: SiInstagram,
    iconClassName: "size-5 text-[#E4405F]",
  },
  metaads: {
    name: "Meta Ads",
    description: "See what your Facebook and Instagram ads bring in",
    Icon: SiMeta,
    iconClassName: "size-5 text-[#0866FF]",
  },
} as const

export type PluginKey = keyof typeof PLUGINS
export type GoogleWebsitePluginKey = "ga4"
