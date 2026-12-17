import { createContext, useContext } from 'react';

export const invalidKey = 'Invalid or expired API key. Enter a new key.';

export const ImageAccess = createContext<{
  token: string;
  message: string;
  setToken: (token: string, message?: string) => void;
} | null>(null);

export function useImageAccess() {
  const access = useContext(ImageAccess);
  if (!access) throw new Error('Missing ImageAccessProvider');
  return access;
}
