/** Animated official Famous Pigeon credit. */
const FAMOUS_PIGEON_LOGO_SRC: string | null = "/brand/famous-pigeon-crowned.png";

export function DesignerCredit({ className = "" }: { className?: string }) {
  return (
    <p className={`designer-credit ${className}`}>
      <a
        href="https://famouspigeon.site"
        target="_blank"
        rel="noopener noreferrer"
        dir="ltr"
        className="designer-credit__link"
      >
        {FAMOUS_PIGEON_LOGO_SRC && (
          // eslint-disable-next-line @next/next/no-img-element -- tiny static brand mark, no optimisation needed
          <img
            src={FAMOUS_PIGEON_LOGO_SRC}
            alt=""
            aria-hidden="true"
            height={24}
            className="designer-credit__logo"
          />
        )}
        <span>Designed by famouspigeon.site</span>
      </a>
    </p>
  );
}
