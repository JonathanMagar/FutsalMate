import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase';
import {
  collection,
  query,
  where,
  getDocs,
  getDoc,
  updateDoc,
  doc,
  Timestamp
} from 'firebase/firestore';
import { Link } from 'react-router-dom';
import './bookings.css';

const Bookings = () => {
  const { currentUser } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [futsal, setFutsal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError('');
        
        if (!currentUser) {
          throw new Error('No authenticated user');
        }

        // 1. Get user document
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (!userDoc.exists()) {
          throw new Error('User document not found');
        }

        const futsalId = userDoc.data().futsalId;
        if (!futsalId) {
          throw new Error('No futsal associated with this account');
        }

        // 2. Prepare date range (today)
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        
        const todayEnd = new Date(todayStart);
        todayEnd.setDate(todayEnd.getDate() + 1);

        // 3. Fetch data
        const futsalPromise = getDoc(doc(db, 'futsals', futsalId));
        const bookingsPromise = getDocs(query(
          collection(db, 'bookings'),
          where('futsalId', '==', futsalId),
          where('date', '>=', Timestamp.fromDate(todayStart)),
          where('date', '<', Timestamp.fromDate(todayEnd))
        ));

        const [futsalDoc, bookingsSnapshot] = await Promise.all([
          futsalPromise,
          bookingsPromise
        ]);

        if (!futsalDoc.exists()) {
          throw new Error('Futsal document not found');
        }

        setFutsal(futsalDoc.data());
        setBookings(bookingsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          date: doc.data().date?.toDate() || new Date()
        })));

      } catch (err) {
        console.error('Booking fetch error:', err);
        setError(err.message || 'Failed to load bookings');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [currentUser]);

  const handleStatusChange = async (bookingId, newStatus) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: newStatus,
        updatedAt: Timestamp.now()
      });

      setBookings(prev => prev.map(booking =>
        booking.id === bookingId ? { ...booking, status: newStatus } : booking
      ));
    } catch (err) {
      console.error('Error updating booking:', err);
      setError('Failed to update booking status');
    }
  };

  // Generate time slots (7AM-8PM)
  const timeSlots = Array.from({ length: 13 }, (_, i) => i + 7);

  if (loading) return <div className="loading">Loading bookings...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    
    <div className="bookings-container">
      <div className="bookings-header">
        <h2>Today's Bookings</h2>
        <Link to="/dashboard/tomorrow-bookings" className="view-tomorrow-btn">
          View Tomorrow's Bookings
        </Link>
      </div>

      <div className="time-slots-grid">
        {timeSlots.map(hour => {
          const booking = bookings.find(b => 
            b.hour === hour && 
            new Date(b.date).toDateString() === new Date().toDateString()
          );
          
          const isAvailable = futsal?.availability.today[hour - 7] === "1";
          const isBooked = booking && booking.status !== 'cancelled';

          return (
            <div key={hour} className={`time-slot ${isBooked ? 'booked' : isAvailable ? 'available' : 'closed'}`}>
              <div className="slot-header">
                <span>{hour}:00 - {hour + 1}:00</span>
                <span className="slot-status">
                  {isBooked ? 'BOOKED' : isAvailable ? 'AVAILABLE' : 'CLOSED'}
                </span>
              </div>
              
              {isBooked && (
                <div className="booking-details">
                  <p>User: {booking.userName}</p>
                  <p>Phone: {booking.userPhone}</p>
                  <p>Status: <span className={`status ${booking.status}`}>{booking.status}</span></p>
                  <div className="booking-actions">
                    {booking.status === 'pending' && (
                      <>
                        <button onClick={() => handleStatusChange(booking.id, 'confirmed')}>
                          Confirm
                        </button>
                        <button onClick={() => handleStatusChange(booking.id, 'cancelled')}>
                          Cancel
                        </button>
                      </>
                    )}
                    {booking.status === 'confirmed' && (
                      <button onClick={() => handleStatusChange(booking.id, 'cancelled')}>
                        Cancel Booking
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Bookings;