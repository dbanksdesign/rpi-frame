import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface DisplayContextType {
  /** Whether the frame's screen is on; null until the first status read finishes. */
  isOn: boolean | null;
  /** A power change is in flight. */
  pending: boolean;
  /** Plain-language message from the last failed change, cleared on the next attempt. */
  error: string | null;
  setPower: (on: boolean) => Promise<boolean>;
  clearError: () => void;
}

const DisplayContext = createContext<DisplayContextType | null>(null);

export function useDisplay() {
  const context = useContext(DisplayContext);
  if (!context) throw new Error('useDisplay must be used within a DisplayProvider');
  return context;
}

function powerError(on: boolean) {
  return on
    ? "Couldn't turn the screen on. Check the frame is plugged in, then try again."
    : "Couldn't turn the screen off. This frame may not be able to control its screen.";
}

/** The one source of truth for the frame's screen power, read once on load. */
export function DisplayProvider({ children }: { children: ReactNode }) {
  const [isOn, setIsOn] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/display/status', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { isOn?: unknown } | null) => {
        if (controller.signal.aborted) return;
        // Unknown means we couldn't ask; assume on, which is the frame's normal state.
        setIsOn(typeof data?.isOn === 'boolean' ? data.isOn : true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsOn(true);
      });
    return () => controller.abort();
  }, []);

  const setPower = useCallback(async (on: boolean) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/display/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ power: on }),
      });
      const data = (await res.json().catch(() => null)) as {
        success?: boolean;
        isOn?: boolean;
      } | null;
      if (!res.ok || !data?.success) throw new Error('toggle failed');
      setIsOn(typeof data.isOn === 'boolean' ? data.isOn : on);
      return true;
    } catch {
      setError(powerError(on));
      return false;
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <DisplayContext.Provider value={{ isOn, pending, error, setPower, clearError }}>
      {children}
    </DisplayContext.Provider>
  );
}
