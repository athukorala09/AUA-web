import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getReaderSession,
  loginReader,
  readerLogout,
  registerReader,
} from "../api/adminApi";
import { ReaderAuthContext } from "./ReaderAuthContext";

export function ReaderAuthProvider({ children }) {
  const [reader, setReader] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getReaderSession()
      .then((data) => {
        if (!cancelled) setReader(data.reader || null);
      })
      .catch(() => {
        if (!cancelled) setReader(null);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const register = useCallback(async (details) => {
    const data = await registerReader(details);
    setReader(data.reader || null);
    return data.reader;
  }, []);

  const login = useCallback(async (details) => {
    const data = await loginReader(details);
    setReader(data.reader || null);
    return data.reader;
  }, []);

  const logout = useCallback(async () => {
    try {
      await readerLogout();
    } finally {
      setReader(null);
    }
  }, []);

  const value = useMemo(
    () => ({ reader, ready, register, login, logout }),
    [reader, ready, register, login, logout],
  );

  return (
    <ReaderAuthContext.Provider value={value}>
      {children}
    </ReaderAuthContext.Provider>
  );
}
