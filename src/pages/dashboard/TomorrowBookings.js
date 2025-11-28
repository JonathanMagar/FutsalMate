// TomorrowBookings.js - Added Manual Booking Feature
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc, 
  addDoc
} from 'firebase/firestore';
import { db } from '../../firebase';
import './TomorrowBookings.css';

const TomorrowBookings = () => {
  const { currentUser } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showManualBookingModal, setShowManualBookingModal] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [error, setError] = useState(null);
  const [debugInfo, setDebugInfo] = useState({});

  // Manual booking form state
  const [manualBookingData, setManualBookingData] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    amount: '',
    notes: '',
    paymentStatus: 'pending'
  });

  // Time slots from 7 AM to 8 PM (13 slots)
  const timeSlots = [
    '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
  ];

  // Get tomorrow's date in YYYY-MM-DD format
  const getTomorrowDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  const tomorrowDate = getTomorrowDate();

  // Wrap loadTomorrowBookings in useCallback to prevent infinite re-renders
  const loadTomorrowBookings = useCallback(async () => {
    if (!currentUser?.uid) {
      console.error('❌ loadTomorrowBookings: No current user');
      setError('No authenticated user');
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      console.log('🔄 Loading bookings for tomorrow:', tomorrowDate);
      console.log('🏟️ Futsal ID:', currentUser.uid);
      
      // Query bookings for tomorrow's date and current futsal
      const bookingsRef = collection(db, 'bookings');
      
      // Query without orderBy to avoid index issues
      const q = query(
        bookingsRef,
        where('futsalId', '==', currentUser.uid),
        where('bookingDate', '==', tomorrowDate)
      );
      
      console.log('📞 Executing Firestore query...');
      const querySnapshot = await getDocs(q);
      
      console.log('📊 Query snapshot size:', querySnapshot.size);
      console.log('📊 Query snapshot empty:', querySnapshot.empty);
      
      const bookingsData = [];
      querySnapshot.forEach((doc) => {
        const booking = {
          id: doc.id,
          ...doc.data()
        };
        bookingsData.push(booking);
        console.log('📋 Found booking:', booking);
      });
      
      // Sort manually by timeSlot
      bookingsData.sort((a, b) => {
        const timeA = a.timeSlot || '00:00';
        const timeB = b.timeSlot || '00:00';
        return timeA.localeCompare(timeB);
      });
      
      console.log('📊 Total tomorrow bookings found:', bookingsData.length);
      console.log('📊 All tomorrow bookings:', bookingsData);
      
      // Update debug info
      setDebugInfo({
        futsalId: currentUser.uid,
        tomorrowDate,
        bookingsCount: bookingsData.length,
        loadedAt: new Date().toLocaleTimeString(),
        queryExecuted: true,
        querySize: querySnapshot.size,
        queryEmpty: querySnapshot.empty,
        sampleBookings: bookingsData.slice(0, 2)
      });
      
      setBookings(bookingsData);
      console.log('✅ Tomorrow bookings loaded successfully');
      
    } catch (error) {
      console.error('❌ Error loading tomorrow bookings:', error);
      console.error('❌ Error details:', {
        message: error.message,
        code: error.code,
        stack: error.stack
      });
      
      if (error.message.includes('index')) {
        setError(`Index Required: Please create a Firestore composite index. Go to Firebase Console → Firestore → Indexes and create an index for collection 'bookings' with fields: futsalId (Ascending), bookingDate (Ascending), timeSlot (Ascending)`);
      } else {
        setError(`Failed to load tomorrow's bookings: ${error.message}`);
      }
      
      setBookings([]);
      
      setDebugInfo(prev => ({
        ...prev,
        error: error.message,
        errorCode: error.code,
        loadedAt: new Date().toLocaleTimeString(),
        isIndexError: error.message.includes('index')
      }));
      
    } finally {
      setLoading(false);
    }
  }, [currentUser, tomorrowDate]);

  useEffect(() => {
    console.log('🚀 TomorrowBookings useEffect triggered');
    console.log('📅 Tomorrow date:', tomorrowDate);
    console.log('👤 Current user:', currentUser);
    
    if (currentUser?.uid) {
      loadTomorrowBookings();
      
      // Auto-refresh every 5 minutes
      const interval = setInterval(loadTomorrowBookings, 5 * 60 * 1000);
      return () => clearInterval(interval);
    } else {
      console.warn('⚠️ No current user found');
      setLoading(false);
      setError('No authenticated user found');
    }
  }, [currentUser, tomorrowDate, loadTomorrowBookings]);

  const showMessage = (type, text) => {
    console.log(`📢 Message: ${type} - ${text}`);
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  };

  const handleBookingClick = (booking) => {
    console.log('🖱️ Booking clicked:', booking);
    setSelectedBooking(booking);
    setShowModal(true);
  };

  const handleManualBookingClick = (timeSlot = '') => {
    console.log('➕ Manual booking for time slot:', timeSlot);
    setSelectedTimeSlot(timeSlot || '');
    setManualBookingData({
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      amount: '',
      notes: '',
      paymentStatus: 'pending'
    });
    setShowManualBookingModal(true);
  };

  const handleManualBookingChange = (e) => {
    const { name, value } = e.target;
    setManualBookingData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTimeSlotChange = (e) => {
    setSelectedTimeSlot(e.target.value);
  };

  const handleManualBookingSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!selectedTimeSlot) {
      showMessage('error', 'Please select a time slot');
      return;
    }
    if (!manualBookingData.customerName.trim()) {
      showMessage('error', 'Customer name is required');
      return;
    }
    if (!manualBookingData.customerPhone.trim()) {
      showMessage('error', 'Customer phone is required');
      return;
    }
    if (!manualBookingData.amount || parseFloat(manualBookingData.amount) <= 0) {
      showMessage('error', 'Please enter a valid amount');
      return;
    }

    // Check if the selected time slot is available
    const isSlotBooked = bookings.some(booking => 
      booking.timeSlot === selectedTimeSlot && booking.status !== 'cancelled'
    );
    
    if (isSlotBooked) {
      showMessage('error', `The time slot ${formatTime(selectedTimeSlot)} is already booked. Please choose another time slot.`);
      return;
    }

    setActionLoading(true);
    try {
      console.log('📝 Creating manual booking for tomorrow...');
      
      const newBooking = {
        futsalId: currentUser.uid,
        customerName: manualBookingData.customerName.trim(),
        customerPhone: manualBookingData.customerPhone.trim(),
        customerEmail: manualBookingData.customerEmail.trim() || '',
        bookingDate: tomorrowDate,
        timeSlot: selectedTimeSlot,
        amount: parseFloat(manualBookingData.amount),
        status: 'confirmed',
        notes: manualBookingData.notes.trim() || '',
        paymentStatus: manualBookingData.paymentStatus,
        bookedBy: 'admin',
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      console.log('📝 Manual booking data:', newBooking);
      
      const bookingsRef = collection(db, 'bookings');
      const docRef = await addDoc(bookingsRef, newBooking);
      console.log('✅ Manual booking created with ID:', docRef.id);
      
      await loadTomorrowBookings();
      setShowManualBookingModal(false);
      showMessage('success', `Booking created successfully for ${formatTime(selectedTimeSlot)}`);
      
    } catch (error) {
      console.error('❌ Error creating manual booking:', error);
      showMessage('error', `Failed to create booking: ${error.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleBookingAction = async (bookingId, newStatus) => {
    console.log('🔄 Updating booking status:', { bookingId, newStatus });
    try {
      setActionLoading(true);
      
      const bookingRef = doc(db, 'bookings', bookingId);
      await updateDoc(bookingRef, {
        status: newStatus,
        updatedAt: new Date()
      });
      
      // Refresh bookings
      await loadTomorrowBookings();
      
      showMessage('success', `Booking ${newStatus} successfully`);
      setShowModal(false);
      
    } catch (error) {
      console.error('❌ Error updating booking status:', error);
      showMessage('error', `Failed to update booking status: ${error.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const getTimeSlotData = (timeSlot) => {
    const booking = bookings.find(b => b.timeSlot === timeSlot && b.status !== 'cancelled');
    
    return {
      booking,
      status: booking ? booking.status : 'available'
    };
  };

  const formatTime = (timeSlot) => {
    const hour = parseInt(timeSlot.split(':')[0]);
    const nextHour = hour + 1;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const nextAmpm = nextHour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : hour;
    const displayNextHour = nextHour > 12 ? nextHour - 12 : nextHour;
    
    return `${displayHour}:00 ${ampm} - ${displayNextHour}:00 ${nextAmpm}`;
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'confirmed': return 'status-badge confirmed';
      case 'pending': return 'status-badge pending';
      case 'cancelled': return 'status-badge cancelled';
      case 'completed': return 'status-badge completed';
      default: return 'status-badge';
    }
  };

  const getTomorrowStats = () => {
    const totalSlots = timeSlots.length;
    const activeBookings = bookings.filter(b => b.status !== 'cancelled');
    const bookedSlots = activeBookings.length;
    const availableSlots = totalSlots - bookedSlots;
    const confirmed = bookings.filter(b => b.status === 'confirmed').length;
    const pending = bookings.filter(b => b.status === 'pending').length;
    const totalRevenue = bookings
      .filter(b => b.status === 'confirmed' || b.status === 'completed')
      .reduce((sum, b) => sum + (b.amount || 0), 0);
    
    return {
      totalSlots,
      bookedSlots,
      availableSlots,
      confirmed,
      pending,
      totalRevenue,
      occupancyRate: totalSlots > 0 ? Math.round((bookedSlots / totalSlots) * 100) : 0
    };
  };

  const getAvailableTimeSlots = () => {
    return timeSlots.filter(slot => 
      !bookings.some(booking => booking.timeSlot === slot && booking.status !== 'cancelled')
    );
  };

  const stats = getTomorrowStats();

  const debugFirestore = async () => {
    try {
      console.log('🔍 Running comprehensive Firestore debug for tomorrow...');
      
      const testRef = collection(db, 'bookings');
      
      // Test: Get ALL bookings
      const allBookingsQuery = await getDocs(testRef);
      console.log('📊 Total bookings in database:', allBookingsQuery.size);
      
      // Test: Check bookings for current futsal
      const futsalBookingsQuery = query(testRef, where('futsalId', '==', currentUser.uid));
      const futsalBookingsSnapshot = await getDocs(futsalBookingsQuery);
      console.log('📊 Bookings for current futsal:', futsalBookingsSnapshot.size);
      
      // Test: Check bookings for tomorrow
      const tomorrowBookingsQuery = query(testRef, where('bookingDate', '==', tomorrowDate));
      const tomorrowBookingsSnapshot = await getDocs(tomorrowBookingsQuery);
      console.log('📊 All bookings for tomorrow:', tomorrowBookingsSnapshot.size);
      
      showMessage('info', 'Debug complete - check console for details');
      
    } catch (error) {
      console.error('❌ Firestore debug failed:', error);
      showMessage('error', 'Debug failed - check console');
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="tomorrow-bookings">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading tomorrow's bookings...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    const isIndexError = error.includes('index') || error.includes('Index Required');
    
    return (
      <div className="tomorrow-bookings">
        <div className="error-container" style={{
          background: isIndexError ? '#fff3cd' : '#fee',
          border: `1px solid ${isIndexError ? '#ffeaa7' : '#fcc'}`,
          borderRadius: '8px',
          padding: '20px',
          margin: '20px',
          textAlign: 'center'
        }}>
          <h3>{isIndexError ? '🔧 Firestore Index Required' : '❌ Error Loading Tomorrow\'s Bookings'}</h3>
          <p style={{ marginBottom: '15px' }}>{error}</p>
          
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button 
              onClick={loadTomorrowBookings}
              style={{
                background: '#007bff',
                color: 'white',
                border: 'none',
                padding: '10px 20px',
                borderRadius: '5px',
                cursor: 'pointer'
              }}
            >
              🔄 Try Again
            </button>
            
            <button 
              onClick={debugFirestore}
              style={{
                background: '#ffc107',
                color: 'black',
                border: 'none',
                padding: '10px 20px',
                borderRadius: '5px',
                cursor: 'pointer'
              }}
            >
              🔍 Debug Database
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tomorrow-bookings">
      {/* Debug Panel - Only show in development */}
      {process.env.NODE_ENV === 'development' && (
        <div className="debug-panel" style={{ 
          background: '#f0f0f0', 
          padding: '15px', 
          margin: '10px 0', 
          borderRadius: '5px',
          fontSize: '12px',
          fontFamily: 'monospace'
        }}>
          <strong>🐛 Tomorrow Debug Info:</strong>
          <br />Futsal ID: {debugInfo.futsalId}
          <br />Tomorrow Date: {debugInfo.tomorrowDate}
          <br />Bookings count: {debugInfo.bookingsCount}
          <br />Last loaded: {debugInfo.loadedAt}
          <div style={{ marginTop: '10px' }}>
            <button 
              onClick={loadTomorrowBookings}
              style={{ 
                marginRight: '5px',
                padding: '5px 10px', 
                fontSize: '12px',
                background: '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '3px',
                cursor: 'pointer'
              }}
            >
              🔄 Reload
            </button>
            <button 
              onClick={debugFirestore}
              style={{ 
                padding: '5px 10px', 
                fontSize: '12px',
                background: '#ffc107',
                color: 'black',
                border: 'none',
                borderRadius: '3px',
                cursor: 'pointer'
              }}
            >
              🔍 Debug
            </button>
          </div>
        </div>
      )}

      <div className="tomorrow-header">
        <h2>Tomorrow's Schedule</h2>
        <div className="tomorrow-date">
          {new Date(tomorrowDate).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </div>
        <div className="header-actions">
          <button onClick={loadTomorrowBookings} className="refresh-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M20.49 9A9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path>
            </svg>
            Refresh
          </button>
          {/* Manual Booking Button */}
          <button 
            onClick={() => handleManualBookingClick()}
            className="manual-booking-btn"
            style={{
              background: '#10b981',
              color: 'white',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '5px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14"/>
            </svg>
            Manual Booking
          </button>
        </div>
      </div>

      {/* Tomorrow Stats */}
      <div className="tomorrow-stats">
        <div className="stat-card confirmed">
          <div className="stat-number">{stats.confirmed}</div>
          <div className="stat-label">Confirmed</div>
        </div>
        <div className="stat-card pending">
          <div className="stat-number">{stats.pending}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-card available">
          <div className="stat-number">{stats.availableSlots}</div>
          <div className="stat-label">Available</div>
        </div>
        <div className="stat-card revenue">
          <div className="stat-number">NPR {stats.totalRevenue.toLocaleString()}</div>
          <div className="stat-label">Expected Revenue</div>
        </div>
      </div>

      {/* Legend */}
      <div className="legend">
        <div className="legend-item">
          <span className="legend-color available"></span>
          <span>Available</span>
        </div>
        <div className="legend-item">
          <span className="legend-color confirmed"></span>
          <span>Confirmed</span>
        </div>
        <div className="legend-item">
          <span className="legend-color pending"></span>
          <span>Pending</span>
        </div>
        <div className="legend-item">
          <span className="legend-color cancelled"></span>
          <span>Cancelled</span>
        </div>
      </div>

      {/* Success Message for No Data */}
      {bookings.length === 0 && (
        <div className="no-data-message" style={{
          background: '#e7f3ff',
          border: '1px solid #b3d9ff',
          borderRadius: '8px',
          padding: '20px',
          margin: '20px 0',
          textAlign: 'center'
        }}>
          <h3>📅 No Bookings for Tomorrow</h3>
          <p>All time slots are available for booking tomorrow!</p>
          <button 
            onClick={() => handleManualBookingClick()}
            style={{
              background: '#10b981',
              color: 'white',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '5px',
              cursor: 'pointer',
              marginTop: '10px'
            }}
          >
            📝 Create First Booking
          </button>
        </div>
      )}

      {/* Time Slots Grid */}
      <div className="time-slots-grid">
        {timeSlots.map((timeSlot) => {
          const slotData = getTimeSlotData(timeSlot);
          const { booking, status } = slotData;
          
          return (
            <div
              key={timeSlot}
              className={`time-slot ${status}`}
              onClick={() => booking ? handleBookingClick(booking) : handleManualBookingClick(timeSlot)}
              style={{ cursor: 'pointer' }}
            >
              <div className="time-slot-header">
                <div className="slot-time">{formatTime(timeSlot)}</div>
                {booking && (
                  <div className={getStatusBadgeClass(booking.status)}>
                    {booking.status}
                  </div>
                )}
              </div>

              {booking ? (
                <div className="slot-booking">
                  <div className="customer-name">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    {booking.customerName}
                  </div>
                  <div className="booking-details">
                    <div className="detail-item">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                      </svg>
                      {booking.customerPhone}
                    </div>
                    <div className="detail-item">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                      </svg>
                      NPR {booking.amount?.toLocaleString() || '0'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty-slot">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                    <path d="M12" y1="12" x2="12" y2="12"></path>
                    <line x1="12" y1="12" x2="12" y2="12"></line>
                  </svg>
                  <span>Click to Book</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Manual Booking Modal */}
      {showManualBookingModal && (
        <div className="modal-overlay" onClick={() => setShowManualBookingModal(false)}>
          <div className="booking-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Manual Booking</h3>
              <button 
                className="close-btn" 
                onClick={() => setShowManualBookingModal(false)}
              >
                ×
              </button>
            </div>
            
            <form onSubmit={handleManualBookingSubmit} className="modal-content">
              <div className="booking-info">
                <div className="info-row">
                  <span className="label">Date:</span>
                  <span className="value">
                    {new Date(tomorrowDate).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              </div>

              {/* Time Slot Selection */}
              <div className="form-group">
                <label htmlFor="timeSlot">Select Time Slot *</label>
                <select
                  id="timeSlot"
                  name="timeSlot"
                  value={selectedTimeSlot}
                  onChange={handleTimeSlotChange}
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px',
                    background: selectedTimeSlot ? '#f0f9ff' : 'white'
                  }}
                >
                  <option value="">Choose a time slot</option>
                  {timeSlots.map(slot => {
                    const isAvailable = !bookings.some(booking => 
                      booking.timeSlot === slot && booking.status !== 'cancelled'
                    );
                    return (
                      <option 
                        key={slot} 
                        value={slot}
                        disabled={!isAvailable}
                        style={{
                          color: isAvailable ? 'black' : '#999',
                          background: isAvailable ? 'white' : '#f5f5f5'
                        }}
                      >
                        {formatTime(slot)} {isAvailable ? '' : '(Booked)'}
                      </option>
                    );
                  })}
                </select>
                <div style={{ 
                  marginTop: '5px', 
                  fontSize: '12px', 
                  color: '#666',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}>
                  <span>
                    Available slots: {getAvailableTimeSlots().length} of {timeSlots.length}
                  </span>
                  {selectedTimeSlot && (
                    <span style={{ fontWeight: 'bold', color: '#10b981' }}>
                      Selected: {formatTime(selectedTimeSlot)}
                    </span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="customerName">Customer Name *</label>
                <input
                  type="text"
                  id="customerName"
                  name="customerName"
                  value={manualBookingData.customerName}
                  onChange={handleManualBookingChange}
                  placeholder="Enter customer name"
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="customerPhone">Phone Number *</label>
                <input
                  type="tel"
                  id="customerPhone"
                  name="customerPhone"
                  value={manualBookingData.customerPhone}
                  onChange={handleManualBookingChange}
                  placeholder="Enter phone number"
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="customerEmail">Email Address (Optional)</label>
                <input
                  type="email"
                  id="customerEmail"
                  name="customerEmail"
                  value={manualBookingData.customerEmail}
                  onChange={handleManualBookingChange}
                  placeholder="Enter email address"
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="amount">Amount (NPR) *</label>
                <input
                  type="number"
                  id="amount"
                  name="amount"
                  value={manualBookingData.amount}
                  onChange={handleManualBookingChange}
                  placeholder="Enter amount"
                  min="0"
                  step="1"
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="paymentStatus">Payment Status</label>
                <select
                  id="paymentStatus"
                  name="paymentStatus"
                  value={manualBookingData.paymentStatus}
                  onChange={handleManualBookingChange}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px'
                  }}
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partial</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="notes">Notes (Optional)</label>
                <textarea
                  id="notes"
                  name="notes"
                  value={manualBookingData.notes}
                  onChange={handleManualBookingChange}
                  placeholder="Any additional notes..."
                  rows="3"
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #ddd',
                    borderRadius: '5px',
                    fontSize: '14px',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  onClick={() => setShowManualBookingModal(false)}
                  disabled={actionLoading}
                  style={{
                    background: '#6c757d',
                    color: 'white',
                    border: 'none',
                    padding: '12px 24px',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    marginRight: '10px'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !selectedTimeSlot}
                  style={{
                    background: selectedTimeSlot ? '#007bff' : '#ccc',
                    color: 'white',
                    border: 'none',
                    padding: '12px 24px',
                    borderRadius: '5px',
                    cursor: selectedTimeSlot ? 'pointer' : 'not-allowed'
                  }}
                >
                  {actionLoading ? 'Creating...' : 'Create Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {showModal && selectedBooking && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="booking-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Booking Details</h3>
              <button 
                className="close-btn" 
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>
            
            <div className="modal-content">
              <div className="booking-info">
                <div className="info-row">
                  <span className="label">Time Slot:</span>
                  <span className="value">{formatTime(selectedBooking.timeSlot)}</span>
                </div>
                <div className="info-row">
                  <span className="label">Customer Name:</span>
                  <span className="value">{selectedBooking.customerName}</span>
                </div>
                <div className="info-row">
                  <span className="label">Phone:</span>
                  <span className="value">{selectedBooking.customerPhone}</span>
                </div>
                {selectedBooking.customerEmail && (
                  <div className="info-row">
                    <span className="label">Email:</span>
                    <span className="value">{selectedBooking.customerEmail}</span>
                  </div>
                )}
                <div className="info-row">
                  <span className="label">Amount:</span>
                  <span className="value">NPR {selectedBooking.amount?.toLocaleString() || '0'}</span>
                </div>
                <div className="info-row">
                  <span className="label">Status:</span>
                  <span className={`value ${getStatusBadgeClass(selectedBooking.status)}`}>
                    {selectedBooking.status}
                  </span>
                </div>
                <div className="info-row">
                  <span className="label">Payment Status:</span>
                  <span className="value">{selectedBooking.paymentStatus || 'pending'}</span>
                </div>
                {selectedBooking.notes && (
                  <div className="info-row">
                    <span className="label">Notes:</span>
                    <span className="value">{selectedBooking.notes}</span>
                  </div>
                )}
              </div>

              <div className="modal-actions">
                {selectedBooking.status === 'pending' && (
                  <>
                    <button
                      onClick={() => handleBookingAction(selectedBooking.id, 'confirmed')}
                      disabled={actionLoading}
                      style={{
                        background: '#28a745',
                        color: 'white',
                        border: 'none',
                        padding: '10px 20px',
                        borderRadius: '5px',
                        cursor: 'pointer',
                        marginRight: '10px'
                      }}
                    >
                      {actionLoading ? 'Updating...' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => handleBookingAction(selectedBooking.id, 'cancelled')}
                      disabled={actionLoading}
                      style={{
                        background: '#dc3545',
                        color: 'white',
                        border: 'none',
                        padding: '10px 20px',
                        borderRadius: '5px',
                        cursor: 'pointer'
                      }}
                    >
                      {actionLoading ? 'Updating...' : 'Cancel'}
                    </button>
                  </>
                )}
                {selectedBooking.status === 'confirmed' && (
                  <button
                    onClick={() => handleBookingAction(selectedBooking.id, 'cancelled')}
                    disabled={actionLoading}
                    style={{
                      background: '#dc3545',
                      color: 'white',
                      border: 'none',
                      padding: '10px 20px',
                      borderRadius: '5px',
                      cursor: 'pointer'
                    }}
                  >
                    {actionLoading ? 'Updating...' : 'Cancel Booking'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Message Display */}
      {message.text && (
        <div className={`message ${message.type}`} style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          padding: '15px 20px',
          borderRadius: '5px',
          color: 'white',
          zIndex: 1000,
          background: message.type === 'success' ? '#28a745' : 
                     message.type === 'error' ? '#dc3545' : 
                     message.type === 'info' ? '#17a2b8' : '#6c757d'
        }}>
          {message.text}
        </div>
      )}
    </div>
  );
};

export default TomorrowBookings;