// DailyBookings.js - Production Ready Version (Test/Debug Code Removed)
import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
import './DailyBooking.css';

function DailyBookings({ selectedDate = new Date() }) {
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
  const timeSlots = useMemo(() => [
    '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00',
    '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
  ], []);

  // Memoize date calculations to prevent unnecessary recalculations
  const { dateString, today, currentTime } = useMemo(() => {
    const formatDate = (date) => date.toISOString().split('T')[0];
    
    return {
      dateString: formatDate(selectedDate),
      today: formatDate(new Date()),
      currentTime: new Date().getHours()
    };
  }, [selectedDate]);

  // Memoize helper functions first
  const formatTimeSlot = useCallback((timeSlot) => {
    const hour = parseInt(timeSlot.split(':')[0]);
    const nextHour = hour + 1;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const nextAmpm = nextHour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : hour;
    const displayNextHour = nextHour > 12 ? nextHour - 12 : nextHour;
    
    return `${displayHour}:00 ${ampm} - ${displayNextHour}:00 ${nextAmpm}`;
  }, []);

  const getStatusBadgeClass = useCallback((status) => {
    switch (status) {
      case 'confirmed': return 'status-badge confirmed';
      case 'pending': return 'status-badge pending';
      case 'cancelled': return 'status-badge cancelled';
      case 'completed': return 'status-badge completed';
      default: return 'status-badge';
    }
  }, []);

  // Memoize message function with useCallback
  const showMessage = useCallback((type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 5000);
  }, []);

  // Memoize loadBookings function with useCallback
  const loadBookings = useCallback(async () => {
    if (!currentUser?.uid) {
      setError('No authenticated user');
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      // Query bookings for the specific date and futsal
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
      
      setBookings(bookingsData);
      
    } catch (error) {
      console.error('Error loading bookings:', error);
      
      // Check if it's an index error
      if (error.message.includes('index')) {
        setError('Firestore Index Required: Please create a composite index for bookings collection with fields: futsalId, bookingDate, timeSlot (all Ascending). Go to Firebase Console → Firestore → Indexes to create it.');
      } else {
        setError(`Failed to load bookings: ${error.message}`);
      }
      
      setBookings([]);
      
    } finally {
      setLoading(false);
    }
  }, [currentUser?.uid, dateString]);

  // Memoize status update function
  const handleStatusUpdate = useCallback(async (bookingId, newStatus) => {
    try {
      setActionLoading(true);
      
      const bookingRef = doc(db, 'bookings', bookingId);
      await updateDoc(bookingRef, {
        status: newStatus,
        updatedAt: new Date()
      });
      
      // Refresh bookings
      await loadBookings();
      
      showMessage('success', `Booking ${newStatus} successfully`);
      setShowModal(false);
      
    } catch (error) {
      console.error('Error updating booking status:', error);
      showMessage('error', `Failed to update booking status: ${error.message}`);
    } finally {
      setActionLoading(false);
    }
  }, [loadBookings, showMessage]);

  // Memoize cancel booking function
  const handleCancelBooking = useCallback(async (booking) => {
    try {
      setActionLoading(true);
      
      const bookingRef = doc(db, 'bookings', booking.id);
      await updateDoc(bookingRef, {
        status: 'cancelled',
        updatedAt: new Date()
      });
      
      // Refresh bookings
      await loadBookings();
      
      showMessage('success', 'Booking cancelled successfully');
      setShowModal(false);
      
    } catch (error) {
      console.error('Error cancelling booking:', error);
      showMessage('error', `Failed to cancel booking: ${error.message}`);
    } finally {
      setActionLoading(false);
    }
  }, [loadBookings, showMessage]);

  // Manual booking functions
  const handleManualBookingClick = useCallback((timeSlot = '') => {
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
  }, []);

  const handleManualBookingChange = useCallback((e) => {
    const { name, value } = e.target;
    setManualBookingData(prev => ({
      ...prev,
      [name]: value
    }));
  }, []);

  const handleTimeSlotChange = useCallback((e) => {
    setSelectedTimeSlot(e.target.value);
  }, []);

  const handleManualBookingSubmit = useCallback(async (e) => {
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
      showMessage('error', `The time slot ${formatTimeSlot(selectedTimeSlot)} is already booked. Please choose another time slot.`);
      return;
    }

    setActionLoading(true);
    try {
      const newBooking = {
        futsalId: currentUser.uid,
        customerName: manualBookingData.customerName.trim(),
        customerPhone: manualBookingData.customerPhone.trim(),
        customerEmail: manualBookingData.customerEmail.trim() || '',
        bookingDate: dateString,
        timeSlot: selectedTimeSlot,
        amount: parseFloat(manualBookingData.amount),
        status: 'confirmed',
        notes: manualBookingData.notes.trim() || '',
        paymentStatus: manualBookingData.paymentStatus,
        bookedBy: 'admin',
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const bookingsRef = collection(db, 'bookings');
      await addDoc(bookingsRef, newBooking);
      
      await loadBookings();
      setShowManualBookingModal(false);
      showMessage('success', `Booking created successfully for ${formatTimeSlot(selectedTimeSlot)}`);
      
    } catch (error) {
      console.error('Error creating manual booking:', error);
      showMessage('error', `Failed to create booking: ${error.message}`);
    } finally {
      setActionLoading(false);
    }
  }, [selectedTimeSlot, manualBookingData, bookings, currentUser, dateString, loadBookings, showMessage, formatTimeSlot]);

  // Memoize booking click handler
  const handleBookingClick = useCallback((booking) => {
    setSelectedBooking(booking);
    setShowModal(true);
  }, []);

  // Memoize helper functions
  const getTimeSlotData = useCallback((timeSlot) => {
    const booking = bookings.find(b => b.timeSlot === timeSlot && b.status !== 'cancelled');
    const isPast = dateString === today && parseInt(timeSlot.split(':')[0]) < currentTime;
    const isCurrent = dateString === today && parseInt(timeSlot.split(':')[0]) === currentTime;
    
    return {
      booking,
      isPast,
      isCurrent,
      status: booking ? booking.status : 'available'
    };
  }, [bookings, dateString, today, currentTime]);

  // Get available time slots
  const getAvailableTimeSlots = useCallback(() => {
    return timeSlots.filter(slot => 
      !bookings.some(booking => booking.timeSlot === slot && booking.status !== 'cancelled')
    );
  }, [timeSlots, bookings]);

  // Memoize daily summary calculation
  const summary = useMemo(() => {
    const totalSlots = timeSlots.length;
    const activeBookings = bookings.filter(b => b.status !== 'cancelled');
    const bookedSlots = activeBookings.length;
    const availableSlots = totalSlots - bookedSlots;
    const totalRevenue = bookings
      .filter(b => b.status === 'confirmed' || b.status === 'completed')
      .reduce((sum, b) => sum + (b.amount || 0), 0);

    return {
      totalSlots,
      bookedSlots,
      availableSlots,
      totalRevenue,
      occupancyRate: totalSlots > 0 ? Math.round((bookedSlots / totalSlots) * 100) : 0
    };
  }, [timeSlots.length, bookings]);

  // Main useEffect with proper dependencies
  useEffect(() => {
    if (currentUser?.uid) {
      loadBookings();
      
      // Auto-refresh every 5 minutes
      const interval = setInterval(loadBookings, 5 * 60 * 1000);
      return () => clearInterval(interval);
    } else {
      setLoading(false);
      setError('No authenticated user found');
    }
  }, [currentUser?.uid, loadBookings]);

  // Loading state
  if (loading) {
    return (
      <div className="daily-bookings">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading bookings for {dateString}...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    const isIndexError = error.includes('index') || error.includes('Index Required');
    
    return (
      <div className="daily-bookings">
        <div className="error-container" style={{
          background: isIndexError ? '#fff3cd' : '#fee',
          border: `1px solid ${isIndexError ? '#ffeaa7' : '#fcc'}`,
          borderRadius: '8px',
          padding: '20px',
          margin: '20px',
          textAlign: 'center'
        }}>
          <h3>{isIndexError ? '🔧 Firestore Index Required' : '❌ Error Loading Bookings'}</h3>
          <p style={{ marginBottom: '15px' }}>{error}</p>
          
          {isIndexError && (
            <div style={{ 
              background: '#e7f3ff', 
              border: '1px solid #b3d9ff',
              borderRadius: '5px',
              padding: '15px',
              marginBottom: '15px',
              textAlign: 'left'
            }}>
              <strong>💡 Quick Fix:</strong>
              <ol style={{ marginTop: '10px', paddingLeft: '20px' }}>
                <li>Go to Firebase Console → Firestore Database → Indexes</li>
                <li>Click "Create Index"</li>
                <li>Collection ID: <code>bookings</code></li>
                <li>Add fields: <code>futsalId</code>, <code>bookingDate</code>, <code>timeSlot</code> (all Ascending)</li>
                <li>Click "Create Index" and wait for it to build</li>
              </ol>
            </div>
          )}
          
          <button 
            onClick={loadBookings}
            style={{
              background: '#007bff',
              color: 'white',
              border: 'none',
              padding: '10px 20px',
              borderRadius: '5px',
              cursor: 'pointer',
              marginTop: '10px'
            }}
          >
            🔄 Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="daily-bookings">
      {/* Header */}
      <div className="daily-header">
        <h2>
          {dateString === today ? "Today's Bookings" : `Bookings for ${selectedDate.toLocaleDateString()}`}
        </h2>
        <div className="header-actions">
          <button onClick={loadBookings} className="refresh-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"></polyline>
              <polyline points="1 20 1 14 7 14"></polyline>
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"></path>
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

      {/* Quick Stats */}
      <div className="quick-stats">
        <div className="stat-card">
          <div className="stat-value">{summary.bookedSlots}</div>
          <div className="stat-label">Booked Slots</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{summary.availableSlots}</div>
          <div className="stat-label">Available Slots</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{summary.occupancyRate}%</div>
          <div className="stat-label">Occupancy Rate</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">NPR {summary.totalRevenue.toLocaleString()}</div>
          <div className="stat-label">Total Revenue</div>
        </div>
      </div>

      {/* No Bookings Message */}
      {bookings.length === 0 && (
        <div className="no-data-message" style={{
          background: '#e7f3ff',
          border: '1px solid #b3d9ff',
          borderRadius: '8px',
          padding: '20px',
          margin: '20px 0',
          textAlign: 'center'
        }}>
          <h3>📅 No Bookings for {dateString}</h3>
          <p>All time slots are available for booking!</p>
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

      {/* Time Slot Grid */}
      <div className="time-slot-grid">
        {timeSlots.map(timeSlot => {
          const slotData = getTimeSlotData(timeSlot);
          const { booking, isPast, isCurrent, status } = slotData;
          
          return (
            <div
              key={timeSlot}
              className={`time-slot ${status} ${isPast ? 'past' : ''} ${isCurrent ? 'current' : ''}`}
              onClick={() => booking ? handleBookingClick(booking) : handleManualBookingClick(timeSlot)}
              style={{ cursor: booking ? 'pointer' : 'pointer' }}
            >
              <div className="time-slot-header">
                <div className="time-label">{formatTimeSlot(timeSlot)}</div>
                {booking && (
                  <div className={getStatusBadgeClass(booking.status)}>
                    {booking.status}
                  </div>
                )}
              </div>

              {booking ? (
                <div className="booking-info">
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

                  {booking.notes && (
                    <div className="booking-notes">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <polyline points="14,2 14,8 20,8"></polyline>
                      </svg>
                      {booking.notes}
                    </div>
                  )}
                </div>
              ) : (
                <div className="empty-slot">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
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
                    {new Date(dateString).toLocaleDateString('en-US', {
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
                        {formatTimeSlot(slot)} {isAvailable ? '' : '(Booked)'}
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
                      Selected: {formatTimeSlot(selectedTimeSlot)}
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
              <div className="booking-detail-row">
                <strong>Customer:</strong> {selectedBooking.customerName}
              </div>
              <div className="booking-detail-row">
                <strong>Phone:</strong> {selectedBooking.customerPhone}
              </div>
              <div className="booking-detail-row">
                <strong>Email:</strong> {selectedBooking.customerEmail || 'N/A'}
              </div>
              <div className="booking-detail-row">
                <strong>Time Slot:</strong> {formatTimeSlot(selectedBooking.timeSlot)}
              </div>
              <div className="booking-detail-row">
                <strong>Amount:</strong> NPR {selectedBooking.amount?.toLocaleString() || '0'}
              </div>
              <div className="booking-detail-row">
                <strong>Status:</strong> 
                <span className={getStatusBadgeClass(selectedBooking.status)}>
                  {selectedBooking.status}
                </span>
              </div>
              {selectedBooking.notes && (
                <div className="booking-detail-row">
                  <strong>Notes:</strong> {selectedBooking.notes}
                </div>
              )}
              <div className="booking-detail-row">
                <strong>Created:</strong> {selectedBooking.createdAt?.toDate?.()?.toLocaleString() || 'N/A'}
              </div>
            </div>
            
            <div className="modal-actions">
              {selectedBooking.status === 'pending' && (
                <button 
                  className="confirm-btn"
                  onClick={() => handleStatusUpdate(selectedBooking.id, 'confirmed')}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Processing...' : 'Confirm Booking'}
                </button>
              )}
              
              {selectedBooking.status === 'confirmed' && (
                <button 
                  className="complete-btn"
                  onClick={() => handleStatusUpdate(selectedBooking.id, 'completed')}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Processing...' : 'Mark as Completed'}
                </button>
              )}
              
              {selectedBooking.status !== 'cancelled' && selectedBooking.status !== 'completed' && (
                <button 
                  className="cancel-btn"
                  onClick={() => handleCancelBooking(selectedBooking)}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Processing...' : 'Cancel Booking'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Success/Error Messages */}
      {message.text && (
        <div className={`message-toast ${message.type}`}>
          {message.text}
        </div>
      )}
    </div>
  );
}

export default DailyBookings;