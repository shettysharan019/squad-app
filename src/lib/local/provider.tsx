"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { LocalDB } from "./db";

const LocalDbContext = createContext<LocalDB | null>(null);

export function LocalDbProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [db] = useState(() => new LocalDB(userId));
  return <LocalDbContext.Provider value={db}>{children}</LocalDbContext.Provider>;
}

export function useLocalDb(): LocalDB {
  const db = useContext(LocalDbContext);
  if (!db) throw new Error("useLocalDb must be used inside LocalDbProvider");
  return db;
}
