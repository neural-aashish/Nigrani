export function BrandMark({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="3"
          fill={light ? '#065F46' : '#044E31'}
          stroke={light ? '#10B981' : '#065F46'}
          strokeWidth="1.5"
        />
        <path
          d="M7.5 19.5V8.5H10.1L17.9 17.8V8.5H20.5V19.5H17.9L10.1 10.2V19.5H7.5Z"
          fill="#FFFFFF"
        />
        <rect x="19" y="19" width="3.5" height="3.5" fill="#34D399" />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-base font-bold tracking-tight ${
            light ? 'text-white' : 'text-[#0F2419]'
          }`}
        >
          Nigrani AI
        </span>
        <span
          className={`font-mono text-[10px] tracking-normal ${
            light ? 'text-emerald-200/80' : 'text-slate-500'
          }`}
        >
          Public Infrastructure Audit
        </span>
      </span>
    </span>
  );
}
