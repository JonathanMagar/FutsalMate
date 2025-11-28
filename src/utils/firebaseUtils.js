import { db } from '../firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  updateDoc, 
  deleteDoc,
  addDoc,
  serverTimestamp,
  limit,
  writeBatch
} from 'firebase/firestore';

// ===== UTILITY FUNCTIONS =====

// Generate time slots from 7 AM to 8 PM (13 slots)
export const generateTimeSlots = () => {
  const slots = {};
  for (let hour = 7; hour <= 19; hour++) {
    const timeSlot = hour.toString().padStart(2, '0') + ':00';
    slots[timeSlot] = 1; // 1 = available, 0 = booked
  }
  return slots;
};

// Format date to YYYY-MM-DD
export const formatDate = (date) => {
  return date.toISOString().split('T')[0];
};

// Get today's date string
export const getTodayDate = () => {
  return formatDate(new Date());
};

// Get tomorrow's date string
export const getTomorrowDate = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return formatDate(tomorrow);
};

// ===== AVAILABILITY FUNCTIONS =====

// Initialize availability for a specific date
export const initializeAvailability = async (futsalId, date) => {
  try {
    const availabilityId = `${futsalId}_${date}`;
    const availabilityRef = doc(db, 'availability', availabilityId);
    
    // Check if availability already exists
    const availabilityDoc = await getDoc(availabilityRef);
    
    if (!availabilityDoc.exists()) {
      const availabilityData = {
        futsalId: futsalId,
        date: date,
        timeSlots: generateTimeSlots(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      
      await setDoc(availabilityRef, availabilityData);
      console.log(`Availability initialized for ${date}`);
      return availabilityData;
    }
    
    return availabilityDoc.data();
  } catch (error) {
    console.error('Error initializing availability:', error);
    throw error;
  }
};

// Get availability for a specific date
export const getAvailability = async (futsalId, date) => {
  try {
    const availabilityId = `${futsalId}_${date}`;
    const availabilityRef = doc(db, 'availability', availabilityId);
    const availabilityDoc = await getDoc(availabilityRef);
    
    if (availabilityDoc.exists()) {
      return availabilityDoc.data();
    } else {
      // Initialize if doesn't exist
      return await initializeAvailability(futsalId, date);
    }
  } catch (error) {
    console.error('Error getting availability:', error);
    throw error;
  }
};

// Get today's availability
export const getTodayAvailability = async (futsalId) => {
  return await getAvailability(futsalId, getTodayDate());
};

// Get tomorrow's availability
export const getTomorrowAvailability = async (futsalId) => {
  return await getAvailability(futsalId, getTomorrowDate());
};

// Update time slot availability
export const updateAvailabilitySlot = async (futsalId, date, timeSlot, isAvailable) => {
  try {
    const availabilityId = `${futsalId}_${date}`;
    const availabilityRef = doc(db, 'availability', availabilityId);
    
    const updateData = {
      [`timeSlots.${timeSlot}`]: isAvailable ? 1 : 0,
      updatedAt: serverTimestamp()
    };
    
    await updateDoc(availabilityRef, updateData);
    console.log(`Time slot ${timeSlot} updated to ${isAvailable ? 'available' : 'booked'}`);
  } catch (error) {
    console.error('Error updating time slot availability:', error);
    throw error;
  }
};

// Check if a time slot is available
export const isSlotAvailable = async (futsalId, date, timeSlot) => {
  try {
    const availability = await getAvailability(futsalId, date);
    return availability.timeSlots[timeSlot] === 1;
  } catch (error) {
    console.error('Error checking slot availability:', error);
    return false;
  }
};

// Initialize futsal availability for multiple days
export const initializeFutsalAvailability = async (futsalId, days = 30) => {
  try {
    const today = new Date();
    const promises = [];
    
    for (let i = 0; i < days; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const dateString = formatDate(date);
      
      promises.push(initializeAvailability(futsalId, dateString));
    }
    
    await Promise.all(promises);
    console.log(`Availability initialized for ${days} days`);
  } catch (error) {
    console.error('Error initializing multiple days availability:', error);
    throw error;
  }
};

// Bulk update availability (useful for maintenance)
export const bulkUpdateAvailability = async (futsalId, date, updates) => {
  try {
    const availabilityId = `${futsalId}_${date}`;
    const availabilityRef = doc(db, 'availability', availabilityId);
    
    const updateData = {
      updatedAt: serverTimestamp()
    };
    
    // Add all slot updates
    Object.keys(updates).forEach(timeSlot => {
      updateData[`timeSlots.${timeSlot}`] = updates[timeSlot];
    });
    
    await updateDoc(availabilityRef, updateData);
    console.log(`Bulk updated availability for ${date}`);
  } catch (error) {
    console.error('Error bulk updating availability:', error);
    throw error;
  }
};

// ===== BOOKING FUNCTIONS =====

// Create a new booking
export const createBooking = async (bookingData) => {
  try {
    // Add booking to bookings collection
    const bookingRef = await addDoc(collection(db, 'bookings'), {
      ...bookingData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    // Update availability to mark time slot as booked (0)
    await updateAvailabilitySlot(
      bookingData.futsalId, 
      bookingData.bookingDate, 
      bookingData.timeSlot, 
      false
    );
    
    console.log('Booking created successfully:', bookingRef.id);
    return bookingRef.id;
  } catch (error) {
    console.error('Error creating booking:', error);
    throw error;
  }
};

// Cancel a booking
export const cancelBooking = async (bookingId, futsalId, bookingDate, timeSlot) => {
  try {
    // Update booking status
    const bookingRef = doc(db, 'bookings', bookingId);
    await updateDoc(bookingRef, {
      status: 'cancelled',
      updatedAt: serverTimestamp()
    });
    
    // Mark time slot as available again (1)
    await updateAvailabilitySlot(futsalId, bookingDate, timeSlot, true);
    
    console.log('Booking cancelled successfully');
  } catch (error) {
    console.error('Error cancelling booking:', error);
    throw error;
  }
};

// Update booking status
export const updateBookingStatus = async (bookingId, newStatus) => {
  try {
    const bookingRef = doc(db, 'bookings', bookingId);
    await updateDoc(bookingRef, {
      status: newStatus,
      updatedAt: serverTimestamp()
    });
    
    console.log(`Booking ${bookingId} status updated to ${newStatus}`);
  } catch (error) {
    console.error('Error updating booking status:', error);
    throw error;
  }
};

// Get bookings for a specific date
export const getBookingsForDate = async (futsalId, date) => {
  try {
    const bookingsQuery = query(
      collection(db, 'bookings'),
      where('futsalId', '==', futsalId),
      where('bookingDate', '==', date),
      where('status', '!=', 'cancelled'),
      orderBy('status'),
      orderBy('timeSlot')
    );
    
    const querySnapshot = await getDocs(bookingsQuery);
    const bookings = [];
    
    querySnapshot.forEach((doc) => {
      bookings.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return bookings;
  } catch (error) {
    console.error('Error getting bookings for date:', error);
    throw error;
  }
};

// Get bookings for date range
export const getBookingsForDateRange = async (futsalId, startDate, endDate) => {
  try {
    const bookingsQuery = query(
      collection(db, 'bookings'),
      where('futsalId', '==', futsalId),
      where('bookingDate', '>=', startDate),
      where('bookingDate', '<=', endDate),
      orderBy('bookingDate'),
      orderBy('timeSlot')
    );
    
    const querySnapshot = await getDocs(bookingsQuery);
    const bookings = [];
    
    querySnapshot.forEach((doc) => {
      bookings.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return bookings;
  } catch (error) {
    console.error('Error getting bookings for date range:', error);
    throw error;
  }
};

// ===== DASHBOARD STATS FUNCTIONS =====

// Get today's booking statistics
export const getTodayStats = async (futsalId) => {
  try {
    const today = getTodayDate();
    const bookings = await getBookingsForDate(futsalId, today);
    
    const stats = {
      totalBookings: bookings.length,
      confirmedBookings: bookings.filter(b => b.status === 'confirmed').length,
      pendingBookings: bookings.filter(b => b.status === 'pending').length,
      completedBookings: bookings.filter(b => b.status === 'completed').length,
      totalRevenue: bookings
        .filter(b => b.status === 'confirmed' || b.status === 'completed')
        .reduce((sum, b) => sum + (b.amount || 0), 0),
      date: today
    };
    
    return stats;
  } catch (error) {
    console.error('Error getting today stats:', error);
    return {
      totalBookings: 0,
      confirmedBookings: 0,
      pendingBookings: 0,
      completedBookings: 0,
      totalRevenue: 0,
      date: getTodayDate()
    };
  }
};

// Get tomorrow's booking statistics
export const getTomorrowStats = async (futsalId) => {
  try {
    const tomorrow = getTomorrowDate();
    const bookings = await getBookingsForDate(futsalId, tomorrow);
    
    const stats = {
      totalBookings: bookings.length,
      confirmedBookings: bookings.filter(b => b.status === 'confirmed').length,
      pendingBookings: bookings.filter(b => b.status === 'pending').length,
      completedBookings: bookings.filter(b => b.status === 'completed').length,
      totalRevenue: bookings
        .filter(b => b.status === 'confirmed' || b.status === 'completed')
        .reduce((sum, b) => sum + (b.amount || 0), 0),
      date: tomorrow
    };
    
    return stats;
  } catch (error) {
    console.error('Error getting tomorrow stats:', error);
    return {
      totalBookings: 0,
      confirmedBookings: 0,
      pendingBookings: 0,
      completedBookings: 0,
      totalRevenue: 0,
      date: getTomorrowDate()
    };
  }
};

// Get recent activity (last 10 bookings)
export const getRecentActivity = async (futsalId) => {
  try {
    const recentQuery = query(
      collection(db, 'bookings'),
      where('futsalId', '==', futsalId),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    
    const querySnapshot = await getDocs(recentQuery);
    const activities = [];
    
    querySnapshot.forEach((doc) => {
      const booking = doc.data();
      activities.push({
        id: doc.id,
        type: 'booking',
        message: `${booking.customerName} booked ${booking.timeSlot} on ${booking.bookingDate}`,
        status: booking.status,
        timestamp: booking.createdAt,
        ...booking
      });
    });
    
    return activities;
  } catch (error) {
    console.error('Error getting recent activity:', error);
    return [];
  }
};

// ===== FUTSAL SETTINGS FUNCTIONS =====

// Get futsal settings
export const getFutsalSettings = async (futsalId) => {
  try {
    const settingsRef = doc(db, 'futsalSettings', futsalId);
    const settingsDoc = await getDoc(settingsRef);
    
    if (settingsDoc.exists()) {
      return settingsDoc.data();
    } else {
      // Create default settings if doesn't exist
      const defaultSettings = {
        futsalId: futsalId,
        operatingHours: { start: "07:00", end: "20:00" },
        pricePerHour: 1000, // Default price
        timeSlotDuration: 60,
        autoConfirmBookings: true,
        advanceBookingDays: 7,
        cancellationPolicy: "Cancellation allowed up to 2 hours before booking time",
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      
      await setDoc(settingsRef, defaultSettings);
      return defaultSettings;
    }
  } catch (error) {
    console.error('Error getting futsal settings:', error);
    throw error;
  }
};

// Update futsal settings
export const updateFutsalSettings = async (futsalId, updates) => {
  try {
    const settingsRef = doc(db, 'futsalSettings', futsalId);
    await updateDoc(settingsRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
    
    console.log('Futsal settings updated successfully');
  } catch (error) {
    console.error('Error updating futsal settings:', error);
    throw error;
  }
};

// ===== HELPER FUNCTIONS =====

// Book a time slot (comprehensive function)
export const bookTimeSlot = async (futsalId, customerData) => {
  try {
    // 1. Check if time slot is available
    const availability = await getAvailability(futsalId, customerData.bookingDate);
    
    if (availability.timeSlots[customerData.timeSlot] === 0) {
      throw new Error('Time slot is not available');
    }
    
    // 2. Create booking
    const bookingData = {
      futsalId: futsalId,
      customerName: customerData.customerName,
      customerPhone: customerData.customerPhone,
      customerEmail: customerData.customerEmail || '',
      bookingDate: customerData.bookingDate,
      timeSlot: customerData.timeSlot,
      amount: customerData.amount,
      status: 'confirmed', // or 'pending' based on settings
      notes: customerData.notes || '',
      paymentStatus: 'pending',
      createdBy: 'customer'
    };
    
    const bookingId = await createBooking(bookingData);
    return bookingId;
  } catch (error) {
    console.error('Error booking time slot:', error);
    throw error;
  }
};

// Setup new futsal (initialize everything)
export const setupNewFutsal = async (futsalId) => {
  try {
    // 1. Initialize futsal settings
    await getFutsalSettings(futsalId);
    
    // 2. Initialize availability for next 30 days
    await initializeFutsalAvailability(futsalId, 30);
    
    console.log('New futsal setup completed');
  } catch (error) {
    console.error('Error setting up new futsal:', error);
    throw error;
  }
};