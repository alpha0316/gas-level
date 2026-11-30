import type React from 'react';
/** Icons used across the app. The expand icon is the one supplied with the design. */
type P = { size?: number };

export const ExpandIcon = ({ size = 24 }: P) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path opacity="0.2" d="M20.25 4.5V16.5C20.25 16.6989 20.171 16.8897 20.0303 17.0303C19.8897 17.171 19.6989 17.25 19.5 17.25H7.5C7.30109 17.25 7.11032 17.171 6.96967 17.0303C6.82902 16.8897 6.75 16.6989 6.75 16.5V4.5C6.75 4.30109 6.82902 4.11032 6.96967 3.96967C7.11032 3.82902 7.30109 3.75 7.5 3.75H19.5C19.6989 3.75 19.8897 3.82902 20.0303 3.96967C20.171 4.11032 20.25 4.30109 20.25 4.5Z" fill="black" />
    <path d="M11.9999 12.75V18.75C11.9999 18.9489 11.9209 19.1397 11.7803 19.2803C11.6396 19.421 11.4488 19.5 11.2499 19.5C11.051 19.5 10.8603 19.421 10.7196 19.2803C10.5789 19.1397 10.4999 18.9489 10.4999 18.75V14.5613L4.28055 20.7806C4.21087 20.8503 4.12815 20.9056 4.0371 20.9433C3.94606 20.981 3.84847 21.0004 3.74993 21.0004C3.65138 21.0004 3.5538 20.981 3.46276 20.9433C3.37171 20.9056 3.28899 20.8503 3.2193 20.7806C3.14962 20.7109 3.09435 20.6282 3.05663 20.5372C3.01892 20.4461 2.99951 20.3485 2.99951 20.25C2.99951 20.1515 3.01892 20.0539 3.05663 19.9628C3.09435 19.8718 3.14962 19.7891 3.2193 19.7194L9.43868 13.5H5.24993C5.05102 13.5 4.86025 13.421 4.7196 13.2803C4.57895 13.1397 4.49993 12.9489 4.49993 12.75C4.49993 12.5511 4.57895 12.3603 4.7196 12.2197C4.86025 12.079 5.05102 12 5.24993 12H11.2499C11.4488 12 11.6396 12.079 11.7803 12.2197C11.9209 12.3603 11.9999 12.5511 11.9999 12.75ZM19.4999 3H7.49993C7.1021 3 6.72057 3.15804 6.43927 3.43934C6.15796 3.72064 5.99993 4.10218 5.99993 4.5V9C5.99993 9.19891 6.07895 9.38968 6.2196 9.53033C6.36025 9.67098 6.55102 9.75 6.74993 9.75C6.94884 9.75 7.13961 9.67098 7.28026 9.53033C7.42091 9.38968 7.49993 9.19891 7.49993 9V4.5H19.4999V16.5H14.9999C14.801 16.5 14.6103 16.579 14.4696 16.7197C14.3289 16.8603 14.2499 17.0511 14.2499 17.25C14.2499 17.4489 14.3289 17.6397 14.4696 17.7803C14.6103 17.921 14.801 18 14.9999 18H19.4999C19.8978 18 20.2793 17.842 20.5606 17.5607C20.8419 17.2794 20.9999 16.8978 20.9999 16.5V4.5C20.9999 4.10218 20.8419 3.72064 20.5606 3.43934C20.2793 3.15804 19.8978 3 19.4999 3Z" fill="black" />
  </svg>
);

export const CloseIcon = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#111" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export const HelpIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#8E9299" /><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 3.9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="12" cy="17.2" r="1.2" fill="#fff" /></svg>
);

export const CalendarIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" /></svg>
);

export const ClockIcon = ({ size = 18 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" strokeLinecap="round" /></svg>
);

export const CartIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 6h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20.5 9H6" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9.5" cy="21" r="1" /><circle cx="17" cy="21" r="1" /></svg>
);

export const TickIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#15CA3C" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);

/** A line icon in a white rounded tile, for the help sheet */
export const Tile = ({ children }: { children: React.ReactNode }) => (
  <span className="how-ic"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1B1B1D" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg></span>
);
