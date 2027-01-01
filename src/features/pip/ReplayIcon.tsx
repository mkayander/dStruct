const icons = {
  Play: (
    <path
      fill="currentColor"
      stroke="none"
      d="M6 4.8a1 1 0 0 1 1.53-.85l12 7.2a1 1 0 0 1 0 1.7l-12 7.2A1 1 0 0 1 6 19.2Z"
    />
  ),
  Pause: (
    <path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z" />
  ),
  Replay: <path d="M4 10a8 8 0 1 1 .6 6M4 4v6h6" />,
  Back: <path d="M6 5v14m12-13-9 6 9 6z" fill="currentColor" />,
  Forward: <path d="M18 5v14M6 6l9 6-9 6z" fill="currentColor" />,
  Sound: <path d="M3 9h4l5-4v14l-5-4H3zm13 0q2.5 3 0 6m3-9q5 6 0 12" />,
  Muted: <path d="M3 9h4l5-4v14l-5-4H3zm13 1 5 5m0-5-5 5" />,
};
export function ReplayIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}
