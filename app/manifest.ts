import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Gaia",
    short_name: "Gaia",
    description: "Gaia by VisualCNS",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/gaia/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/gaia/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/gaia/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
