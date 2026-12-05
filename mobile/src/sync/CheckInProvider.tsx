import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isNetworkError, sendCheckIn } from "../data/client";
import { flush, queueChange, type PendingChanges, type Rejected } from "./queue";

const STORAGE_KEY = "guide:pending-check-ins";
const RETRY_MS = 15_000;

interface CheckIns {
  pending: PendingChanges;
  rejected: Rejected[];
  /** True after a sync attempt found no signal, until one gets through. */
  offline: boolean;
  syncing: boolean;
  toggle: (referenceCode: string, checkedIn: boolean) => void;
  syncNow: () => void;
  dismissRejected: () => void;
}

const CheckInContext = createContext<CheckIns | null>(null);

export function useCheckIns(): CheckIns {
  const value = useContext(CheckInContext);
  if (!value) throw new Error("useCheckIns needs a CheckInProvider");
  return value;
}

/**
 * Keeps the guide's check-ins on the phone until the server has them. A tap is saved first and
 * shown at once; sending happens straight after, and again every 15 seconds while anything is
 * waiting, so a dead zone on the pier never loses a check-in.
 */
export function CheckInProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<PendingChanges>({});
  const [rejected, setRejected] = useState<Rejected[]>([]);
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(pending);
  const running = useRef(false);

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setPending(JSON.parse(raw) as PendingChanges);
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    latest.current = pending;
    if (!loaded) return;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending)).catch(() => undefined);
  }, [pending, loaded]);

  const syncNow = useCallback(() => {
    if (running.current || Object.keys(latest.current).length === 0) return;
    running.current = true;
    setSyncing(true);
    const sent = latest.current;
    void flush(sent, sendCheckIn, isNetworkError)
      .then((result) => {
        // Taps made while sending stay queued: keep any change newer than the one just sent.
        setPending((now) => {
          const next = { ...result.pending };
          for (const [code, change] of Object.entries(now)) {
            if (sent[code]?.at !== change.at) next[code] = change;
          }
          return next;
        });
        if (result.rejected.length > 0) setRejected((old) => [...old, ...result.rejected]);
        setOffline(result.offline);
        if (!result.offline) void queryClient.invalidateQueries({ queryKey: ["guide"] });
      })
      .finally(() => {
        running.current = false;
        setSyncing(false);
      });
  }, [queryClient]);

  const toggle = useCallback(
    (referenceCode: string, checkedIn: boolean) => {
      setPending((now) => queueChange(now, referenceCode, checkedIn, new Date().toISOString()));
      setTimeout(syncNow, 0);
    },
    [syncNow],
  );

  const waiting = Object.keys(pending).length > 0;
  useEffect(() => {
    if (!loaded || !waiting) return;
    syncNow();
    const timer = setInterval(syncNow, RETRY_MS);
    return () => clearInterval(timer);
  }, [loaded, waiting, syncNow]);

  const value = useMemo(
    () => ({
      pending,
      rejected,
      offline,
      syncing,
      toggle,
      syncNow,
      dismissRejected: () => setRejected([]),
    }),
    [pending, rejected, offline, syncing, toggle, syncNow],
  );
  return <CheckInContext.Provider value={value}>{children}</CheckInContext.Provider>;
}
