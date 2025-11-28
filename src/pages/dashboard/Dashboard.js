// Dashboard.js - src/pages/dashboard/Dashboard.js
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import DashboardNav from './DashboardNav';
import DashboardHome from './DashboardHome';
// Import other components as you create them
import BookingManagement from './BookingManagement';
import DailyBookings from './DailyBookings';
import TomorrowBookings from './TomorrowBookings';
// import Settings from './Settings';
import './Dashboard.css';

import Settings from './Settings.js';

function Dashboard() {
  const { currentUser, userProfile, loading } = useAuth();

  // Debug logging
  console.log('Dashboard rendering...');
  console.log('Current User:', currentUser);
  console.log('User Profile:', userProfile);
  console.log('Loading:', loading);

  // Show loading state
  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  // Show error if no user (shouldn't happen with ProtectedRoute, but safety check)
  if (!currentUser) {
    return (
      <div className="dashboard-error">
        <h2>Authentication Error</h2>
        <p>Please log in to access the dashboard.</p>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <DashboardNav />
      <div className="dashboard-content">
        <Routes>
          {/* Default route - redirect to overview */}
          <Route path="/" element={<Navigate to="/dashboard/overview" replace />} />
          
          {/* Dashboard routes */}
          <Route path="/overview" element={<DashboardHome />} />
          
          {/* Bookings routes */}
          <Route path="/bookings" element={<BookingManagement />} />
          <Route path="/bookings/today" element={<DailyBookings />} />
          <Route path="/bookings/tomorrow" element={<TomorrowBookings />} />
          
          {/* <Route path="/futsal-details" element={
            <div className="placeholder-page">
              <h2>Futsal Details</h2>
              <p>Manage your futsal information here.</p>
            </div>
          } />
           */}
          {/* <Route path="/timing" element={
            <div className="placeholder-page">
              <h2>Timing Management</h2>
              <p>Configure your futsal operating hours.</p>
            </div>
          } /> */}
          
          <Route path="/settings" element={<Settings/>
            // <div className="placeholder-page">
            //   <h2>Settings</h2>
            //   <p>Manage your profile and account settings.</p>
            // </div>
          } />

          {/* Catch all route */}
          <Route path="*" element={<Navigate to="/dashboard/overview" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default Dashboard;