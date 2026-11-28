import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WeatherProvider } from './context/WeatherContext';
import { FloatingAIAssistant } from './components/FloatingAIAssistant';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { LiveWeatherPage } from './pages/LiveWeatherPage';
import { ForecastPage } from './pages/ForecastPage';
import { AssistantPage } from './pages/AssistantPage';
import { AlertsPage } from './pages/AlertsPage';
import { RiskAnalysisPage } from './pages/RiskAnalysisPage';
import { LocationsPage } from './pages/LocationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { MyDayPage } from './pages/MyDayPage';
import { CalendarPage } from './pages/CalendarPage';
import { AlarmsPage } from './pages/AlarmsPage';
import { EmergencyPage } from './pages/EmergencyPage';
import { HostModePage } from './pages/HostModePage';
import { CustomerModePage } from './pages/CustomerModePage';
import { FarmerModePage } from './pages/FarmerModePage';
import { TravelModePage } from './pages/TravelModePage';
import { PremiumPage } from './pages/PremiumPage';
import { CitySeoPage } from './pages/CitySeoPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[#21865B] text-sm font-semibold">
        Loading WeatherGPT...
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/auth" replace />;
}

function HomeGate() {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[#21865B] text-sm font-semibold">
        Loading WeatherGPT...
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <WeatherProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Marketing, City SEO & Auth Routes */}
            <Route path="/" element={<HomeGate />} />
            <Route path="/explore" element={<LandingPage />} />
            <Route path="/landing" element={<LandingPage />} />
            <Route path="/weather/:city" element={<CitySeoPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Protected App Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="travel" element={<TravelModePage />} />
              <Route path="farmer" element={<FarmerModePage />} />
              <Route path="host" element={<Navigate to="/dashboard" replace />} />
              <Route path="customer" element={<CustomerModePage />} />
              <Route path="premium" element={<PremiumPage />} />
              <Route path="live" element={<LiveWeatherPage />} />
              <Route path="forecast" element={<ForecastPage />} />
              <Route path="assistant" element={<AssistantPage />} />
              <Route path="alerts" element={<AlertsPage />} />
              <Route path="risk" element={<RiskAnalysisPage />} />
              <Route path="locations" element={<LocationsPage />} />
              <Route path="my-day" element={<MyDayPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="alarms" element={<AlarmsPage />} />
              <Route path="emergency" element={<EmergencyPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          {/* Single Root-Level Persistent AI Assistant Across Every Route */}
          <FloatingAIAssistant />
        </BrowserRouter>
      </WeatherProvider>
    </AuthProvider>
  );
}
