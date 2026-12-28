"use client";
import { createContext, type ReactNode, useContext, useState } from "react";

const StageContext = createContext<{
  graph: boolean;
  setGraph: (show: boolean) => void;
} | null>(null);
export const useHomeStage = () => useContext(StageContext);
export function HomeStage({ children }: { children: ReactNode }) {
  const [graph, setGraph] = useState(false);
  return (
    <StageContext.Provider value={{ graph, setGraph }}>
      {children}
    </StageContext.Provider>
  );
}
