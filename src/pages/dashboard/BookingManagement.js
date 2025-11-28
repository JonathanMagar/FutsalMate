// BookingManagement.js - src/pages/dashboard/BookingManagement.js
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import DailyBookings from './DailyBookings';
import TomorrowBookings from './TomorrowBookings';
import { initializeFutsalAvailability } from '../../utils/firebaseUtils';
import './BookingManagement.css';

const BookingManagement = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('today');
  const [isInitializing, setIsInitializing] = useState(false);

  useEffect(() => {
    if (currentUser) {
      initializeAvailability();
    }
  }, [currentUser]);

  const initializeAvailability = async () => {
    try {
      setIsInitializing(true);
      await initializeFutsalAvailability(currentUser.uid);
    } catch (error) {
      console.error('Error initializing availability:', error);
    } finally {
      setIsInitializing(false);
    }
  };

  const tabs = [
    { id: 'today', label: 'Today\'s Bookings', icon: '📅' },
    { id: 'tomorrow', label: 'Tomorrow\'s Bookings', icon: '📆' }
  ];

  if (isInitializing) {
    return (
      <div className="booking-management">
        <div className="initializing-screen">
          <div className="init-spinner"></div>
          <h3>Setting up your booking system...</h3>
          <p>Please wait while we initialize your futsal availability</p>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-management">
      <div className="booking-header">
        <h1>Booking Management</h1>
        <p>Manage your futsal court bookings and availability</p>
      </div>

      <div className="booking-tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="booking-content">
        {activeTab === 'today' && <DailyBookings />}
        {activeTab === 'tomorrow' && <TomorrowBookings />}
      </div>
    </div>
  );
};

export default BookingManagement;