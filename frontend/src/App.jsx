import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useWorkspace } from './context/useWorkspace';
import WorkspaceProvider from './context/WorkspaceProvider';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Claims from './pages/Claims';
import ClaimDetail from './pages/ClaimDetail';
import SubmitClaim from './pages/SubmitClaim';
import Help from './pages/Help';
import { ROLES } from './constants/roles';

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

// Only customers can file a claim.
function CustomerOnly({ children }) {
  const { role } = useWorkspace();

  return role === ROLES.CUSTOMER ? children : <Navigate to="/" replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedLayout />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="claims" element={<Claims />} />
          <Route
            path="claims/new"
            element={
              <CustomerOnly>
                <SubmitClaim />
              </CustomerOnly>
            }
          />
          <Route path="claims/:id" element={<ClaimDetail />} />
          <Route path="help" element={<Help />} />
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
