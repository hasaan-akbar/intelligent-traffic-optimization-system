import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AuthLayout } from './layouts/AuthLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import Comparison from './pages/Comparison';
import Dashboard from './pages/Dashboard';
import Experiments from './pages/Experiments';
import GAOptimization from './pages/GAOptimization';
import Intersections from './pages/Intersections';
import Login from './pages/Login';
import Register from './pages/Register';
import Reports from './pages/Reports';
import RLTraining from './pages/RLTraining';
import Simulation from './pages/Simulation';
import VideoAnalysis from './pages/VideoAnalysis';

export function AppRoutes() {
  return (
    <Routes>
      {/* Authentication Routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      {/* Main Command Center Routes */}
      <Route element={<DashboardLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/intersections" element={<Intersections />} />
        <Route path="/simulation" element={<Simulation />} />
        <Route path="/video-analysis" element={<VideoAnalysis />} />
        <Route path="/ga-optimization" element={<GAOptimization />} />
        <Route path="/rl-training" element={<RLTraining />} />
        <Route path="/experiments" element={<Experiments />} />
        <Route path="/comparison" element={<Comparison />} />
        <Route path="/reports" element={<Reports />} />
      </Route>

      {/* Fallback Redirect */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
