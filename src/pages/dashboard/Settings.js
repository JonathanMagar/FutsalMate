import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { doc, getDoc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import './Setting.css';

const Settings = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profileExists, setProfileExists] = useState(false);
  const [debugInfo, setDebugInfo] = useState({});
  const [validationErrors, setValidationErrors] = useState({});
  
  const [profileData, setProfileData] = useState({
    futsalName: '',
    ownerName: '',
    phone: '',
    address: '',
    email: currentUser?.email || '',
    city: '',
    pricePerHour: '',
    description: ''
  });

  // Clear messages after 5 seconds
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess('');
        setError('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!currentUser) {
        setProfileLoading(false);
        return;
      }

      try {
        setProfileLoading(true);
        const uid = currentUser.uid;
        console.log('🔍 Fetching profile for UID:', uid);
        
        // Check users collection first (main profile)
        const userDocRef = doc(db, 'users', uid);
        const userDoc = await getDoc(userDocRef);
        
        // Check futsalSettings collection (admin panel settings)
        const futsalSettingsDocRef = doc(db, 'futsalSettings', uid);
        const futsalSettingsDoc = await getDoc(futsalSettingsDocRef);
        
        // Check futsals collection (Flutter app data)
        const futsalDocRef = doc(db, 'futsals', uid);
        const futsalDoc = await getDoc(futsalDocRef);
        
        console.log('📊 Document status:');
        console.log('- users:', userDoc.exists());
        console.log('- futsalSettings:', futsalSettingsDoc.exists());
        console.log('- futsals:', futsalDoc.exists());
        
        let userData = {};
        let futsalSettingsData = {};
        let futsalData = {};
        
        if (userDoc.exists()) {
          userData = userDoc.data();
          console.log('👤 User data:', userData);
        }
        
        if (futsalSettingsDoc.exists()) {
          futsalSettingsData = futsalSettingsDoc.data();
          console.log('⚙️ Futsal settings data:', futsalSettingsData);
        }
        
        if (futsalDoc.exists()) {
          futsalData = futsalDoc.data();
          console.log('🏟️ Futsal data:', futsalData);
        }
        
        // Always populate form data, even if some documents don't exist
        setProfileData({
          futsalName: futsalSettingsData.futsalName || futsalData.name || '',
          ownerName: userData.ownerName || futsalSettingsData.ownerName || '',
          phone: userData.phone || futsalSettingsData.phone || '',
          address: futsalSettingsData.address || futsalData.address || '',
          email: userData.email || currentUser.email || '',
          city: futsalSettingsData.city || futsalData.city || '',
          pricePerHour: futsalSettingsData.pricing?.standard?.price || futsalData.pricePerHour || '1000',
          description: futsalSettingsData.description || futsalData.description || ''
        });
        
        const hasCompleteProfile = userDoc.exists() && (futsalSettingsDoc.exists() || futsalDoc.exists());
        setProfileExists(hasCompleteProfile);
        
        if (!hasCompleteProfile) {
          setError('Profile incomplete. Please fill in all required fields and update.');
        }
        
        setDebugInfo({
          source: hasCompleteProfile ? 'Multiple collections' : 'Incomplete/Missing',
          userDoc: userDoc.exists(),
          futsalSettingsDoc: futsalSettingsDoc.exists(),
          futsalDoc: futsalDoc.exists(),
          profileExists: hasCompleteProfile
        });
        
      } catch (error) {
        console.error('💥 Error fetching profile:', error);
        setError('Failed to load profile: ' + error.message);
        setDebugInfo({
          error: error.message,
          code: error.code
        });
      } finally {
        setProfileLoading(false);
      }
    };

    fetchProfile();
  }, [currentUser]);

  const validateForm = () => {
    const errors = {};
    
    if (!profileData.futsalName.trim()) {
      errors.futsalName = 'Futsal name is required';
    }
    
    if (!profileData.ownerName.trim()) {
      errors.ownerName = 'Owner name is required';
    }
    
    if (profileData.phone && !/^[0-9+\-\s()]+$/.test(profileData.phone)) {
      errors.phone = 'Please enter a valid phone number';
    }
    
    if (profileData.pricePerHour && (isNaN(profileData.pricePerHour) || profileData.pricePerHour < 500 || profileData.pricePerHour > 5000)) {
      errors.pricePerHour = 'Price should be between 500 and 5000 NPR';
    }
    
    if (!profileData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.email)) {
      errors.email = 'Please enter a valid email address';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear validation error for this field
    if (validationErrors[name]) {
      setValidationErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const createMissingDocuments = async (uid) => {
    try {
      // Create users document if it doesn't exist
      const userDoc = await getDoc(doc(db, 'users', uid));
      if (!userDoc.exists()) {
        await setDoc(doc(db, 'users', uid), {
          email: currentUser.email,
          ownerName: profileData.ownerName.trim(),
          phone: profileData.phone.trim(),
          role: 'admin',
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log('✅ Created users document');
      }

      // Create futsalSettings document if it doesn't exist
      const futsalSettingsDoc = await getDoc(doc(db, 'futsalSettings', uid));
      if (!futsalSettingsDoc.exists()) {
        await setDoc(doc(db, 'futsalSettings', uid), {
          futsalName: profileData.futsalName.trim(),
          ownerName: profileData.ownerName.trim(),
          phone: profileData.phone.trim(),
          address: profileData.address.trim(),
          city: profileData.city,
          description: profileData.description.trim(),
          pricing: {
            standard: {
              price: parseInt(profileData.pricePerHour) || 1000,
              currency: 'NPR'
            }
          },
          operatingHours: {
            start: "07:00",
            end: "20:00"
          },
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log('✅ Created futsalSettings document');
      }

      // Create futsals document if it doesn't exist
      const futsalDoc = await getDoc(doc(db, 'futsals', uid));
      if (!futsalDoc.exists()) {
        await setDoc(doc(db, 'futsals', uid), {
          name: profileData.futsalName.trim(),
          location: `${profileData.address.trim()}, ${profileData.city}`,
          address: profileData.address.trim(),
          city: profileData.city,
          description: profileData.description.trim(),
          pricePerHour: parseInt(profileData.pricePerHour) || 1000,
          adminId: uid,
          operatingHours: {
            start: "07:00",
            end: "20:00"
          },
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        });
        console.log('✅ Created futsals document');
      }
    } catch (error) {
      console.error('Error creating missing documents:', error);
      throw error;
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!currentUser) return;

    // Validate form
    if (!validateForm()) {
      setError('Please fix the validation errors below');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccess('');

      const uid = currentUser.uid;

      // First, ensure all required documents exist
      await createMissingDocuments(uid);

      // Update users collection
      const userUpdateData = {
        ownerName: profileData.ownerName.trim(),
        phone: profileData.phone.trim(),
        updatedAt: new Date()
      };

      await updateDoc(doc(db, 'users', uid), userUpdateData);
      console.log('✅ Updated users collection');

      // Update futsalSettings collection
      const futsalSettingsUpdateData = {
        futsalName: profileData.futsalName.trim(),
        ownerName: profileData.ownerName.trim(),
        phone: profileData.phone.trim(),
        address: profileData.address.trim(),
        city: profileData.city || 'Kathmandu',
        description: profileData.description.trim(),
        pricing: {
          standard: {
            price: parseInt(profileData.pricePerHour) || 1000,
            currency: 'NPR'
          }
        },
        updatedAt: new Date()
      };

      await updateDoc(doc(db, 'futsalSettings', uid), futsalSettingsUpdateData);
      console.log('✅ Updated futsalSettings collection');

      // Update futsals collection
      const futsalUpdateData = {
        name: profileData.futsalName.trim(),
        location: `${profileData.address.trim()}, ${profileData.city || 'Kathmandu'}`,
        address: profileData.address.trim(),
        city: profileData.city || 'Kathmandu',
        description: profileData.description.trim(),
        pricePerHour: parseInt(profileData.pricePerHour) || 1000,
        updatedAt: new Date()
      };

      await updateDoc(doc(db, 'futsals', uid), futsalUpdateData);
      console.log('✅ Updated futsals collection');

      setSuccess('🎉 Profile updated successfully across all systems!');
      setProfileExists(true);
      
      // Update debug info
      setDebugInfo(prev => ({
        ...prev,
        profileExists: true,
        source: 'Multiple collections'
      }));
      
    } catch (error) {
      console.error('💥 Error updating profile:', error);
      setError('Failed to update profile: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  if (profileLoading) {
    return (
      <div className="settings-container">
        <div className="settings-header">
          <h1>Settings</h1>
          <p>Loading your profile data...</p>
        </div>
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="settings-container">
      <div className="settings-header">
        <h1>Settings</h1>
        <p>Manage your profile, futsal information, and account settings</p>
      </div>

      {/* Debug Info - Can be removed in production */}
      <div className="debug-info">
        <strong>🐛 Debug Info:</strong><br/>
        User ID: {currentUser?.uid || 'Not available'}<br/>
        User Email: {currentUser?.email || 'Not available'}<br/>
        Profile Loaded: Yes<br/>
        Data Source: {debugInfo.source || 'Unknown'}<br/>
        Users Doc: {debugInfo.userDoc ? '✅' : '❌'}<br/>
        FutsalSettings Doc: {debugInfo.futsalSettingsDoc ? '✅' : '❌'}<br/>
        Futsals Doc: {debugInfo.futsalDoc ? '✅' : '❌'}<br/>
        Profile Complete: {debugInfo.profileExists ? '✅' : '❌'}<br/>
        {debugInfo.error && <span className="error-text">Error: {debugInfo.error}<br/></span>}
      </div>

      {error && (
        <div className="alert alert-error">
          ❌ {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      <div className="settings-section">
        <h2>Profile Information</h2>
        <p>Update your futsal and personal details</p>

        <form onSubmit={handleUpdateProfile} className="settings-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="futsalName">Futsal Name *</label>
              <input
                type="text"
                id="futsalName"
                name="futsalName"
                value={profileData.futsalName}
                onChange={handleInputChange}
                required
                placeholder="Enter your futsal name"
                className={validationErrors.futsalName ? 'error' : ''}
              />
              {validationErrors.futsalName && (
                <span className="field-error">{validationErrors.futsalName}</span>
              )}
            </div>
            
            <div className="form-group">
              <label htmlFor="ownerName">Owner Name *</label>
              <input
                type="text"
                id="ownerName"
                name="ownerName"
                value={profileData.ownerName}
                onChange={handleInputChange}
                required
                placeholder="Enter owner name"
                className={validationErrors.ownerName ? 'error' : ''}
              />
              {validationErrors.ownerName && (
                <span className="field-error">{validationErrors.ownerName}</span>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="phone">Phone Number</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={profileData.phone}
                onChange={handleInputChange}
                placeholder="Enter phone number"
                className={validationErrors.phone ? 'error' : ''}
              />
              {validationErrors.phone && (
                <span className="field-error">{validationErrors.phone}</span>
              )}
            </div>
            
            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <input
                type="email"
                id="email"
                name="email"
                value={profileData.email}
                onChange={handleInputChange}
                required
                placeholder="Enter email address"
                disabled
                className="disabled-input"
              />
              <small>Email cannot be changed from settings</small>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="city">City</label>
              <select
                id="city"
                name="city"
                value={profileData.city}
                onChange={handleInputChange}
              >
                <option value="">Select city</option>
                <option value="Kathmandu">Kathmandu</option>
                <option value="Lalitpur">Lalitpur</option>
                <option value="Bhaktapur">Bhaktapur</option>
                <option value="Pokhara">Pokhara</option>
                <option value="Chitwan">Chitwan</option>
                <option value="Dharan">Dharan</option>
                <option value="Butwal">Butwal</option>
              </select>
            </div>
            
            <div className="form-group">
              <label htmlFor="pricePerHour">Price per Hour (NPR)</label>
              <input
                type="number"
                id="pricePerHour"
                name="pricePerHour"
                value={profileData.pricePerHour}
                onChange={handleInputChange}
                placeholder="1000"
                min="500"
                max="5000"
                className={validationErrors.pricePerHour ? 'error' : ''}
              />
              {validationErrors.pricePerHour && (
                <span className="field-error">{validationErrors.pricePerHour}</span>
              )}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="address">Address</label>
            <input
              type="text"
              id="address"
              name="address"
              value={profileData.address}
              onChange={handleInputChange}
              placeholder="Enter futsal address"
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={profileData.description}
              onChange={handleInputChange}
              rows="3"
              placeholder="Brief description of your futsal (facilities, features, etc.)"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`update-btn ${loading ? 'loading' : ''}`}
          >
            {loading ? (
              <>
                <div className="button-spinner"></div>
                Updating...
              </>
            ) : (
              'Update Profile'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Settings;