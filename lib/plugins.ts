import { SiGmail, SiGoogleanalytics, SiGooglecalendar, SiGoogledrive, SiGooglesearchconsole } from "react-icons/si"

export const PLUGINS = {
  gmail: {
    name: "Gmail",
    description: "Read and reply to email",
    Icon: SiGmail,
    iconClassName: "size-5 text-[#EA4335]",
  },
  ga4: {
    name: "Google Analytics",
    description: "See who visits your website",
    Icon: SiGoogleanalytics,
    iconClassName: "size-5 text-[#E37400]",
  },
  searchConsole: {
    name: "Google Search Console",
    description: "See how people find your website on Google",
    Icon: SiGooglesearchconsole,
    iconClassName: "size-5 text-[#458CF5]",
  },
  drive: {
    name: "Google Drive",
    description: "Ask Gaia to find and read your files",
    Icon: SiGoogledrive,
    iconClassName: "size-5 text-[#0F9D58]",
  },
  calendar: {
    name: "Google Calendar",
    description: "Ask Gaia about your upcoming events",
    Icon: SiGooglecalendar,
    iconClassName: "size-5 text-[#4285F4]",
  },
} as const

export type PluginKey = keyof typeof PLUGINS
export type GoogleWebsitePluginKey = "ga4" | "searchConsole"
