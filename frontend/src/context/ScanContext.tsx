import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearRecentScansStorage,
  loadRecentScans,
  MAX_RECENT_SCANS,
  saveRecentScans,
} from '@/src/services/storage';
import { ConversationTurn, ScanResult } from '@/src/types/api';

interface ScanContextValue {
  activeScan: ScanResult | null;
  recentScans: ScanResult[];
  hydrated: boolean;
  setActiveScan: (scan: ScanResult | null) => void;
  recordNewScan: (scan: ScanResult) => void;
  selectRecentScan: (scanId: string) => ScanResult | null;
  appendConversationTurns: (scanId: string, turns: ConversationTurn[]) => void;
  clearHistory: () => Promise<void>;
  resetDemoState: () => Promise<void>;
}

const ScanContext = createContext<ScanContextValue | null>(null);

export function ScanProvider({ children }: { children: React.ReactNode }) {
  const [recentScans, setRecentScans] = useState<ScanResult[]>([]);
  const [activeScan, setActiveScan] = useState<ScanResult | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const stored = await loadRecentScans();
      if (!active) return;
      setRecentScans(stored);
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const recordNewScan = useCallback((scan: ScanResult) => {
    setActiveScan(scan);
    setRecentScans((prev) => {
      const next = [scan, ...prev.filter((item) => item.id !== scan.id)].slice(0, MAX_RECENT_SCANS);
      void saveRecentScans(next);
      return next;
    });
  }, []);

  const selectRecentScan = useCallback(
    (scanId: string): ScanResult | null => {
      const found = recentScans.find((item) => item.id === scanId) ?? null;
      if (found) {
        setActiveScan(found);
      }
      return found;
    },
    [recentScans]
  );

  const appendConversationTurns = useCallback((scanId: string, turns: ConversationTurn[]) => {
    setActiveScan((prev) => {
      if (!prev || prev.id !== scanId) return prev;
      return {
        ...prev,
        conversation: [...prev.conversation, ...turns],
      };
    });

    setRecentScans((prev) => {
      const next = prev.map((item) =>
        item.id === scanId
          ? { ...item, conversation: [...item.conversation, ...turns] }
          : item
      );
      void saveRecentScans(next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(async () => {
    setRecentScans([]);
    setActiveScan(null);
    await clearRecentScansStorage();
  }, []);

  /**
   * Safe Demo Reset: clears temporary demo scan and conversation state
   * while preserving saved BYOK API keys and local backend access tokens.
   */
  const resetDemoState = useCallback(async () => {
    await clearHistory();
  }, [clearHistory]);

  const value = useMemo<ScanContextValue>(
    () => ({
      activeScan,
      recentScans,
      hydrated,
      setActiveScan,
      recordNewScan,
      selectRecentScan,
      appendConversationTurns,
      clearHistory,
      resetDemoState,
    }),
    [
      activeScan,
      recentScans,
      hydrated,
      recordNewScan,
      selectRecentScan,
      appendConversationTurns,
      clearHistory,
      resetDemoState,
    ]
  );

  return <ScanContext.Provider value={value}>{children}</ScanContext.Provider>;
}

export function useScan(): ScanContextValue {
  const ctx = useContext(ScanContext);
  if (!ctx) {
    throw new Error('useScan must be used inside ScanProvider');
  }
  return ctx;
}
