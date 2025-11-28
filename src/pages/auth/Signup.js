// SignUp.js - Fixed version with futsalId instead of adminId
import React, { useState } from 'react';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase'; // Adjust path as needed
import { useNavigate, Link } from 'react-router-dom';
import './auth.css'; // Make sure this path is correct

function SignUp() {
  const [formData, setFormData] = useState({
    // Personal Details
    ownerName: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',

    // Futsal Details
    futsalName: '',
    address: '',
    city: '',
    imageUrl: '',
    description: '',
    pricePerHour: '1000',
    latitude: '',
    longitude: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // For phone field, only allow numbers
    if (name === 'phone') {
      // Remove any non-digit characters
      const numbersOnly = value.replace(/\D/g, '');
      setFormData(prev => ({
        ...prev,
        [name]: numbersOnly
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const validateForm = () => {
    const { ownerName, email, password, confirmPassword, phone, futsalName, address, city, imageUrl, pricePerHour, latitude, longitude } = formData;

    if (!ownerName.trim()) {
      setError('Owner name is required');
      return false;
    }

    if (!email) {
      setError('Email is required');
      return false;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address');
      return false;
    }

    if (!password) {
      setError('Password is required');
      return false;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return false;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return false;
    }

    if (!phone.trim()) {
      setError('Phone number is required');
      return false;
    }

    if (!futsalName.trim()) {
      setError('Futsal name is required');
      return false;
    }

    if (!address.trim()) {
      setError('Address is required');
      return false;
    }

    if (!city) {
      setError('City is required');
      return false;
    }

    if (!imageUrl.trim()) {
      setError('Image URL is required');
      return false;
    }

    // Basic URL validation
    if (!isValidImageUrl(imageUrl)) {
      setError('Please enter a valid image URL (jpg, jpeg, png, gif, webp)');
      return false;
    }

    // Price validation
    const price = parseInt(pricePerHour);
    if (!pricePerHour || price < 500 || price > 5000) {
      setError('Price per hour must be between NPR 500 and NPR 5,000');
      return false;
    }

    // Latitude validation
    if (!latitude.trim()) {
      setError('Latitude is required');
      return false;
    }

    const lat = parseFloat(latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      setError('Latitude must be a valid number between -90 and 90');
      return false;
    }

    // Longitude validation
    if (!longitude.trim()) {
      setError('Longitude is required');
      return false;
    }

    const lng = parseFloat(longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      setError('Longitude must be a valid number between -180 and 180');
      return false;
    }

    return true;
  };

  const isValidImageUrl = (url) => {
    const imageUrlPattern = /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp)$/i;
    return imageUrlPattern.test(url);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('🚀 Starting signup process...');

      // Step 1: Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email,
        formData.password
      );

      const user = userCredential.user;
      console.log('✅ Firebase Auth user created:', user.uid);

      // Step 2: Update the user's display name
      await updateProfile(user, {
        displayName: formData.ownerName
      });
      console.log('✅ User display name updated');

      // Step 3: Save user profile to Firestore (for admin panel)
      const userProfileData = {
        uid: user.uid,
        ownerName: formData.ownerName.trim(),
        email: formData.email,
        phone: formData.phone.trim(),
        role: 'futsal_owner',
        accountStatus: 'active',
        emailVerified: user.emailVerified,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLogin: new Date(),
        futsalName: formData.futsalName.trim(),
        address: formData.address.trim(),
        city: formData.city,
        imageUrl: formData.imageUrl.trim(),
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
        // Optional: you might also want to store pricePerHour
        pricePerHour: parseInt(formData.pricePerHour)
      };

      await setDoc(doc(db, 'users', user.uid), userProfileData);
      console.log('✅ User profile saved to Firestore');

      // Step 4: Save futsal settings for admin panel
      const futsalSettingsData = {
        futsalId: user.uid, // Changed from adminId to futsalId
        ownerName: formData.ownerName.trim(),
        phone: formData.phone.trim(),
        futsalName: formData.futsalName.trim(),
        address: formData.address.trim(),
        city: formData.city,
        description: formData.description.trim(),
        imageUrl: formData.imageUrl.trim(),
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
        operatingHours: {
          openTime: '07:00',
          closeTime: '20:00'
        },
        pricing: {
          standard: {
            price: parseInt(formData.pricePerHour),
            currency: 'NPR'
          }
        },
        paymentMethods: ['Cash', 'Online'],
        isActive: true,
        isVerified: false, // Admin needs to verify the futsal
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await setDoc(doc(db, 'futsalSettings', user.uid), futsalSettingsData);
      console.log('✅ Futsal settings saved to Firestore');

      // Step 5: Save futsal data for Flutter app consumption
      const futsalForFlutterData = {
        futsalId: user.uid, // Changed from adminId to futsalId
        name: formData.futsalName.trim(),
        location: `${formData.address.trim()}, ${formData.city}`,
        imageUrl: formData.imageUrl.trim(),
        ownerEmail: formData.email,
        ownerPhone: formData.phone.trim(),
        city: formData.city,
        address: formData.address.trim(),
        description: formData.description.trim() || `Professional futsal court in ${formData.city}`,
        pricePerHour: parseInt(formData.pricePerHour),
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
        operatingHours: {
          start: '07:00',
          end: '20:00'
        },
        rating: 0,
        totalRatings: 0,
        totalBookings: 0,
        status: 'active',
        isVerified: false, // Needs admin approval
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await setDoc(doc(db, 'futsals', user.uid), futsalForFlutterData);
      console.log('✅ Futsal data saved to Firestore for Flutter app');

      console.log('🎉 Signup completed successfully!');

      // Redirect to dashboard
      navigate('/dashboard');

    } catch (error) {
      console.error('❌ Signup error:', error);

      // Handle specific Firebase errors
      switch (error.code) {
        case 'auth/email-already-in-use':
          setError('This email is already registered. Please use a different email or try logging in.');
          break;
        case 'auth/weak-password':
          setError('Password is too weak. Please choose a stronger password.');
          break;
        case 'auth/invalid-email':
          setError('Please enter a valid email address.');
          break;
        default:
          setError(`Registration failed: ${error.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ maxWidth: '600px' }}>
        {/* Header */}
        <div className="auth-header">
          <h1>🏟️ FutsalMate</h1>
          <h2>Create Admin Account</h2>
          <p>Join FutsalMate and manage your futsal business</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {/* Error Message */}
          {error && (
            <div className="error-message">
              ⚠️ {error}
            </div>
          )}

          {/* Personal Information Section */}
          <div style={{ marginBottom: '25px' }}>
            <h3 style={{ color: '#333', marginBottom: '15px', borderBottom: '2px solid #eee', paddingBottom: '5px' }}>
              👤 Personal Information
            </h3>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="ownerName">Owner Full Name *</label>
                <input
                  type="text"
                  id="ownerName"
                  name="ownerName"
                  value={formData.ownerName}
                  onChange={handleInputChange}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="phone">Phone Number *</label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="9876543210"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="Enter your email address"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="password">Password *</label>
                <input
                  type="password"
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Minimum 6 characters"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password *</label>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  placeholder="Re-enter password"
                  required
                />
              </div>
            </div>
          </div>

          {/* Futsal Information Section */}
          <div style={{ marginBottom: '25px' }}>
            <h3 style={{ color: '#333', marginBottom: '15px', borderBottom: '2px solid #eee', paddingBottom: '5px' }}>
              🏟️ Futsal Information
            </h3>

            <div className="form-group">
              <label htmlFor="futsalName">Futsal Name *</label>
              <input
                type="text"
                id="futsalName"
                name="futsalName"
                value={formData.futsalName}
                onChange={handleInputChange}
                placeholder="e.g., Star Futsal Center"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="city">City *</label>
                <select
                  id="city"
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select your city</option>
                  <option value="Kathmandu">Kathmandu</option>
                  <option value="Lalitpur">Lalitpur</option>
                  <option value="Bhaktapur">Bhaktapur</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="pricePerHour">Price per Hour (NPR) *</label>
                <input
                  type="number"
                  id="pricePerHour"
                  name="pricePerHour"
                  value={formData.pricePerHour}
                  onChange={handleInputChange}
                  placeholder="1000"
                  min="500"
                  max="5000"
                  required
                />
                <small style={{ color: '#666', fontSize: '12px' }}>
                  Price range: NPR 500 - NPR 5,000
                </small>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="address">Full Address *</label>
              <input
                type="text"
                id="address"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                placeholder="e.g., Thamel, Ward No. 29"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="latitude">Latitude *</label>
                <input
                  type="number"
                  id="latitude"
                  name="latitude"
                  value={formData.latitude}
                  onChange={handleInputChange}
                  placeholder="27.7172"
                  step="any"
                  min="-90"
                  max="90"
                  required
                />
                <small style={{ color: '#666', fontSize: '12px' }}>
                  Valid range: -90 to 90
                </small>
              </div>

              <div className="form-group">
                <label htmlFor="longitude">Longitude *</label>
                <input
                  type="number"
                  id="longitude"
                  name="longitude"
                  value={formData.longitude}
                  onChange={handleInputChange}
                  placeholder="85.3240"
                  step="any"
                  min="-180"
                  max="180"
                  required
                />
                <small style={{ color: '#666', fontSize: '12px' }}>
                  Valid range: -180 to 180
                </small>
              </div>
            </div>

            <div style={{
              padding: '12px',
              backgroundColor: '#e3f2fd',
              borderRadius: '8px',
              border: '1px solid #2196f3',
              marginBottom: '15px'
            }}>
              <strong style={{ color: '#1976d2' }}>📍 How to get coordinates:</strong>
              <br />
              <small style={{ color: '#1565c0' }}>
                1. Open Google Maps and find your futsal location<br />
                2. Right-click on the exact spot and select "What's here?"<br />
                3. Copy the latitude and longitude values (e.g., 27.7172, 85.3240)
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="imageUrl">Futsal Image URL *</label>
              <input
                type="url"
                id="imageUrl"
                name="imageUrl"
                value={formData.imageUrl}
                onChange={handleInputChange}
                placeholder="https://example.com/futsal-image.jpg"
                required
              />
              <small style={{ color: '#666', fontSize: '14px' }}>
                Supported formats: JPG, JPEG, PNG, GIF, WEBP
              </small>
            </div>

            {/* Image Preview */}
            {formData.imageUrl && isValidImageUrl(formData.imageUrl) && (
              <div className="form-group">
                <label>Image Preview:</label>
                <div style={{ textAlign: 'center', marginTop: '10px' }}>
                  <img
                    src={formData.imageUrl}
                    alt="Futsal preview"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '200px',
                      borderRadius: '8px',
                      border: '2px solid #e1e5e9'
                    }}
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="description">Description (Optional)</label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                placeholder="Brief description of your futsal (special features, location highlights, etc.)"
                rows="3"
                style={{ resize: 'vertical' }}
              />
            </div>

            {/* Operating Hours Display */}
            <div className="form-group">
              <label>Operating Hours</label>
              <div style={{
                padding: '12px',
                backgroundColor: '#f8f9fa',
                borderRadius: '8px',
                border: '2px solid #e1e5e9',
                color: '#495057'
              }}>
                <strong>⏰ 7:00 AM - 8:00 PM (Daily)</strong>
                <br />
                <small style={{ color: '#6c757d' }}>
                  Standard operating hours for all futsals
                </small>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : '🎉 Create Account'}
          </button>
        </form>

        {/* Login Link */}
        <div className="auth-links">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="switch-link">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default SignUp;