import React, { useState } from 'react';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../.././firebase'; // Adjust path based on your structure
import { useAuth } from '../../context/AuthContext';

const CreateTestBookings = () => {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const { currentUser } = useAuth();

  // Sample booking data
  const testBookings = [
    {
      customerName: 'John Doe',
      customerPhone: '+9779876543210',
      bookingTime: '09:00',
      timeSlot: '09:00-10:00',
      courtNumber: 1,
      totalAmount: 1000
    },
    {
      customerName: 'Jane Smith',
      customerPhone: '+9779876543211',
      bookingTime: '10:00',
      timeSlot: '10:00-11:00',
      courtNumber: 1,
      totalAmount: 1000
    },
    {
      customerName: 'Mike Johnson',
      customerPhone: '+9779876543212',
      bookingTime: '14:00',
      timeSlot: '14:00-15:00',
      courtNumber: 2,
      totalAmount: 1200
    },
    {
      customerName: 'Sarah Wilson',
      customerPhone: '+9779876543213',
      bookingTime: '16:00',
      timeSlot: '16:00-17:00',
      courtNumber: 1,
      totalAmount: 1000
    }
  ];

  const createTodaysBookings = async () => {
    if (!currentUser) {
      setMessage('Please login first');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
      const bookingsCreated = [];

      for (const booking of testBookings) {
        const bookingData = {
          futsalId: currentUser.uid, // Your admin UID
          userId: `customer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          customerName: booking.customerName,
          customerPhone: booking.customerPhone,
          bookingDate: today, // Today's date
          bookingTime: booking.bookingTime,
          timeSlot: booking.timeSlot,
          status: 'confirmed',
          courtNumber: booking.courtNumber,
          totalAmount: booking.totalAmount,
          duration: 60, // 1 hour
          createdAt: Timestamp.now()
        };

        const docRef = await addDoc(collection(db, 'bookings'), bookingData);
        bookingsCreated.push(docRef.id);
      }

      setMessage(`✅ Successfully created ${bookingsCreated.length} test bookings for today!`);
      console.log('Created booking IDs:', bookingsCreated);

    } catch (error) {
      console.error('Error creating bookings:', error);
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const createTomorrowsBookings = async () => {
    if (!currentUser) {
      setMessage('Please login first');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      // Tomorrow's date
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowString = tomorrow.toISOString().split('T')[0];

      const tomorrowBookings = [
        {
          customerName: 'David Brown',
          customerPhone: '+9779876543214',
          bookingTime: '08:00',
          timeSlot: '08:00-09:00',
          courtNumber: 1,
          totalAmount: 1000
        },
        {
          customerName: 'Lisa Garcia',
          customerPhone: '+9779876543215',
          bookingTime: '11:00',
          timeSlot: '11:00-12:00',
          courtNumber: 2,
          totalAmount: 1200
        }
      ];

      const bookingsCreated = [];

      for (const booking of tomorrowBookings) {
        const bookingData = {
          futsalId: currentUser.uid,
          userId: `customer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          customerName: booking.customerName,
          customerPhone: booking.customerPhone,
          bookingDate: tomorrowString,
          bookingTime: booking.bookingTime,
          timeSlot: booking.timeSlot,
          status: 'confirmed',
          courtNumber: booking.courtNumber,
          totalAmount: booking.totalAmount,
          duration: 60,
          createdAt: Timestamp.now()
        };

        const docRef = await addDoc(collection(db, 'bookings'), bookingData);
        bookingsCreated.push(docRef.id);
      }

      setMessage(`✅ Successfully created ${bookingsCreated.length} test bookings for tomorrow!`);

    } catch (error) {
      console.error('Error creating tomorrow bookings:', error);
      setMessage(`❌ Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      padding: '20px', 
      backgroundColor: '#f8f9fa', 
      borderRadius: '8px', 
      margin: '20px',
      border: '1px solid #dee2e6'
    }}>
      <h2>🛠️ Create Test Bookings</h2>
      <p>This will create sample booking data in your Firestore database.</p>
      
      <div style={{ marginBottom: '20px' }}>
        <p><strong>Your Futsal ID:</strong> {currentUser?.uid || 'Not logged in'}</p>
        <p><strong>Today's Date:</strong> {new Date().toISOString().split('T')[0]}</p>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button 
          onClick={createTodaysBookings}
          disabled={loading || !currentUser}
          style={{
            padding: '10px 20px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.6 : 1
          }}
        >
          {loading ? 'Creating...' : 'Create Today\'s Bookings (4)'}
        </button>

        <button 
          onClick={createTomorrowsBookings}
          disabled={loading || !currentUser}
          style={{
            padding: '10px 20px',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.6 : 1
          }}
        >
          {loading ? 'Creating...' : 'Create Tomorrow\'s Bookings (2)'}
        </button>
      </div>

      {message && (
        <div style={{
          padding: '10px',
          borderRadius: '4px',
          backgroundColor: message.includes('✅') ? '#d4edda' : '#f8d7da',
          color: message.includes('✅') ? '#155724' : '#721c24',
          border: `1px solid ${message.includes('✅') ? '#c3e6cb' : '#f5c6cb'}`
        }}>
          {message}
        </div>
      )}

      <div style={{ marginTop: '20px', fontSize: '14px', color: '#6c757d' }}>
        <h4>What this creates:</h4>
        <ul>
          <li>Today's bookings: 4 confirmed bookings at different times</li>
          <li>Tomorrow's bookings: 2 confirmed bookings</li>
          <li>All linked to your futsal (futsalId = your admin UID)</li>
          <li>Proper date formats for querying</li>
        </ul>
      </div>
    </div>
  );
};

export default CreateTestBookings;