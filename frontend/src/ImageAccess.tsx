import { ImageAccess } from './useImageAccess';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

// The API verifies the JWT. Its expiration only controls how long we retain it locally.
function expiresAt(token: string): number {
  try {
    const payload = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    const { exp } = JSON.parse(atob(payload));
    return Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}

const invalid = 'Invalid or expired API key. Enter a new key.';

export function ImageAccessProvider({ children }: { children: ReactNode }) {
  const [access, setAccess] = useState({ token: '', expires: 0, message: '' });
  const setToken = useCallback((token: string, message = '') => {
    const expires = token ? expiresAt(token) : 0;
    if (token && !(expires > Date.now())) {
      setAccess({ token: '', expires: 0, message: invalid });
      return;
    }
    setAccess({ token, expires, message });
  }, []);

  useEffect(() => {
    if (!access.token) return;
    let timer: number;
    function checkExpiry() {
      window.clearTimeout(timer);
      const remaining = access.expires - Date.now();
      if (remaining <= 0) setToken('', 'Your API key expired. Enter a new key.');
      else timer = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
    }
    checkExpiry();
    document.addEventListener('visibilitychange', checkExpiry);
    window.addEventListener('pageshow', checkExpiry);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', checkExpiry);
      window.removeEventListener('pageshow', checkExpiry);
    };
  }, [access, setToken]);

  return (
    <ImageAccess.Provider value={{ token: access.token, message: access.message, setToken }}>
      {children}
    </ImageAccess.Provider>
  );
}
