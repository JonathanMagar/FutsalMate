import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../firebase';
import { collection, addDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './CreateFutsal.css';

// Fix for default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png').default,
  iconUrl: require('leaflet/dist/images/marker-icon.png').default,
  shadowUrl: require('leaflet/dist/images/marker-shadow.png').default,
});

const CreateFutsal = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  
  const OPERATIONAL_HOURS = 13; // 7AM-8PM (13 hours)
  const [futsalData, setFutsalData] = useState({
    name: '',
    address: '',
    phone: '',
    location: { lat: 27.7172, lng: 85.3240 },
    fees: 1000,
    photoURL: '',
    openingTime: 7,    // Fixed 7AM opening
    closingTime: 20,   // Fixed 8PM closing
    availability: {
      today: Array(OPERATIONAL_HOURS).fill("1"),
      tomorrow: Array(OPERATIONAL_HOURS).fill("1")
    }
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeDay, setActiveDay] = useState('today');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFutsalData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleLocationChange = (lat, lng) => {
    setFutsalData(prev => ({
      ...prev,
      location: { lat, lng }
    }));
  };

  const toggleAvailability = (day, hourIndex) => {
    setFutsalData(prev => {
      const newAvailability = [...prev.availability[day]];
      newAvailability[hourIndex] = newAvailability[hourIndex] === "1" ? "0" : "1";
      
      return {
        ...prev,
        availability: {
          ...prev.availability,
          [day]: newAvailability
        }
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!futsalData.name || !futsalData.address || !futsalData.phone) {
      setError('Please fill all required fields');
      return;
    }

    try {
      setLoading(true);
      
      // Prepare the futsal document
      const futsalDoc = {
        ...futsalData,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // Create futsal document
      const futsalRef = await addDoc(collection(db, 'futsals'), futsalDoc);

      // Update user document
      await updateDoc(doc(db, 'users', currentUser.uid), {
        futsalId: futsalRef.id,
        role: 'admin',
        updatedAt: serverTimestamp()
      });

      navigate('/dashboard');
      
    } catch (err) {
      console.error('Error creating futsal:', err);
      setError('Failed to create futsal profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatHour = (hour) => {
    return hour < 12 ? `${hour} AM` : `${hour === 12 ? 12 : hour - 12} PM`;
  };

  return (
    <div className="create-futsal-container">
      <h2>Create Futsal Profile</h2>
      {error && <div className="error-alert">{error}</div>}
      
      <form onSubmit={handleSubmit}>
        {/* Keep all existing form fields (name, address, etc.) */}
        {/* Remove openingTime/openingHours selects since they're fixed */}

        <div className="form-group">
          <label>Availability Management</label>
          <div className="day-selector">
            <button
              type="button"
              className={activeDay === 'today' ? 'active' : ''}
              onClick={() => setActiveDay('today')}
            >
              Today
            </button>
            <button
              type="button"
              className={activeDay === 'tomorrow' ? 'active' : ''}
              onClick={() => setActiveDay('tomorrow')}
            >
              Tomorrow
            </button>
          </div>
          
          <div className="availability-grid">
            {Array.from({ length: OPERATIONAL_HOURS }).map((_, index) => {
              const hour = 7 + index; // 7AM to 8PM
              return (
                <div
                  key={hour}
                  className={`availability-hour ${
                    futsalData.availability[activeDay][index] === "1" ? 'available' : 'unavailable'
                  }`}
                  onClick={() => toggleAvailability(activeDay, index)}
                  title={`${formatHour(hour)} - ${formatHour(hour + 1)}`}
                >
                  <span>{formatHour(hour)}</span>
                  <span>{futsalData.availability[activeDay][index] === "1" ? '✓' : '✗'}</span>
                </div>
              );
            })}
          </div>
          <p className="availability-hint">
            Click time slots to toggle availability (7AM-8PM only)
          </p>
        </div>

        {/* Keep location map and submit button */}
        <button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create Futsal'}
        </button>
      </form>
    </div>
  );
};

export default CreateFutsal;