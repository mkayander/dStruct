import { useEffect, useRef, useState } from "react";

export function useStageFocus() {
  const [focus, setFocus] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  // Follow the browser when Escape or the system Back gesture exits fullscreen.
  useEffect(() => {
    function update() {
      setFocus(!!frame.current && document.fullscreenElement === frame.current);
    }
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  function toggleFocus() {
    if (focus && !document.fullscreenElement) {
      setFocus(false);
      return;
    }
    if (document.fullscreenElement === frame.current) {
      void document.exitFullscreen();
      return;
    }
    if (document.fullscreenEnabled) {
      void frame.current?.requestFullscreen().catch(() => setFocus(true));
      return;
    }
    setFocus(!focus);
  }
  return { focus, frame, toggleFocus };
}
