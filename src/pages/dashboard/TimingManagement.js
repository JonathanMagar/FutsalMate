// src/pages/dashboard/TimingManagement.js
import React, { useState, useEffect } from 'react';
import { db, doc, updateDoc } from '../../firebase';

const TimingManagement = ({ futsalData }) => {
  const [timings, setTimings] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (futsalData?.timings) {
      setTimings(futsalData.timings);
    } else {
      // Initialize with default timings if none exist
      setTimings([
        { day: 'Monday', slots: [] },
        { day: 'Tuesday', slots: [] },
        { day: 'Wednesday', slots: [] },
        { day: 'Thursday', slots: [] },
        { day: 'Friday', slots: [] },
        { day: 'Saturday', slots: [] },
        { day: 'Sunday', slots: [] }
      ]);
    }
  }, [futsalData]);

  const handleTimeChange = (dayIndex, slotIndex, field, value) => {
    const newTimings = [...timings];
    newTimings[dayIndex].slots[slotIndex][field] = value;
    setTimings(newTimings);
  };

  const addTimeSlot = (dayIndex) => {
    const newTimings = [...timings];
    newTimings[dayIndex].slots.push({
      start: '09:00',
      end: '10:00',
      available: true
    });
    setTimings(newTimings);
  };

  const removeTimeSlot = (dayIndex, slotIndex) => {
    const newTimings = [...timings];
    newTimings[dayIndex].slots.splice(slotIndex, 1);
    setTimings(newTimings);
  };

  const saveTimings = async () => {
    setLoading(true);
    try {
      const docRef = doc(db, 'futsals', futsalData.ownerId);
      await updateDoc(docRef, { timings });
    } catch (error) {
      console.error('Error updating timings:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="timing-management">
      <h2>Timing and Availability</h2>
      
      <div className="days-container">
        {timings.map((day, dayIndex) => (
          <div key={day.day} className="day-card">
            <h3>{day.day}</h3>
            
            <div className="time-slots">
              {day.slots.map((slot, slotIndex) => (
                <div key={slotIndex} className="time-slot">
                  <input
                    type="time"
                    value={slot.start}
                    onChange={(e) => handleTimeChange(dayIndex, slotIndex, 'start', e.target.value)}
                  />
                  <span>to</span>
                  <input
                    type="time"
                    value={slot.end}
                    onChange={(e) => handleTimeChange(dayIndex, slotIndex, 'end', e.target.value)}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={slot.available}
                      onChange={(e) => handleTimeChange(dayIndex, slotIndex, 'available', e.target.checked)}
                    />
                    Available
                  </label>
                  <button onClick={() => removeTimeSlot(dayIndex, slotIndex)}>Remove</button>
                </div>
              ))}
              
              <button onClick={() => addTimeSlot(dayIndex)}>Add Time Slot</button>
            </div>
          </div>
        ))}
      </div>
      
      <button onClick={saveTimings} disabled={loading}>
        {loading ? 'Saving...' : 'Save All Timings'}
      </button>
    </div>
  );
};

export default TimingManagement;