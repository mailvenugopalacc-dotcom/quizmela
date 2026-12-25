import type { MetadataRoute } from "next";

/** Lets phones add QuizMela to the home screen and open it without the browser bars. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "QuizMela", short_name: "QuizMela", description: "Live multiplayer quiz games",
    start_url: "/", display: "standalone", background_color: "#17102e", theme_color: "#17102e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
