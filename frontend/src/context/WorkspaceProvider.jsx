import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearSession,
  getAccessToken,
  getClaims,
  getCurrentUser,
  getVehicles,
  mapApiClaim,
} from '../api';
import { ROLES, isSupportedRole } from '../constants/roles';
import { WorkspaceContext } from './WorkspaceContext';

const UNSUPPORTED_ROLE_MESSAGE =
  'This account type cannot sign in to the Zurika claims workspace.';

// Claims officers work their assigned queue; customers and senior officers
// use the full claims list the API returns for their account.
async function fetchClaims(role) {
  const [items, vehicles] = await Promise.all([
    getClaims(role === ROLES.OFFICER),
    getVehicles(),
  ]);

  return items.map(item => mapApiClaim(item, vehicles));
}

export default function WorkspaceProvider({ children }) {
  const [user, setUser] = useState(null);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(Boolean(getAccessToken()));
  const [error, setError] = useState('');

  const role = user?.role ?? ROLES.CUSTOMER;

  // Re-fetches claims from the API. Pass a role right after sign-in, before
  // `user` has been committed to state.
  const refreshClaims = useCallback(
    async roleOverride => {
      setClaims(await fetchClaims(roleOverride ?? role));
    },
    [role]
  );

  useEffect(() => {
    if (!getAccessToken()) return undefined;

    let active = true;

    (async () => {
      try {
        const current = await getCurrentUser();

        if (!active) return;

        if (!isSupportedRole(current.role)) {
          clearSession();
          setError(UNSUPPORTED_ROLE_MESSAGE);
          return;
        }

        setUser(current);

        try {
          const items = await fetchClaims(current.role);
          if (active) setClaims(items);
        } catch (err) {
          if (active) {
            setError(
              err instanceof Error ? err.message : 'Unable to load claims.'
            );
          }
        }
      } catch (err) {
        clearSession();

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Your session has expired. Please sign in again.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setUser(null);
    setClaims([]);
    setError('');
  }, []);

  const value = useMemo(
    () => ({ role, user, setUser, claims, loading, error, refreshClaims, signOut }),
    [role, user, claims, loading, error, refreshClaims, signOut]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
