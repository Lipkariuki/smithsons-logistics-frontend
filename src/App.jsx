import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import LoginPage from "./pages/LoginPage";
import SidebarLayout from "./layouts/SidebarLayout";

import AdminDashboard from "./pages/admin/AdminDashboard";
import OrdersDashboard from "./pages/orders/OrdersDashboard";
import OwnerDashboard from "./pages/partners/OwnerDashboard";
import AdminTripsPage from "./pages/admin/AdminTripsPage";
import FleetManagementPage from "./pages/admin/FleetManagementPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";

import DriverHomePage from "./pages/driver/DriverHomePage";
import DriverTripsPage from "./pages/driver/DriverTripsPage";
import DriverExpensesPage from "./pages/driver/DriverExpensesPage";

import ExpensesPage from "./pages/ExpensesPage";
import ReportsPage from "./pages/ReportsPage";
import ReportsHub from "./pages/reports/ReportsHub";
import DhlReportsPage from "./pages/reports/DhlReportsPage";
import DhlReconciliationPage from "./pages/reports/DhlReconciliationPage";
import RevenueDashboard from "./pages/revenue/RevenueDashboard";
import AdminEarningsDashboard from "./pages/AdminEarnings";
import PlatformEarningsComingSoon from "./pages/admin/PlatformEarningsComingSoon";
import PartnerOrdersDashboard from "./pages/partners/PartnerOrdersDashboard";
// import CalculatorPage from "./pages/CalculatorPage"; // removed
import IdleLogout from "./components/IdleLogout";
import UserPhoneVerification from "./components/UserPhoneVerification";
import ProtectedRoute from "./components/ProtectedRoute";

const App = () => {
  return (
    <>
    <IdleLogout />
    <UserPhoneVerification />
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Admin routes */}
      <Route element={<ProtectedRoute role="admin" />}>
      <Route path="/admin" element={<SidebarLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="home" element={<Navigate to="/admin/dashboard" />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="orders" element={<OrdersDashboard />} />
        <Route path="trips" element={<AdminTripsPage />} />
        <Route path="fleet" element={<FleetManagementPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="drivers" element={<Navigate to="/admin/users" replace />} />
        <Route path="expenses" element={<ExpensesPage />} />
        <Route path="reports" element={<ReportsHub />} />
        <Route path="reports/internal" element={<ReportsPage />} />
        <Route path="reports/dhl" element={<DhlReportsPage />} />
        <Route path="reports/dhl-reconciliation" element={<DhlReconciliationPage />} />
        <Route path="finance" element={<RevenueDashboard />} />
        <Route path="admin_earnings" element={<AdminEarningsDashboard />} />
        <Route path="platform-earnings" element={<PlatformEarningsComingSoon />} />
        { /* <Route path="calculator" element={<CalculatorPage />} /> */ }
      </Route>

      </Route>
      {/* Partner/owner routes */}
      <Route element={<ProtectedRoute role="owner" />}>
      <Route path="/partner/dashboard" element={<OwnerDashboard />} />
      <Route path="/partner/orders" element={<PartnerOrdersDashboard />} />

      </Route>
      {/* Driver routes */}
      <Route element={<ProtectedRoute role="driver" />}>
      <Route path="/driver/home" element={<DriverHomePage />} />
      <Route path="/driver/trips" element={<DriverTripsPage />} />
      <Route path="/driver/expenses" element={<DriverExpensesPage />} />

      </Route>
      {/* fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </>
  );
};

export default App;
