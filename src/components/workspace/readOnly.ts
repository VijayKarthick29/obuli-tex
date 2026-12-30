import { createContext, useContext } from 'react';

// True while a visitor is browsing the shared books without the owner login.
export const ReadOnlyContext = createContext(false);

export function useReadOnly(): boolean {
  return useContext(ReadOnlyContext);
}
