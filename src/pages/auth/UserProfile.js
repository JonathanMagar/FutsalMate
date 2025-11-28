// UserProfile.js - Component to display user information from Firestore
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

function UserProfile() {
  const { currentUser } = useAuth();
  const [userProfile, setUserProfile] = useState(null);
  const [futsalSettings, setFutsalSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (currentUser?.uid) {
      loadUserData();
    }
  }, [currentUser]);

  const loadUserData = async () => {
    try {
      setLoading(true);
      
      // Load user profile
      const userRef = doc(db, 'users', currentUser.uid);
      const userSnap = await getDoc(userRef);
      
      if (userSnap.exists()) {
        const userData = userSnap.data();
        setUserProfile(userData);
        console.log('👤 User profile loaded:', userData);
      } else {
        console.log('❌ No user profile found');
      }

      // Load futsal settings
      const futsalRef = doc(db, 'futsalSettings', currentUser.uid);
      const futsalSnap = await getDoc(futsalRef);
      
      if (futsalSnap.exists()) {
        const futsalData = futsalSnap.data();
        setFutsalSettings(futsalData);
        console.log('🏟️ Futsal settings loaded:', futsalData);
      } else {
        console.log('❌ No futsal settings found');
      }

    } catch (error) {
      console.error('❌ Error loading user data:', error);
      showMessage('error', 'Failed to load profile information');
    } finally {
      setLoading(false);
    }
  };

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const handleEdit = () => {
    setEditData({
      ownerName: userProfile?.ownerName || '',
      phone: userProfile?.phone || '',
      futsalName: futsalSettings?.futsalName || '',
      address: futsalSettings?.address || '',
      city: futsalSettings?.city || '',
      description: futsalSettings?.description || '',
      pricePerHour: futsalSettings?.pricing?.standard?.price || 1500
    });
    setEditing(true);
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      // Update user profile
      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, {
        ownerName: editData.ownerName,
        phone: editData.phone,
        updatedAt: new Date()
      });

      // Update futsal settings
      const futsalRef = doc(db, 'futsalSettings', currentUser.uid);
      await updateDoc(futsalRef, {
        ownerName: editData.ownerName,
        phone: editData.phone,
        futsalName: editData.futsalName,
        address: editData.address,
        city: editData.city,
        description: editData.description,
        'pricing.standard.price': parseInt(editData.pricePerHour),
        updatedAt: new Date()
      });

      // Reload data
      await loadUserData();
      
      setEditing(false);
      showMessage('success', 'Profile updated successfully!');
      
    } catch (error) {
      console.error('❌ Error updating profile:', error);
      showMessage('error', 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditing(false);
    setEditData({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setEditData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '400px' 
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ 
            border: '4px solid #f3f3f3',
            borderTop: '4px solid #3498db',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            animation: 'spin 2s linear infinite',
            margin: '0 auto 20px'
          }}></div>
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!userProfile && !futsalSettings) {
    return (
      <div style={{
        background: '#fff3cd',
        border: '1px solid #ffeaa7',
        borderRadius: '8px',
        padding: '20px',
        margin: '20px',
        textAlign: 'center'
      }}>
        <h3>📭 Profile Not Found</h3>
        <p>No profile information available. This might happen if:</p>
        <ul style={{ textAlign: 'left', margin: '10px 0' }}>
          <li>You signed up with an older version</li>
          <li>Registration process was incomplete</li>
          <li>Data migration is needed</li>
        </ul>
        <button 
          onClick={loadUserData}
          style={{
            background: '#007bff',
            color: 'white',
            border: 'none',
            padding: '10px 20px',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          🔄 Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div style={{ 
      maxWidth: '800px', 
      margin: '0 auto', 
      padding: '20px',
      fontFamily: 'Arial, sans-serif'
    }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '30px',
        borderRadius: '15px',
        marginBottom: '20px',
        textAlign: 'center'
      }}>
        <h1 style={{ margin: '0 0 10px 0', fontSize: '28px' }}>
          🏟️ {futsalSettings?.futsalName || 'Your Futsal'}
        </h1>
        <p style={{ margin: '0', opacity: '0.9' }}>
          Managed by {userProfile?.ownerName || 'Owner'}
        </p>
      </div>

      {/* Message Toast */}
      {message.text && (
        <div style={{
          background: message.type === 'success' ? '#d4edda' : '#f8d7da',
          color: message.type === 'success' ? '#155724' : '#721c24',
          border: `1px solid ${message.type === 'success' ? '#c3e6cb' : '#f5c6cb'}`,
          borderRadius: '8px',
          padding: '12px',
          marginBottom: '20px'
        }}>
          {message.text}
        </div>
      )}

      {/* Personal Information Card */}
      <div style={{
        background: 'white',
        borderRadius: '10px',
        padding: '25px',
        marginBottom: '20px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '20px'
        }}>
          <h2 style={{ margin: '0', color: '#333' }}>👤 Personal Information</h2>
          {!editing && (
            <button
              onClick={handleEdit}
              style={{
                background: '#007bff',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '5px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              ✏️ Edit
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Full Name
            </label>
            {editing ? (
              <input
                type="text"
                name="ownerName"
                value={editData.ownerName}
                onChange={handleInputChange}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px'
                }}
              />
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                {userProfile?.ownerName || 'Not provided'}
              </p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Email Address
            </label>
            <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
              {userProfile?.email || currentUser?.email || 'Not provided'}
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Phone Number
            </label>
            {editing ? (
              <input
                type="tel"
                name="phone"
                value={editData.phone}
                onChange={handleInputChange}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px'
                }}
              />
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                {userProfile?.phone || 'Not provided'}
              </p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Account Status
            </label>
            <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
              <span style={{ 
                background: userProfile?.accountStatus === 'active' ? '#28a745' : '#ffc107',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '12px'
              }}>
                {userProfile?.accountStatus || 'Active'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Futsal Information Card */}
      <div style={{
        background: 'white',
        borderRadius: '10px',
        padding: '25px',
        marginBottom: '20px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ margin: '0 0 20px 0', color: '#333' }}>🏟️ Futsal Information</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Futsal Name
            </label>
            {editing ? (
              <input
                type="text"
                name="futsalName"
                value={editData.futsalName}
                onChange={handleInputChange}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px'
                }}
              />
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                {futsalSettings?.futsalName || 'Not provided'}
              </p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              City
            </label>
            {editing ? (
              <select
                name="city"
                value={editData.city}
                onChange={handleInputChange}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px'
                }}
              >
                <option value="">Select city</option>
                <option value="Kathmandu">Kathmandu</option>
                <option value="Pokhara">Pokhara</option>
                <option value="Lalitpur">Lalitpur</option>
                <option value="Bhaktapur">Bhaktapur</option>
                <option value="Biratnagar">Biratnagar</option>
                <option value="Birgunj">Birgunj</option>
              </select>
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                {futsalSettings?.city || 'Not provided'}
              </p>
            )}
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Address
            </label>
            {editing ? (
              <input
                type="text"
                name="address"
                value={editData.address}
                onChange={handleInputChange}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px'
                }}
              />
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                {futsalSettings?.address || 'Not provided'}
              </p>
            )}
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Operating Hours
            </label>
            <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
              {futsalSettings?.operatingHours?.openTime || '07:00'} - {futsalSettings?.operatingHours?.closeTime || '22:00'}
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Price per Hour
            </label>
            {editing ? (
              <input
                type="number"
                name="pricePerHour"
                value={editData.pricePerHour}
                onChange={handleInputChange}
                min="500"
                max="5000"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px'
                }}
              />
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                NPR {futsalSettings?.pricing?.standard?.price?.toLocaleString() || '1,500'}
              </p>
            )}
          </div>
        </div>

        {futsalSettings?.description && (
          <div style={{ marginTop: '20px' }}>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Description
            </label>
            {editing ? (
              <textarea
                name="description"
                value={editData.description}
                onChange={handleInputChange}
                rows="3"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '2px solid #e1e5e9',
                  borderRadius: '5px',
                  fontSize: '16px',
                  resize: 'vertical'
                }}
              />
            ) : (
              <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
                {futsalSettings.description}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Facilities & Payment Methods */}
      {(futsalSettings?.facilities?.length > 0 || futsalSettings?.paymentMethods?.length > 0) && (
        <div style={{
          background: 'white',
          borderRadius: '10px',
          padding: '25px',
          marginBottom: '20px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ margin: '0 0 20px 0', color: '#333' }}>⚽ Facilities & Services</h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
            {futsalSettings?.facilities?.length > 0 && (
              <div>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '10px', color: '#555' }}>
                  Available Facilities
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {futsalSettings.facilities.map((facility, index) => (
                    <span
                      key={index}
                      style={{
                        background: '#e3f2fd',
                        color: '#1976d2',
                        padding: '4px 12px',
                        borderRadius: '15px',
                        fontSize: '14px',
                        border: '1px solid #bbdefb'
                      }}
                    >
                      {facility}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {futsalSettings?.paymentMethods?.length > 0 && (
              <div>
                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '10px', color: '#555' }}>
                  Payment Methods
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {futsalSettings.paymentMethods.map((method, index) => (
                    <span
                      key={index}
                      style={{
                        background: '#e8f5e8',
                        color: '#2e7d32',
                        padding: '4px 12px',
                        borderRadius: '15px',
                        fontSize: '14px',
                        border: '1px solid #c8e6c9'
                      }}
                    >
                      {method}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Account Information */}
      <div style={{
        background: 'white',
        borderRadius: '10px',
        padding: '25px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)'
      }}>
        <h2 style={{ margin: '0 0 20px 0', color: '#333' }}>📊 Account Information</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              User ID
            </label>
            <p style={{ 
              margin: '0', 
              padding: '10px', 
              background: '#f8f9fa', 
              borderRadius: '5px',
              fontFamily: 'monospace',
              fontSize: '14px'
            }}>
              {currentUser?.uid || 'Not available'}
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Member Since
            </label>
            <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
              {userProfile?.createdAt ? new Date(userProfile.createdAt.toDate()).toLocaleDateString() : 'Not available'}
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Last Updated
            </label>
            <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
              {userProfile?.updatedAt ? new Date(userProfile.updatedAt.toDate()).toLocaleDateString() : 'Not available'}
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', color: '#555' }}>
              Email Verified
            </label>
            <p style={{ margin: '0', padding: '10px', background: '#f8f9fa', borderRadius: '5px' }}>
              <span style={{ 
                background: currentUser?.emailVerified ? '#28a745' : '#dc3545',
                color: 'white',
                padding: '4px 8px',
                borderRadius: '12px',
                fontSize: '12px'
              }}>
                {currentUser?.emailVerified ? '✅ Verified' : '❌ Not Verified'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Edit Mode Buttons */}
      {editing && (
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          gap: '15px', 
          marginTop: '20px' 
        }}>
          <button
            onClick={handleCancel}
            style={{
              background: '#6c757d',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '16px'
            }}
          >
            ❌ Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              background: saving ? '#ccc' : '#28a745',
              color: 'white',
              border: 'none',
              padding: '12px 24px',
              borderRadius: '8px',
              cursor: saving ? 'not-allowed' : 'pointer',
              fontSize: '16px'
            }}
          >
            {saving ? 'Saving...' : '💾 Save Changes'}
          </button>
        </div>
      )}

      {/* CSS Animation */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default UserProfile;