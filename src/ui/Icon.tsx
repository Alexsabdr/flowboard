import type { SVGProps } from 'react';

/** Hand-drawn on a 20×20 grid with a 1.6 stroke, so they sit with the board's own lines. */
const PATHS = {
  select: <path d="M5 3.5 15 9l-4.4 1.2L8.4 15z" strokeLinejoin="round" />,
  hand: (
    <path
      d="M7 10V5.2a1.2 1.2 0 0 1 2.4 0V9m0-4.8V3.8a1.2 1.2 0 0 1 2.4 0V9m0-4a1.2 1.2 0 0 1 2.4 0v4.4m0-2a1.2 1.2 0 0 1 2.4 0v4.1c0 3-2.2 5.5-5.4 5.5H10c-1.8 0-3-.8-4-2.2L3.6 11a1.2 1.2 0 0 1 2-1.3L7 11.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  rect: <rect x="3.5" y="5" width="13" height="10" rx="1.6" />,
  ellipse: <ellipse cx="10" cy="10" rx="6.8" ry="5.2" />,
  diamond: <path d="M10 3.2 16.8 10 10 16.8 3.2 10z" strokeLinejoin="round" />,
  note: (
    <>
      <path d="M4 4h12v8.5L12.5 16H4z" strokeLinejoin="round" />
      <path d="M12.5 16v-3.5H16" strokeLinejoin="round" />
    </>
  ),
  text: <path d="M5 5.5V4h10v1.5M10 4v12m-2.5 0h5" strokeLinecap="round" />,
  pen: (
    <path
      d="M3.5 16.5c2.5-.2 3.6-1.6 4.4-3.3.9-2 1.6-4.6 3.6-6.6l1.7-1.7a1.6 1.6 0 0 1 2.3 2.3l-1.7 1.7c-2 2-4.6 2.7-6.6 3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  connector: (
    <>
      <path d="M4 15c4 0 3-10 9-10" strokeLinecap="round" />
      <path d="m11.5 2.8 2.6 2.2-2.2 2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  undo: <path d="M7.5 5 4 8.5 7.5 12M4.5 8.5h7a4 4 0 0 1 0 8H9" strokeLinecap="round" strokeLinejoin="round" />,
  redo: <path d="M12.5 5 16 8.5 12.5 12M15.5 8.5h-7a4 4 0 0 0 0 8H11" strokeLinecap="round" strokeLinejoin="round" />,
  plus: <path d="M10 4.5v11M4.5 10h11" strokeLinecap="round" />,
  minus: <path d="M4.5 10h11" strokeLinecap="round" />,
  fit: (
    <path d="M4 7.5V4h3.5M12.5 4H16v3.5M16 12.5V16h-3.5M7.5 16H4v-3.5" strokeLinecap="round" strokeLinejoin="round" />
  ),
  more: (
    <>
      <circle cx="5" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="10" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  back: <path d="M11.5 5 6.5 10l5 5" strokeLinecap="round" strokeLinejoin="round" />,
  trash: <path d="M4.5 6h11M8 6V4.5h4V6m-6 0 .7 9.5h6.6L14 6" strokeLinecap="round" strokeLinejoin="round" />,
  copy: (
    <>
      <rect x="7" y="7" width="9" height="9" rx="1.5" />
      <path d="M13 7V5.5A1.5 1.5 0 0 0 11.5 4h-6A1.5 1.5 0 0 0 4 5.5v6A1.5 1.5 0 0 0 5.5 13H7" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="9" width="11" height="7.5" rx="1.5" />
      <path d="M7 9V7a3 3 0 0 1 6 0v2" />
    </>
  ),
  unlock: (
    <>
      <rect x="4.5" y="9" width="11" height="7.5" rx="1.5" />
      <path d="M7 9V7a3 3 0 0 1 5.8-1" strokeLinecap="round" />
    </>
  ),
  front: (
    <>
      <rect x="3.5" y="3.5" width="8" height="8" rx="1" strokeDasharray="2 1.6" />
      <rect x="8.5" y="8.5" width="8" height="8" rx="1" fill="currentColor" fillOpacity=".22" />
    </>
  ),
  back_: (
    <>
      <rect x="8.5" y="8.5" width="8" height="8" rx="1" strokeDasharray="2 1.6" />
      <rect x="3.5" y="3.5" width="8" height="8" rx="1" fill="currentColor" fillOpacity=".22" />
    </>
  ),
  alignLeft: <path d="M4 3.5v13M7 6.5h8M7 13.5h5" strokeLinecap="round" />,
  alignCenter: <path d="M10 3.5v13M5.5 6.5h9M7.5 13.5h5" strokeLinecap="round" />,
  alignRight: <path d="M16 3.5v13M5 6.5h8M8 13.5h5" strokeLinecap="round" />,
  alignTop: <path d="M3.5 4h13M6.5 7v8M13.5 7v5" strokeLinecap="round" />,
  alignMiddle: <path d="M3.5 10h13M6.5 5.5v9M13.5 7.5v5" strokeLinecap="round" />,
  alignBottom: <path d="M3.5 16h13M6.5 5v8M13.5 8v5" strokeLinecap="round" />,
  distributeX: <path d="M3.5 4v12M16.5 4v12M8 7v6h4V7z" strokeLinejoin="round" strokeLinecap="round" />,
  distributeY: <path d="M4 3.5h12M4 16.5h12M7 8h6v4H7z" strokeLinejoin="round" strokeLinecap="round" />,
  straight: <path d="M4 16 16 4" strokeLinecap="round" />,
  elbow: <path d="M4 16V9h12V4" strokeLinecap="round" strokeLinejoin="round" />,
  arrowEnd: <path d="M3.5 10h12m-3.5-3.5 3.5 3.5-3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />,
  arrowStart: <path d="M16.5 10h-12M8 6.5 4.5 10 8 13.5" strokeLinecap="round" strokeLinejoin="round" />,
  dash: <path d="M3 10h3m2.5 0h3m2.5 0h3" strokeLinecap="round" />,
  solid: <path d="M3 10h14" strokeLinecap="round" />,
  sun: (
    <>
      <circle cx="10" cy="10" r="3.2" />
      <path
        d="M10 2.8v1.6M10 15.6v1.6M2.8 10h1.6M15.6 10h1.6M4.9 4.9 6 6M14 14l1.1 1.1M4.9 15.1 6 14M14 6l1.1-1.1"
        strokeLinecap="round"
      />
    </>
  ),
  moon: <path d="M15.5 12.3A6.2 6.2 0 0 1 7.7 4.5 6.2 6.2 0 1 0 15.5 12.3z" strokeLinejoin="round" />,
  grid: (
    <>
      {[5, 10, 15].flatMap((x) =>
        [5, 10, 15].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r=".9" fill="currentColor" stroke="none" />),
      )}
    </>
  ),
  magnet: <path d="M5 4v6a5 5 0 0 0 10 0V4h-3.2v6a1.8 1.8 0 0 1-3.6 0V4zM5 7h3.2m3.6 0H15" strokeLinejoin="round" />,
  download: <path d="M10 3.5v9m-3.5-3.5 3.5 3.5 3.5-3.5M4 16h12" strokeLinecap="round" strokeLinejoin="round" />,
  upload: <path d="M10 13V4M6.5 7.5 10 4l3.5 3.5M4 16h12" strokeLinecap="round" strokeLinejoin="round" />,
  keyboard: (
    <>
      <rect x="2.5" y="5.5" width="15" height="9" rx="1.5" />
      <path d="M5.5 8.5h1m2 0h1m2 0h1m2 0h.5M6.5 11.5h7" strokeLinecap="round" />
    </>
  ),
  close: <path d="m5.5 5.5 9 9m0-9-9 9" strokeLinecap="round" />,
  board: (
    <>
      <rect x="3" y="3.5" width="14" height="13" rx="2" />
      <path d="M6.5 7.5h4m-4 3h7" strokeLinecap="round" />
    </>
  ),
  pencil: <path d="m12.5 4.5 3 3L7 16H4v-3zM11 6l3 3" strokeLinejoin="round" />,
  layers: <path d="m10 3.5 7 3.8-7 3.8-7-3.8zM3 11l7 3.8 7-3.8" strokeLinejoin="round" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      aria-hidden
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
