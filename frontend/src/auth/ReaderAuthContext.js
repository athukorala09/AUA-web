import { createContext, useContext } from "react";

export const ReaderAuthContext = createContext(null);

export const useReaderAuth = () => useContext(ReaderAuthContext);
