// utils/initializeAvailability.js
export const generateDaySlots = () => {
  const slots = {};
  for (let hour = 7; hour <= 20; hour++) {
    const time = `${hour.toString().padStart(2, '0')}:00`;
    slots[time] = { available: 1, bookedBy: null };
  }
  return slots;
};

// Usage in DashboardHome.js
const initializeNewDate = async (date) => {
  const slots = generateDaySlots();
  await updateDoc(doc(db, "futsalCourts", courtId), {
    [`availability.${date}`]: slots
  });
};
