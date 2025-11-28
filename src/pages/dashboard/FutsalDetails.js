// src/pages/dashboard/FutsalDetails.js
import React, { useState, useEffect } from 'react';
import { db, doc, updateDoc } from '../../firebase';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png').default,
  iconUrl: require('leaflet/dist/images/marker-icon.png').default,
  shadowUrl: require('leaflet/dist/images/marker-shadow.png').default,
});

const FutsalDetails = ({ futsalData }) => {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    fees: 0,
    location: { lat: 27.7172, lng: 85.3240 },
    ownerId: '',
    isActive: true,  // Added proper boolean field
    hasShowers: false,  // Example additional boolean field
    ...futsalData
  });
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);
        
        if (futsalData) {
          // Convert any number-based booleans to proper booleans
          const normalizedData = {
            ...futsalData,
            isActive: futsalData.isActive === 1 ? true : Boolean(futsalData.isActive),
            hasShowers: futsalData.hasShowers === 1 ? true : Boolean(futsalData.hasShowers)
          };
          
          setFormData(prev => ({
            ...prev,
            ...normalizedData
          }));
        } else {
          setError('No futsal data available');
        }
      } catch (err) {
        setError('Failed to load futsal data');
        console.error('Error loading futsal data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [futsalData]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    // Handle checkbox inputs differently
    const newValue = type === 'checkbox' ? checked : value;
    
    setFormData(prev => ({ 
      ...prev, 
      [name]: type === 'number' ? Number(value) : newValue 
    }));
  };

  const handleLocationChange = (latlng) => {
    setFormData(prev => ({
      ...prev,
      location: { lat: latlng.lat, lng: latlng.lng }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const docRef = doc(db, 'futsals', formData.ownerId);
      await updateDoc(docRef, formData);
      setIsEditing(false);
    } catch (err) {
      setError('Failed to save changes');
      console.error('Error updating document:', err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="loading-message">Loading futsal data...</div>;
  }

  if (error) {
    return (
      <div className="error-message">
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  return (
    <div className="futsal-details">
      {error && <div className="error-banner">{error}</div>}
      
      <h2>Futsal Details</h2>
      
      {!isEditing ? (
        <div className="details-view">
          <p><strong>Name:</strong> {formData.name || 'Not available'}</p>
          <p><strong>Phone:</strong> {formData.phone || 'Not available'}</p>
          <p><strong>Address:</strong> {formData.address || 'Not available'}</p>
          <p><strong>Fees:</strong> ${formData.fees || 0} per hour</p>
          <p><strong>Status:</strong> {formData.isActive ? 'Active' : 'Inactive'}</p>
          <p><strong>Facilities:</strong> {formData.hasShowers ? 'Showers available' : 'No showers'}</p>
          
          <div className="map-container" style={{ height: '300px', width: '100%' }}>
            <MapContainer
              center={[formData.location?.lat || 27.7172, formData.location?.lng || 85.3240]}
              zoom={15}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {formData.location && (
                <Marker position={[formData.location.lat, formData.location.lng]}>
                  <Popup>{formData.name || 'Futsal Location'}</Popup>
                </Marker>
              )}
            </MapContainer>
          </div>
          <button onClick={() => setIsEditing(true)}>Edit Details</button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Futsal Name</label>
            <input
              type="text"
              name="name"
              value={formData.name || ''}
              onChange={handleChange}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Phone Number</label>
            <input
              type="tel"
              name="phone"
              value={formData.phone || ''}
              onChange={handleChange}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Address</label>
            <input
              type="text"
              name="address"
              value={formData.address || ''}
              onChange={handleChange}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Hourly Fees ($)</label>
            <input
              type="number"
              name="fees"
              value={formData.fees || ''}
              onChange={handleChange}
              min="0"
              required
            />
          </div>
          
          <div className="form-group checkbox-group">
            <label>
              <input
                type="checkbox"
                name="isActive"
                checked={formData.isActive}
                onChange={handleChange}
              />
              Futsal is Active
            </label>
          </div>
          
          <div className="form-group checkbox-group">
            <label>
              <input
                type="checkbox"
                name="hasShowers"
                checked={formData.hasShowers}
                onChange={handleChange}
              />
              Has Shower Facilities
            </label>
          </div>
          
          <div className="form-group">
            <label>Location (click on map to update)</label>
            <div className="map-container" style={{ height: '300px', width: '100%' }}>
              <MapContainer
                center={[formData.location?.lat || 27.7172, formData.location?.lng || 85.3240]}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
                onClick={(e) => handleLocationChange(e.latlng)}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {formData.location && (
                  <Marker position={[formData.location.lat, formData.location.lng]}>
                    <Popup>{formData.name || 'Futsal Location'}</Popup>
                  </Marker>
                )}
              </MapContainer>
            </div>
          </div>
          
          <div className="form-actions">
            <button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button 
              type="button" 
              onClick={() => setIsEditing(false)}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default FutsalDetails;