export function BrandMark({ light = false, variant = 'horizontal' }) {
  if (variant === 'stacked') {
    return (
      <span className="inline-flex items-center">
        <img
          src="/nigrani-logo.png"
          width={485}
          height={629}
          alt="Nigrani"
          className="h-24 w-auto object-contain"
        />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-3">
      {light ? (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] border border-emerald-300/30 bg-white p-1">
          <img
            src="/nigrani-emblem.png"
            width={481}
            height={481}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-contain"
          />
        </span>
      ) : (
        <img
          src="/nigrani-emblem.png"
          width={481}
          height={481}
          alt=""
          aria-hidden="true"
          className="h-10 w-10 shrink-0 object-contain"
        />
      )}

      <span className="flex flex-col leading-none gap-1">
        <img
          src={light ? '/nigrani-wordmark-dark.png' : '/nigrani-wordmark-light.png'}
          width={474}
          height={131}
          alt="Nigrani"
          className="h-[19px] w-auto object-contain object-left"
        />
        <span
          className={`font-mono text-[10px] tracking-[0.06em] uppercase ${
            light ? 'text-emerald-200/80' : 'text-[#435A4F]'
          }`}
        >
          Civic Audit Ledger
        </span>
      </span>
    </span>
  );
}
