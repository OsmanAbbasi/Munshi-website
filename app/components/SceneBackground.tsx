// Fixed page backgrounds for /about and /connect. The layer is
// position: fixed inside a scene whose clip-path keeps it behind that page only (not
// background-attachment: fixed, which iOS ignores), so the content scrolls over it.
// /about uses public/brand/about-bg.webp when it existed at build time (next.config.ts sets
// MUNSHI_ABOUT_BG); otherwise, and on /connect, it is dark green with the shared golden lines and
// dots. Decorative only.
import Image from "next/image";
import HeroBackdrop from "./HeroBackdrop";

const ABOUT_IMAGE = process.env.MUNSHI_ABOUT_BG === "1";

export default function SceneBackground({ photo = false }: { photo?: boolean }) {
  const useImage = photo && ABOUT_IMAGE;
  return (
    <div className={`scene-bg${useImage ? " has-photo" : ""}`} aria-hidden="true">
      {useImage ? (
        <Image
          src="/brand/about-bg.webp"
          alt=""
          width={1584}
          height={672}
          // Cropped to cover the screen: on screens narrower than the picture (1584 x 672) it is
          // drawn by height, about 236vh wide, so ask for that width there.
          sizes="(max-aspect-ratio: 33/14) 236vh, 100vw"
          preload
          className="scene-photo"
        />
      ) : (
        <HeroBackdrop />
      )}
      <div className="scene-edges" />
    </div>
  );
}
