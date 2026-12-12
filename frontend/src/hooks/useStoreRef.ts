import { useEffect, useRef } from "react";
import { useRefStore } from "../stores/refStore";

export function useStoreRef(key: string) {
  const ref = useRef<HTMLElement>(null);
  const setRef = useRefStore((state) => state.setRef);

  useEffect(() => {
    setRef(key, ref);
    return () => setRef(key, null);
  }, [key, setRef]);

  return ref;
}
