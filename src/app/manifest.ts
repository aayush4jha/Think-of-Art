import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Think Of Art",
    short_name: "Think Of Art",
    description: "Original art, made to be lived with",
    start_url: "/",
    display: "standalone",
    background_color: "#fbfaf7",
    theme_color: "#1b1a18",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  }
}
