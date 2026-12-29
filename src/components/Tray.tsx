import { useId } from 'react';

/** Hugeicons' inbox, cut in two at its lip: the front always stays, the back goes down when there is paper. */
const LIP =
  'M21.5 13.5H16.5743C15.7322 13.5 15.0706 14.2036 14.6995 14.9472C14.2963 15.7551 13.4889 16.5 12 16.5C10.5111 16.5 9.70373 15.7551 9.30054 14.9472C8.92942 14.2036 8.26777 13.5 7.42566 13.5H2.5';
const LOWER =
  'M2.5023 13.5C2.5195 16.9971 2.6649 18.8824 3.8912 20.1088C5.2825 21.5 7.5217 21.5 12 21.5C16.4783 21.5 18.7175 21.5 20.1088 20.1088C21.3351 18.8824 21.4805 16.9971 21.4977 13.5';
const UPPER =
  'M2.5023 13.5C2.5 13.0299 2.5 12.5307 2.5 12C2.5 7.5217 2.5 5.2825 3.8912 3.8912C5.2825 2.5 7.5217 2.5 12 2.5C16.4783 2.5 18.7175 2.5 20.1088 3.8912C21.5 5.2825 21.5 7.5217 21.5 12C21.5 12.5307 21.5 13.0299 21.4977 13.5';
/** Everything that is not behind the front of the tray. */
const ABOVE = `M-4 -4H28V13.5${LIP.slice('M21.5 13.5'.length)}H-4Z`;

const FRONT = { x: 7.2, y: 6, width: 10.6, height: 14, rx: 1.6 };
const BACK = { x: 5.6, y: 3.2, width: 10.5, height: 16.8, rx: 1.6 };

/** The inbox: empty, or with two sheets of paper that drop in and slip out again. The movement: .tray in app.css. */
export function TrayIcon({
  className = 'size-4',
  count = 0,
}: {
  className?: string;
  count?: number;
}) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-full={count > 0 || undefined}
      className={`tray shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={`${id}above`}>
          <path d={ABOVE} />
        </clipPath>
        <mask
          id={`${id}behind`}
          maskUnits="userSpaceOnUse"
          x="-4"
          y="-4"
          width="32"
          height="32"
        >
          <rect
            x="-4"
            y="-4"
            width="32"
            height="32"
            fill="white"
            stroke="none"
          />
          <rect {...FRONT} fill="black" stroke="none" />
        </mask>
        {/* Moves with the sheets, so the back of the tray is never seen through them. */}
        <mask
          id={`${id}sheets`}
          maskUnits="userSpaceOnUse"
          x="-4"
          y="-4"
          width="32"
          height="32"
        >
          <rect
            x="-4"
            y="-4"
            width="32"
            height="32"
            fill="white"
            stroke="none"
          />
          <rect className="tray-back" {...BACK} fill="black" stroke="none" />
          <rect className="tray-front" {...FRONT} fill="black" stroke="none" />
        </mask>
      </defs>
      <g clipPath={`url(#${id}above)`}>
        <g mask={`url(#${id}sheets)`}>
          <path className="tray-upper" d={UPPER} />
        </g>
        <g mask={`url(#${id}behind)`}>
          <rect className="tray-back" {...BACK} />
        </g>
        <rect className="tray-front" {...FRONT} />
      </g>
      <path d={LOWER} />
      <path d={LIP} />
    </svg>
  );
}
