const Icon = ({ d }: { d: string }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const ScanIcon = () => (
  <Icon d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M8 8.5v7M12 8.5v7M16 8.5v7" />
);
export const CloseIcon = () => <Icon d="M6 6l12 12M18 6L6 18" />;
export const ChevronIcon = () => <Icon d="M6 9.5l6 6 6-6" />;
export const FindIcon = () => <Icon d="M10.500 17.500a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20.500 20.500l-5-5" />;
export const Logo = () => (
  <svg className="logo" viewBox="0 0 22 22" fill="currentColor" aria-hidden="true">
    <path d="M1 2h3v18H1zM6 2h1.500v18H6zM10 2h4v18h-4zM16 2h1v18h-1zM19 2h2v18h-2z" />
  </svg>
);
