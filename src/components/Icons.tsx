import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Minute brand mark: geometric block M in the same style as the Forma logo
 * (same stem weight and cap height as Forma's F), with the coral signature
 * dot sitting lower-right like Forma's. Serves as corner logo, splash mark
 * and, on the black tile, the Android app icon.
 */
export const MinuteLogoMark: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="96 96 336 336" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <path d="M118 384V128H176L224 224L272 128H330V384H272V210L224 300L176 210V384Z" fill="currentColor" />
    <circle cx="388" cy="362" r="27" fill="#E8603C" />
  </svg>
);
export const FocusLogoMark = MinuteLogoMark;

export const CheckMarkIcon: React.FC<IconProps> = ({ className = 'w-3 h-3' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3.2 8.4L6.4 11.6L12.8 4.8"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
  </svg>
);

export const BackArrowIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M19 12H5M5 12L11 6M5 12L11 18"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
    />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M6 6L18 18M18 6L6 18"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
    />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M10 4V16M4 10H16"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
    />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4.5 6H15.5M7.5 6V4H12.5V6M6 6L6.8 16H13.2L14 6"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="square"
    />
  </svg>
);

export const SunIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
    <path
      d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
    />
  </svg>
);

export const MoonIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="miter"
    />
  </svg>
);

export const LockIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="3" y="7" width="10" height="7" stroke="currentColor" strokeWidth="1.4" />
    <path d="M5 7V5a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

export const TodayNavIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="10" cy="10" r="6.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M10 6.5V10L12.5 11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
  </svg>
);

export const HistoryNavIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 5H17M3 10H13M3 15H9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
  </svg>
);

export const SettingsNavIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 6H17M3 14H17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    <rect x="6" y="4" width="3" height="4" fill="currentColor" />
    <rect x="11" y="12" width="3" height="4" fill="currentColor" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M4 2.5L13 8L4 13.5V2.5Z" fill="currentColor" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <rect x="3.5" y="2.5" width="3" height="11" fill="currentColor" />
    <rect x="9.5" y="2.5" width="3" height="11" fill="currentColor" />
  </svg>
);

export const PrevIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M8.5 3.5L2 8L8.5 12.5V3.5Z" fill="currentColor" />
    <path d="M14 3.5L7.5 8L14 12.5V3.5Z" fill="currentColor" />
  </svg>
);

export const NextIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path d="M2 3.5L8.5 8L2 12.5V3.5Z" fill="currentColor" />
    <path d="M7.5 3.5L14 8L7.5 12.5V3.5Z" fill="currentColor" />
  </svg>
);

export const RepeatIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 9V6.5H15.5M13 4L15.5 6.5L13 9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
    />
    <path
      d="M16 11V13.5H4.5M7 16L4.5 13.5L7 11"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
    />
  </svg>
);

export const HeartIcon: React.FC<IconProps & { filled?: boolean }> = ({
  className = 'w-4 h-4',
  filled = false,
}) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path
      d="M10 16.2L3.8 10.1C2.3 8.6 2.3 6.1 3.8 4.6C5.3 3.1 7.7 3.1 9.2 4.6L10 5.4L10.8 4.6C12.3 3.1 14.7 3.1 16.2 4.6C17.7 6.1 17.7 8.6 16.2 10.1L10 16.2Z"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="miter"
    />
  </svg>
);

export const UploadAudioIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path
      d="M10 13V4M10 4L6.5 7.5M10 4L13.5 7.5M4 15.5H16"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
    />
  </svg>
);


export const ShuffleIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path d="M2 5h3.5c4 0 5 10 9 10H18M15.5 12L18 15l-2.5 3M2 15h3.5c1.6 0 2.7-1.6 3.8-3.7M11.2 8.7C12.3 6.6 13.4 5 15 5h3M15.5 2L18 5l-2.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter"/>
  </svg>
);
export const QueueIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path d="M3 4h11M3 8h11M3 12h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square"/>
    <path d="M13 12.5l5 2.75-5 2.75v-5.5Z" fill="currentColor"/>
  </svg>
);
