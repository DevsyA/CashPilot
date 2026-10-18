import type { ReactNode, SVGProps } from 'react';

function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const HomeIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7.5v9M14.6 9.6c-.5-.9-1.5-1.4-2.6-1.4-1.5 0-2.6.8-2.6 2 0 2.8 5.3 1.6 5.3 4.5 0 1.2-1.2 2.1-2.8 2.1-1.3 0-2.3-.6-2.8-1.5" />
  </Icon>
);

export const BalanceIcon = () => (
  <Icon>
    <path d="M5 4h14v16l-2.3-1.4L14.3 20 12 18.6 9.7 20l-2.4-1.4L5 20z" />
    <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" />
  </Icon>
);

export const AssetsIcon = () => (
  <Icon>
    <path d="M3.5 20.5h17" />
    <path d="M5.5 20.5v-6h3.5v6M10.5 20.5V9.5H14v11M15.5 20.5V4h3.5v16.5" />
  </Icon>
);

export const OptionsIcon = () => (
  <Icon>
    <path d="M4 17l5-5 3.5 3.5L20 8" />
    <path d="M15 8h5v5" />
  </Icon>
);

export const CalculatorIcon = () => (
  <Icon>
    <rect x="5" y="3" width="14" height="18" rx="2.5" />
    <path d="M8.5 7.5h7" />
    <path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01" strokeWidth="2.4" />
  </Icon>
);

export const TrophyIcon = () => (
  <Icon>
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
    <path d="M8 6H5.5a2.5 2.5 0 0 0 2.6 3.6M16 6h2.5a2.5 2.5 0 0 1-2.6 3.6" />
    <path d="M12 13v3.5M8.5 20h7M9.5 20l.5-3.5h4l.5 3.5" />
  </Icon>
);

export const GameIcon = () => (
  <Icon>
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <circle cx="9" cy="9" r="0.7" fill="currentColor" />
    <circle cx="15" cy="15" r="0.7" fill="currentColor" />
    <circle cx="15" cy="9" r="0.7" fill="currentColor" />
    <circle cx="9" cy="15" r="0.7" fill="currentColor" />
  </Icon>
);

export const DieIcon = () => (
  <Icon width="26" height="26" strokeWidth="1.7">
    <rect x="4" y="4" width="16" height="16" rx="4" />
    <circle cx="9" cy="9" r="0.6" fill="currentColor" strokeWidth="1.6" />
    <circle cx="15" cy="15" r="0.6" fill="currentColor" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="0.6" fill="currentColor" strokeWidth="1.6" />
  </Icon>
);
