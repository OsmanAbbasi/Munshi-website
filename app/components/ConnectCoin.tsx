// The gold M coin beside the /connect hero copy: a soft warm glow
// behind it and a very slow float (off under prefers-reduced-motion). Uses
// public/brand/m-coin.webp when it existed at build time (next.config.ts sets MUNSHI_M_COIN);
// otherwise the drawn Munshi monogram with a gold glow. Fixed size, so nothing shifts. Decorative.
import Image from "next/image";
import MunshiLogo from "./MunshiLogo";

const USE_IMAGE = process.env.MUNSHI_M_COIN === "1";

export default function ConnectCoin() {
  return (
    <div className="connect-coin" aria-hidden="true">
      <div className="coin-glow" />
      <div className="coin-float">
        {USE_IMAGE ? (
          <Image src="/brand/m-coin.webp" alt="" width={560} height={560} sizes="(max-width: 900px) 200px, 340px" preload className="coin-image" />
        ) : (
          <MunshiLogo size={300} className="coin-image coin-drawn" />
        )}
      </div>
    </div>
  );
}
