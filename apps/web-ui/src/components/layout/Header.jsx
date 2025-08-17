import React from 'react';

export function Header() {
  return (
    <header className="header">
      <div className="container">
        <div className="header-content">
          <div className="logo">
            <h1>Equipment Platform</h1>
          </div>
          
          <nav className="nav">
            <ul className="nav-list">
              <li><a href="/" className="nav-link">Home</a></li>
              <li><a href="/capture" className="nav-link">Add Equipment</a></li>
              <li><a href="/search" className="nav-link">Search</a></li>
              <li><a href="/dashboard" className="nav-link">Dashboard</a></li>
            </ul>
          </nav>
          
          <div className="header-actions">
            <button className="btn btn-primary">
              + Add Equipment
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}