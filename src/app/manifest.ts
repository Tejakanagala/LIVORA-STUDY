import type { MetadataRoute } from "next";

// Lets students add the app to their home screen and open it full-screen
// like a native app (Android/Chrome install prompt, iOS "Add to Home Screen").
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Livora Study",
    short_name: "Livora",
    description: "Daily learning, revision and progress for school students.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f5fd",
    theme_color: "#efe9fd",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
