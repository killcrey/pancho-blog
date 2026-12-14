import Image from "next/image";
import Link from "next/link";

export function SiteHeader() {
  return (
    <>
      <header className="mast">
        <Link href="/" aria-label="Home">
          <Image
            src="/panchosspacelogo.png"
            alt="The Invisible Panchos logo"
            width={44}
            height={44}
            className="mast-logo"
            priority
          />
        </Link>
        <Link href="/" className="word">
          <b>The Invisible Panchos</b>
          <span>
            Mission Log
            <i className="terminal-blink">Transmitting</i>
          </span>
        </Link>
        <a href="#subscribe" className="cta mast-cta">
          Subscribe
        </a>
      </header>
      <nav className="tabs">
        <Link href="/">Dispatches</Link>
        <a href="https://theinvisiblepanchos.com">Base</a>
      </nav>
    </>
  );
}
