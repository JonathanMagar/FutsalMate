// src/pages/dashboard/DashboardNav.js
import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './DashboardNav.css';

const DashboardNav = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { currentUser, userProfile, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  const navItems = [
    {
      path: '/dashboard',
      icon: '🏠',
      label: 'Overview',
      exact: true
    },
    {
      path: '/dashboard/bookings',
      icon: '📅',
      label: 'Bookings'
    },
    // {
    //   path: '/dashboard/create-futsal',
    //   icon: '⚽',
    //   label: 'Futsal Details'
    // },
    // {
    //   path: '/dashboard/timing',
    //   icon: '⏰',
    //   label: 'Timing'
    // },
    {
      path: '/dashboard/settings',
      icon: '⚙️',
      label: 'Settings'
    }
  ];

  const isActiveLink = (path, exact = false) => {
    if (exact) {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  return (
    <>
      {/* Mobile Menu Button */}
      <button 
        className={`mobile-menu-btn ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      {/* Navigation Sidebar */}
      <nav className={`dashboard-nav ${isOpen ? 'nav-open' : ''}`}>
        {/* Logo/Brand */}
        <div className="nav-header">
          <div className="nav-logo">
            <h2>FutsalMate</h2>
            <span>Admin Panel</span>
          </div>
        </div>

        {/* User Profile Section */}
        <div className="nav-profile">
          <div className="profile-avatar">
            {userProfile?.futsalName?.charAt(0) || currentUser?.displayName?.charAt(0) || 'A'}
          </div>
          <div className="profile-info">
            <h4>{userProfile?.futsalName || 'Futsal Name'}</h4>
            <p>{userProfile?.ownerName || currentUser?.email}</p>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="nav-menu">
          <ul>
            {navItems.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={`nav-link ${isActiveLink(item.path, item.exact) ? 'active' : ''}`}
                  onClick={() => setIsOpen(false)}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span className="nav-label">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Logout Button */}
        <div className="nav-footer">
          <button className="logout-btn" onClick={handleLogout}>
            <span className="nav-icon">🚪</span>
            <span className="nav-label">Logout</span>
          </button>
        </div>
      </nav>

      {/* Overlay for mobile */}
      {isOpen && <div className="nav-overlay" onClick={() => setIsOpen(false)}></div>}
    </>
  );
};

export default DashboardNav;