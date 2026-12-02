import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useGameStore } from "../store/useGameStore.js";

/** Short drops are common (tab switch, Wi-Fi blip); only surface lasting ones. */
const SHOW_DELAY_MS = 1500;

export function ConnectionBanner() {
  const locale = useGameStore((s) => s.locale);
  const inRoom = useGameStore(
    (s) => s.roomCode !== null && s.roomState !== null,
  );
  const wsConnected = useGameStore((s) => s.wsConnected);
  const disconnected = inRoom && !wsConnected;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!disconnected) {
      setVisible(false);
      return;
    }
    const id = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [disconnected]);

  if (!visible) return null;

  return (
    <div
      role="status"
      className="border-b border-hairline bg-subtle px-4 py-1.5 text-center text-xs font-medium text-muted"
    >
      <span className="inline-flex items-center gap-2">
        <Loader2
          className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        {locale === "tr"
          ? "Bağlantı koptu, yeniden bağlanılıyor…"
          : "Connection lost, reconnecting…"}
      </span>
    </div>
  );
}
