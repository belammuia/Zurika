import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import type { ClaimRecord, UserRole } from './types';
import {
  clearSession,
  getAccessToken,
  getClaims,
  getCurrentUser,
  getVehicles,
  getPolicies,
  mapApiClaim,
  type ZurikaUser,
} from './api';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Claims from './pages/Claims';
import ClaimDetail from './pages/ClaimDetail';
import SubmitClaim from './pages/SubmitClaim';
import Workspace from './pages/Workspace';

interface WorkspaceContextValue {
  role: UserRole;
  setRole: Dispatch<SetStateAction<UserRole>>;
  user: ZurikaUser | null;
  setUser: Dispatch<SetStateAction<ZurikaUser | null>>;
  claims: ClaimRecord[];
  setClaims: Dispatch<SetStateAction<ClaimRecord[]>>;
  loading: boolean;
  error: string;
  refreshClaims: () => Promise<void>;
  signOut: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error('useWorkspace must be used inside the workspace provider.');
  }

  return context;
}

function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ZurikaUser | null>(null);
  const [role, setRole] = useState<UserRole>('client');
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(Boolean(getAccessToken()));
  const [error, setError] = useState('');

  async function refreshClaims(roleOverride?: UserRole) {
    const activeRole = roleOverride ?? user?.role;

    const [items, vehicles, policies] = await Promise.all([
      getClaims(activeRole === 'claims_officer'),
      getVehicles(),
      getPolicies(),
    ]);

    const mappedClaims = items.map(item => {
      const claim = mapApiClaim(item, vehicles);

      const policy = policies.find(
        policyItem => policyItem.vehicle === item.vehicle
      );

      return {
        ...claim,
        policyNumber: policy?.policy_number,
      };
    });

    setClaims(mappedClaims);
  }

  useEffect(() => {
    if (!getAccessToken()) return;

    let active = true;

    (async () => {
      try {
        const current = await getCurrentUser();

        if (!active) return;

        setUser(current);
        setRole(current.role);

        try {
          await refreshClaims(current.role);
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

  function signOut() {
    clearSession();
    setUser(null);
    setClaims([]);
    setRole('client');
    setError('');
  }

  const value = useMemo(
    () => ({
      role,
      setRole,
      user,
      setUser,
      claims,
      setClaims,
      loading,
      error,
      refreshClaims: () => refreshClaims(),
      signOut,
    }),
    [role, user, claims, loading, error]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

function ProtectedLayout() {
  const { user, loading } = useWorkspace();

  if (loading) {
    return (
      <div className="page-wrap">
        <p>Checking your session…</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return <Outlet />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedLayout />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="claims" element={<Claims />} />
          <Route path="claims/new" element={<SubmitClaim />} />
          <Route path="claims/:id" element={<ClaimDetail />} />
          <Route path="routing" element={<Workspace section="Routing Rules" />} />
          <Route path="reviews" element={<Workspace section="Approvals" />} />
          <Route path="payouts" element={<Workspace section="Payouts" />} />
          <Route path="documents" element={<Workspace section="Documents" />} />
          <Route path="team" element={<Workspace section="Team & access" />} />
          <Route path="insurers" element={<Workspace section="Insurers" />} />
          <Route path="audit" element={<Workspace section="Audit trail" />} />
          <Route path="settings" element={<Workspace section="Settings" />} />
          <Route path="help" element={<Workspace section="Help & support" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <AppRoutes />
    </WorkspaceProvider>
  );
}
