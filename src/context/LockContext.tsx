import React, { createContext, useContext } from 'react';

interface LockContextValue {
  pinEnabled: boolean;
  lockApp: () => Promise<void>;
  refreshPinStatus: () => Promise<void>;
}

const LockContext = createContext<LockContextValue>({
  pinEnabled: false,
  lockApp: async () => {},
  refreshPinStatus: async () => {},
});

export function useAppLock() {
  return useContext(LockContext);
}

export { LockContext };
