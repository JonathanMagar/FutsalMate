// DashboardHome.js - src/pages/dashboard/DashboardHome.js
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import './DashboardHome.css';

const DashboardHome = () => {
  const { currentUser, userProfile: authUserProfile } = useAuth();
  const [localUserProfile, setLocalUserProfile] = useState(null);
  const [todayStats, setTodayStats] = useState({});
  const [tomorrowStats, setTomorrowStats] = useState({});
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  // Time slots from 7 AM to 8 PM (13 slots) - Same as booking pages
  const timeSlots = [
    '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
  ];

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    return new Date().toISOString().split('T')[0];
  };

  // Get tomorrow's date in YYYY-MM-DD format
  const getTomorrowDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  // Fetch user profile data directly
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!currentUser) return;
      
      try {
        // Fetch from users collection
        const userDocRef = doc(db, 'users', currentUser.uid);
        const userDoc = await getDoc(userDocRef);
        
        // Fetch from futsalSettings collection
        const futsalSettingsRef = doc(db, 'futsalSettings', currentUser.uid);
        const futsalSettingsDoc = await getDoc(futsalSettingsRef);
        
        // Fetch from futsals collection
        const futsalRef = doc(db, 'futsals', currentUser.uid);
        const futsalDoc = await getDoc(futsalRef);
        
        // Combine data from all sources
        const profileData = {
          futsalName: futsalSettingsDoc.data()?.futsalName || futsalDoc.data()?.name || 'Not Set',
          address: futsalSettingsDoc.data()?.address || futsalDoc.data()?.address || '',
          city: futsalSettingsDoc.data()?.city || futsalDoc.data()?.city || '',
          phone: userDoc.data()?.phone || futsalSettingsDoc.data()?.phone || '',
          ownerName: userDoc.data()?.ownerName || futsalSettingsDoc.data()?.ownerName || 'Owner'
        };
        
        setLocalUserProfile(profileData);
      } catch (error) {
        console.error('Error fetching profile:', error);
      }
    };

    fetchUserProfile();
  }, [currentUser]);

  // Use localUserProfile if available, otherwise fall back to authUserProfile
  const userProfile = localUserProfile || authUserProfile;

  // Fetch bookings for a specific date - Same logic as DailyBookings and TomorrowBookings
  const fetchBookingsForDate = useCallback(async (dateString) => {
    if (!currentUser?.uid) return [];
    
    try {
      const bookingsRef = collection(db, 'bookings');
      const q = query(
        bookingsRef,
        where('futsalId', '==', currentUser.uid),
        where('bookingDate', '==', dateString)
      );
      
      const querySnapshot = await getDocs(q);
      
      const bookingsData = [];
      querySnapshot.forEach((doc) => {
        const booking = {
          id: doc.id,
          ...doc.data()
        };
        bookingsData.push(booking);
      });
      
      // Sort manually by timeSlot
      bookingsData.sort((a, b) => {
        const timeA = a.timeSlot || '00:00';
        const timeB = b.timeSlot || '00:00';
        return timeA.localeCompare(timeB);
      });
      
      return bookingsData;
    } catch (error) {
      console.error('Error fetching bookings:', error);
      return [];
    }
  }, [currentUser]);

  // Calculate stats from bookings - Same logic as DailyBookings and TomorrowBookings
  const calculateStats = useCallback((bookings) => {
    const totalSlots = timeSlots.length;
    
    // Filter out cancelled bookings for active counts
    const activeBookings = bookings.filter(b => b.status !== 'cancelled');
    const bookedSlots = activeBookings.length;
    const availableSlots = totalSlots - bookedSlots;
    
    // Count by status
    const confirmed = bookings.filter(b => b.status === 'confirmed').length;
    const pending = bookings.filter(b => b.status === 'pending').length;
    const completed = bookings.filter(b => b.status === 'completed').length;
    const cancelled = bookings.filter(b => b.status === 'cancelled').length;
    
    // Calculate revenue - Same logic as your booking pages
    const totalRevenue = bookings
      .filter(b => b.status === 'confirmed' || b.status === 'completed')
      .reduce((sum, b) => sum + (b.amount || 0), 0);

    const occupancyRate = totalSlots > 0 ? Math.round((bookedSlots / totalSlots) * 100) : 0;

    return {
      totalSlots,
      bookedSlots,
      availableSlots,
      confirmed,
      pending,
      completed,
      cancelled,
      totalRevenue,
      occupancyRate,
      totalBookings: activeBookings.length // This should match what you see in DailyBookings
    };
  }, [timeSlots.length]);

  // Fetch recent activity
  const fetchRecentActivity = useCallback(async () => {
    if (!currentUser?.uid) return [];
    
    try {
      const bookingsRef = collection(db, 'bookings');
      const q = query(
        bookingsRef,
        where('futsalId', '==', currentUser.uid)
      );
      
      const querySnapshot = await getDocs(q);
      
      const allBookings = [];
      querySnapshot.forEach((doc) => {
        const booking = {
          id: doc.id,
          ...doc.data()
        };
        allBookings.push(booking);
      });
      
      // Sort by creation date (newest first) and take last 10
      return allBookings
        .sort((a, b) => {
          const dateA = a.createdAt?.toDate?.() || new Date(0);
          const dateB = b.createdAt?.toDate?.() || new Date(0);
          return dateB - dateA;
        })
        .slice(0, 10);
    } catch (error) {
      console.error('Error fetching recent activity:', error);
      return [];
    }
  }, [currentUser]);

  // Main data fetching function
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      
      const todayDate = getTodayDate();
      const tomorrowDate = getTomorrowDate();
      
      // Fetch today's and tomorrow's bookings simultaneously
      const [todayBookings, tomorrowBookings, activityData] = await Promise.all([
        fetchBookingsForDate(todayDate),
        fetchBookingsForDate(tomorrowDate),
        fetchRecentActivity()
      ]);
      
      // Calculate stats using the same logic as your booking pages
      const todayStatsData = calculateStats(todayBookings);
      const tomorrowStatsData = calculateStats(tomorrowBookings);
      
      console.log('📊 Today Stats:', todayStatsData);
      console.log('📊 Tomorrow Stats:', tomorrowStatsData);
      console.log('📊 Today Bookings Count:', todayBookings.length);
      console.log('📊 Tomorrow Bookings Count:', tomorrowBookings.length);
      
      setTodayStats(todayStatsData);
      setTomorrowStats(tomorrowStatsData);
      setRecentActivity(activityData);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [fetchBookingsForDate, fetchRecentActivity, calculateStats]);

  useEffect(() => {
    if (currentUser) {
      fetchDashboardData();
      // Refresh data every 30 seconds
      const interval = setInterval(fetchDashboardData, 30000);
      return () => clearInterval(interval);
    }
  }, [currentUser, fetchDashboardData]);

  const formatTime = (timeSlot) => {
    if (!timeSlot) return '';
    const [hour] = timeSlot.split(':');
    const hourNum = parseInt(hour);
    const period = hourNum >= 12 ? 'PM' : 'AM';
    const displayHour = hourNum > 12 ? hourNum - 12 : hourNum === 0 ? 12 : hourNum;
    return `${displayHour}:00 ${period}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  const getActivityIcon = (action) => {
    switch (action) {
      case 'confirmed': return '✅';
      case 'pending': return '⏳';
      case 'cancelled': return '❌';
      case 'completed': return '🏁';
      default: return '📝';
    }
  };

  const getActivityColor = (action) => {
    switch (action) {
      case 'confirmed': return '#10b981';
      case 'pending': return '#f59e0b';
      case 'cancelled': return '#ef4444';
      case 'completed': return '#6366f1';
      default: return '#64748b';
    }
  };

  if (loading) {
    return (
      <div className="dashboard-home">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-home">
      {/* Welcome Section */}
      <div className="welcome-section">
        <div className="welcome-content">
          <h1>Welcome back, {userProfile?.ownerName || 'Owner'}!</h1>
          <p>Here's what's happening with {userProfile?.futsalName || 'your futsal'} today</p>
          <div className="current-date">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </div>
        </div>
        <div className="welcome-stats">
          <div className="quick-stat">
            <div className="stat-value">{todayStats.totalBookings || 0}</div>
            <div className="stat-label">Today's Bookings</div>
          </div>
          <div className="quick-stat">
            <div className="stat-value">{todayStats.totalRevenue || 0}</div>
            <div className="stat-label">Today's Revenue</div>
          </div>
        </div>
      </div>

      {/* Daily Overview Section - Synchronized with Booking Pages */}
      <div className="daily-summary-section">
        <div className="summary-header">
          <h3>Daily Overview</h3>
          <span className="summary-subtitle">Synchronized with booking data</span>
        </div>
        
        <div className="summary-grid">
          {/* Today's Summary - Matches DailyBookings */}
          <div className="summary-card today-summary">
            <div className="summary-card-header">
              <div className="summary-title">
                <span className="summary-icon">📅</span>
                <h4>Today</h4>
              </div>
              <div className="summary-date">
                {new Date().toLocaleDateString('en-US', { 
                  month: 'short', 
                  day: 'numeric' 
                })}
              </div>
            </div>
            
            <div className="summary-stats">
              <div className="summary-stat">
                <span className="stat-label">Total Bookings</span>
                <span className="stat-value">{todayStats.bookedSlots || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Confirmed</span>
                <span className="stat-value confirmed">{todayStats.confirmed || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Pending</span>
                <span className="stat-value pending">{todayStats.pending || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Completed</span>
                <span className="stat-value completed">{todayStats.completed || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Available</span>
                <span className="stat-value available">{todayStats.availableSlots || 0}</span>
              </div>
              <div className="summary-stat revenue">
                <span className="stat-label">Revenue</span>
                <span className="stat-value">{todayStats.totalRevenue || 0}</span>
              </div>
            </div>
          </div>

          {/* Tomorrow's Summary - Matches TomorrowBookings */}
          <div className="summary-card tomorrow-summary">
            <div className="summary-card-header">
              <div className="summary-title">
                <span className="summary-icon">📆</span>
                <h4>Tomorrow</h4>
              </div>
              <div className="summary-date">
                {new Date(Date.now() + 86400000).toLocaleDateString('en-US', { 
                  month: 'short', 
                  day: 'numeric' 
                })}
              </div>
            </div>
            
            <div className="summary-stats">
              <div className="summary-stat">
                <span className="stat-label">Total Bookings</span>
                <span className="stat-value">{tomorrowStats.bookedSlots || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Confirmed</span>
                <span className="stat-value confirmed">{tomorrowStats.confirmed || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Pending</span>
                <span className="stat-value pending">{tomorrowStats.pending || 0}</span>
              </div>
              <div className="summary-stat">
                <span className="stat-label">Available</span>
                <span className="stat-value available">{tomorrowStats.availableSlots || 0}</span>
              </div>
              <div className="summary-stat revenue">
                <span className="stat-label">Expected Revenue</span>
                <span className="stat-value">{tomorrowStats.totalRevenue || 0}</span>
              </div>
            </div>
          </div>

          {/* Quick Insights */}
          <div className="summary-card insights">
            <div className="summary-card-header">
              <div className="summary-title">
                <span className="summary-icon">📊</span>
                <h4>Performance Insights</h4>
              </div>
            </div>
            
            <div className="insights-list">
              <div className="insight-item">
                <span className="insight-icon">💰</span>
                <div className="insight-content">
                  <span className="insight-label">Today's Earnings</span>
                  <span className="insight-value">{todayStats.totalRevenue || 0}</span>
                </div>
              </div>
              
              <div className="insight-item">
                <span className="insight-icon">🎯</span>
                <div className="insight-content">
                  <span className="insight-label">Today's Occupancy</span>
                  <span className="insight-value">
                    {todayStats.occupancyRate || 0}%
                  </span>
                </div>
              </div>
              
              <div className="insight-item">
                <span className="insight-icon">📈</span>
                <div className="insight-content">
                  <span className="insight-label">Tomorrow's Projection</span>
                  <span className="insight-value">
                    {tomorrowStats.bookedSlots || 0} bookings
                  </span>
                </div>
              </div>
              
              <div className="insight-item">
                <span className="insight-icon">⏰</span>
                <div className="insight-content">
                  <span className="insight-label">Peak Hours</span>
                  <span className="insight-value">Evening</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        {/* Quick Actions */}
        <div className="stats-card actions">
          <div className="card-header">
            <h3>Quick Actions</h3>
            <span className="card-icon">⚡</span>
          </div>
          <div className="action-buttons">
            {/* <button className="action-btn primary" onClick={() => window.location.hash = '#/dashboard/bookings'}>
              <span className="btn-icon">📝</span>
              Manage Today's Bookings
            </button> */}
            {/* <button className="action-btn secondary" onClick={() => window.location.hash = '#/dashboard/tomorrow-bookings'}>
              <span className="btn-icon">📅</span>
              View Tomorrow
            </button> */}
            <button className="action-btn tertiary" onClick={fetchDashboardData}>
              <span className="btn-icon">🔄</span>
              Refresh Data
            </button>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="recent-activity">
        <div className="activity-header">
          <h3>Recent Activity</h3>
          <span className="activity-count">{recentActivity.length} recent actions</span>
        </div>
        
        {recentActivity.length > 0 ? (
          <div className="activity-list">
            {recentActivity.map((activity) => (
              <div key={activity.id} className="activity-item">
                <div className="activity-icon" style={{ backgroundColor: getActivityColor(activity.status) }}>
                  {getActivityIcon(activity.status)}
                </div>
                <div className="activity-details">
                  <div className="activity-main">
                    <span className="customer-name">{activity.customerName}</span>
                    <span className="activity-action">
                      {activity.status} booking
                    </span>
                  </div>
                  <div className="activity-meta">
                    <span className="activity-time">{formatTime(activity.timeSlot)}</span>
                    <span className="activity-date">{formatDate(activity.bookingDate)}</span>
                    <span className="activity-amount">{activity.amount}</span>
                  </div>
                </div>
                <div className="activity-timestamp">
                  {activity.createdAt && new Date(activity.createdAt.toDate()).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-activity">
            <div className="empty-icon">📝</div>
            <h4>No recent activity</h4>
            <p>Booking activities will appear here as they happen</p>
          </div>
        )}
      </div>

      {/* Business Hours Info */}
      <div className="business-info">
        <div className="info-card">
          <div className="info-header">
            <h4>Business Hours</h4>
            <span className="status-badge open">Open</span>
          </div>
          <div className="hours-info">
            <span>7:00 AM - 8:00 PM</span>
            <span className="hours-note">13 time slots available daily</span>
          </div>
        </div>
        
        <div className="info-card">
          <div className="info-header">
            <h4>Futsal Information</h4>
          </div>
          <div className="futsal-details">
            <div className="detail-item">
              <span className="detail-label">Name:</span>
              <span className="detail-value">{userProfile?.futsalName || 'Not Set'}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Location:</span>
              <span className="detail-value">
                {userProfile?.address ? 
                  `${userProfile.address}${userProfile.city ? `, ${userProfile.city}` : ''}` : 
                  'Not Set'}
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Contact:</span>
              <span className="detail-value">{userProfile?.phone || 'Not Set'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardHome;