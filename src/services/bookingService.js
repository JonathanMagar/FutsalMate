import { db } from '../firebase';
import { doc, getDoc, setDoc, updateDoc, collection, serverTimestamp } from 'firebase/firestore';

// Initialize availability for a specific date
export const initializeAvailability = async (futsalId, date) => {
  const slots = {};
  for (let hour = 7; hour <= 20; hour++) {
    const time = `${hour.toString().padStart(2, '0')}:00`;
    slots[time] = { available: 1, bookedBy: null };
  }

  await updateDoc(doc(db, 'futsals', futsalId), {
    [`availability.${date}`]: slots
  });
};

// Check slot availability
export const checkAvailability = async (futsalId, date, time) => {
  const futsalDoc = await getDoc(doc(db, 'futsals', futsalId));
  const availability = futsalDoc.data()?.availability?.[date]?.[time];
  return availability?.available === 1;
};

// Create booking
export const createBooking = async (bookingData) => {
  const { futsalId, userId, userName, date, time } = bookingData;
  
  // 1. Create booking document
  const bookingRef = doc(collection(db, 'bookings'));
  await setDoc(bookingRef, {
    ...bookingData,
    status: "confirmed",
    createdAt: serverTimestamp()
  });

  // 2. Update futsal availability
  await updateDoc(doc(db, 'futsals', futsalId), {
    [`availability.${date}.${time}.available`]: 0,
    [`availability.${date}.${time}.bookedBy`]: userId
  });

  return bookingRef.id;
};