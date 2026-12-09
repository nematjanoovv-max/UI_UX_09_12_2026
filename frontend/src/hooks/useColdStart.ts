import { useEffect, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";

const COLD_START_AFTER_MS = 7_000;

export function useColdStart(): boolean {
  const fetching = useIsFetching();
  const [isColdStarting, setIsColdStarting] = useState(false);

  useEffect(() => {
    if (fetching === 0) {
      setIsColdStarting(false);
      return;
    }
    const timer = window.setTimeout(() => setIsColdStarting(true), COLD_START_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [fetching]);

  return isColdStarting;
}
