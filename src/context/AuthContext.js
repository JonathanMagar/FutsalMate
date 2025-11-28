// AuthContext.js - Enhanced version that loads user profile from Firestore
import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  updateProfile 
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

const AuthContext = createContext();

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [futsalSettings, setFutsalSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  // Load user profile and futsal settings from Firestore
  const loadUserProfile = async (user) => {
    if (!user?.uid) {
      setUserProfile(null);
      setFutsalSettings(null);
      return;
    }

    try {
      setProfileLoading(true);
      console.log('📋 Loading user profile for:', user.uid);

      // Load user profile
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      
      if (userSnap.exists()) {
        const userData = userSnap.data();
        setUserProfile(userData);
        console.log('✅ User profile loaded:', userData);
      } else {
        console.log('⚠️ No user profile found in Firestore');
        setUserProfile(null);
      }

      // Load futsal settings
      const futsalRef = doc(db, 'futsalSettings', user.uid);
      const futsalSnap = await getDoc(futsalRef);
      
      if (futsalSnap.exists()) {
        const futsalData = futsalSnap.data();
        setFutsalSettings(futsalData);
        console.log('✅ Futsal settings loaded:', futsalData);
      } else {
        console.log('⚠️ No futsal settings found in Firestore');
        setFutsalSettings(null);
      }

    } catch (error) {
      console.error('❌ Error loading user profile:', error);
      setUserProfile(null);
      setFutsalSettings(null);
    } finally {
      setProfileLoading(false);
    }
  };

  // Update last login time
  const updateLastLogin = async (userId) => {
    try {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, {
        lastLogin: new Date()
      });
      console.log('✅ Last login updated');
    } catch (error) {
      console.log('⚠️ Could not update last login:', error);
      // Don't throw error as this is not critical
    }
  };

  // Sign up function
  const signup = async (email, password, additionalData = {}) => {
    try {
      console.log('🚀 Starting signup process...');
      
      // Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Update display name if provided
      if (additionalData.displayName) {
        await updateProfile(user, {
          displayName: additionalData.displayName
        });
      }

      // Save user profile to Firestore
      const userProfileData = {
        uid: user.uid,
        email: user.email,
        displayName: additionalData.displayName || '',
        ownerName: additionalData.ownerName || '',
        phone: additionalData.phone || '',
        role: 'futsal_owner',
        accountStatus: 'active',
        emailVerified: user.emailVerified,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLogin: new Date()
      };

      await setDoc(doc(db, 'users', user.uid), userProfileData);
      console.log('✅ User profile created in Firestore');

      return userCredential;
    } catch (error) {
      console.error('❌ Signup error:', error);
      throw error;
    }
  };

  // Login function
  const login = async (email, password) => {
    try {
      console.log('🔐 Attempting login...');
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      
      // Update last login
      await updateLastLogin(userCredential.user.uid);
      
      return userCredential;
    } catch (error) {
      console.error('❌ Login error:', error);
      throw error;
    }
  };

  // Logout function
  const logout = async () => {
    try {
      await signOut(auth);
      setUserProfile(null);
      setFutsalSettings(null);
      console.log('✅ User logged out');
    } catch (error) {
      console.error('❌ Logout error:', error);
      throw error;
    }
  };

  // Refresh profile data
  const refreshProfile = async () => {
    if (currentUser) {
      await loadUserProfile(currentUser);
    }
  };

  // Listen for authentication state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log('🔄 Auth state changed:', user ? 'User logged in' : 'User logged out');
      
      setCurrentUser(user);
      
      if (user) {
        // Load user profile data from Firestore
        await loadUserProfile(user);
      } else {
        // Clear profile data when logged out
        setUserProfile(null);
        setFutsalSettings(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Helper functions to get profile information
  const getUserDisplayName = () => {
    return userProfile?.ownerName || 
           userProfile?.displayName || 
           currentUser?.displayName || 
           currentUser?.email?.split('@')[0] || 
           'User';
  };

  const getFutsalName = () => {
    return futsalSettings?.futsalName || 'Your Futsal';
  };

  const getUserPhone = () => {
    return userProfile?.phone || futsalSettings?.phone || 'Not provided';
  };

  const getUserAddress = () => {
    return futsalSettings?.address || 'Not provided';
  };

  const getUserCity = () => {
    return futsalSettings?.city || 'Not provided';
  };

  const isProfileComplete = () => {
    return !!(userProfile && futsalSettings && 
              userProfile.ownerName && 
              userProfile.phone && 
              futsalSettings.futsalName && 
              futsalSettings.address);
  };

  const value = {
    // User authentication
    currentUser,
    login,
    signup,
    logout,
    
    // Profile data
    userProfile,
    futsalSettings,
    profileLoading,
    
    // Helper functions
    getUserDisplayName,
    getFutsalName,
    getUserPhone,
    getUserAddress,
    getUserCity,
    isProfileComplete,
    refreshProfile,
    
    // Loading states
    loading: loading || profileLoading
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;