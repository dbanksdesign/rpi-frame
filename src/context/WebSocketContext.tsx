import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';

export interface Image {
  id: string;
  filename: string;
  originalName: string;
  path: string;
  uploadedAt: string;
  active: boolean;
  collectionIds: string[];
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
}

export interface SlideshowState {
  currentImageId: string | null;
  duration: number;
  activeCollectionId: string | null;
}

// Events received from server
type ServerEvent =
  | { type: 'connected'; state: SlideshowState; images: Image[]; collections: Collection[] }
  | { type: 'images_updated'; images: Image[] }
  | { type: 'collections_updated'; collections: Collection[] }
  | { type: 'state_updated'; state: SlideshowState };

// Messages sent to server
export type ClientMessage =
  | { type: 'set_current_image'; imageId: string | null }
  | { type: 'set_duration'; duration: number }
  | { type: 'set_active_collection'; collectionId: string | null };

/**
 * - `connecting`: first connection attempt, no data yet
 * - `open`: connected and receiving updates
 * - `reconnecting`: the socket dropped; last known data is still shown
 */
export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting';

interface WebSocketContextType {
  // Connection state
  connected: boolean;
  status: ConnectionStatus;
  /** True once the server has sent its first snapshot; data stays available across drops. */
  hasData: boolean;
  /** When the current outage started (ms epoch), or null while connected. */
  disconnectedSince: number | null;
  /** Retry now instead of waiting for the next backoff step. */
  reconnect: () => void;

  // Data
  images: Image[];
  activeImages: Image[];
  collections: Collection[];
  slideshowState: SlideshowState;

  // Actions (send via WebSocket). Each returns false when the socket isn't open.
  setCurrentImage: (imageId: string | null) => boolean;
  setDuration: (duration: number) => boolean;
  setActiveCollection: (collectionId: string | null) => boolean;

  send: (message: ClientMessage) => boolean;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}

interface WebSocketProviderProps {
  children: ReactNode;
}

const RETRY_STEPS_MS = [1000, 2000, 4000, 8000];
const MAX_RETRY_MS = 10000;

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [hasData, setHasData] = useState(false);
  const [disconnectedSince, setDisconnectedSince] = useState<number | null>(null);
  const [images, setImages] = useState<Image[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [slideshowState, setSlideshowState] = useState<SlideshowState>({
    currentImageId: null,
    duration: 120000,
    activeCollectionId: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptRef = useRef(0);
  const connectRef = useRef<() => void>(() => {});

  // Compute active images based on current slideshow state
  // Recomputed every render on purpose: Slideshow restarts its timer when this changes, which
  // gives a photo picked with "Show now" its full duration.
  const activeImages = images.filter((img) => {
    if (!img.active) return false;
    if (slideshowState.activeCollectionId) {
      return img.collectionIds?.includes(slideshowState.activeCollectionId);
    }
    return true;
  });

  // Send message to server
  const send = useCallback((message: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  }, []);

  // Action helpers
  const setCurrentImage = useCallback(
    (imageId: string | null) => send({ type: 'set_current_image', imageId }),
    [send],
  );

  const setDuration = useCallback(
    (duration: number) => send({ type: 'set_duration', duration }),
    [send],
  );

  const setActiveCollection = useCallback(
    (collectionId: string | null) => send({ type: 'set_active_collection', collectionId }),
    [send],
  );

  // Handle incoming messages
  const handleMessage = useCallback((event: MessageEvent) => {
    try {
      const data: ServerEvent = JSON.parse(event.data);

      switch (data.type) {
        case 'connected':
          setImages(data.images);
          setCollections(data.collections);
          setSlideshowState(data.state);
          setHasData(true);
          break;

        case 'images_updated':
          setImages(data.images);
          break;

        case 'collections_updated':
          setCollections(data.collections);
          break;

        case 'state_updated':
          setSlideshowState(data.state);
          break;
      }
    } catch (err) {
      console.error('Failed to parse WebSocket message:', err);
    }
  }, []);

  const reconnect = useCallback(() => {
    attemptRef.current = 0;
    connectRef.current();
  }, []);

  useEffect(() => {
    // Each mount owns its sockets. Under StrictMode React mounts, cleans up and mounts again;
    // `disposed` makes the first mount's socket close quietly instead of scheduling a retry.
    let disposed = false;

    const clearRetry = () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    const connect = () => {
      if (disposed) return;
      clearRetry();
      const previous = wsRef.current;
      if (previous && previous.readyState <= WebSocket.OPEN) {
        // Detach first so closing it doesn't count as a drop.
        previous.onclose = null;
        previous.close();
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed || wsRef.current !== ws) return;
        attemptRef.current = 0;
        setStatus('open');
        setDisconnectedSince(null);
      };

      ws.onmessage = handleMessage;

      ws.onclose = () => {
        if (disposed || wsRef.current !== ws) return;
        setStatus((prev) => (prev === 'connecting' ? 'connecting' : 'reconnecting'));
        setDisconnectedSince((prev) => prev ?? Date.now());
        const delay = RETRY_STEPS_MS[attemptRef.current] ?? MAX_RETRY_MS;
        attemptRef.current += 1;
        reconnectTimeoutRef.current = setTimeout(connect, delay);
      };
    };

    connectRef.current = connect;
    connect();

    // Phones suspend sockets in the background: reconnect as soon as the page is back.
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        attemptRef.current = 0;
        connect();
      }
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);

    return () => {
      disposed = true;
      clearRetry();
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      const ws = wsRef.current;
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      wsRef.current = null;
    };
  }, [handleMessage]);

  const value: WebSocketContextType = {
    connected: status === 'open',
    status,
    hasData,
    disconnectedSince,
    reconnect,
    images,
    activeImages,
    collections,
    slideshowState,
    setCurrentImage,
    setDuration,
    setActiveCollection,
    send,
  };

  return <WebSocketContext.Provider value={value}>{children}</WebSocketContext.Provider>;
}
