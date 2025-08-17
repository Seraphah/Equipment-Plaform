import React from 'react';
import { EquipmentGallery } from './components/equipment/EquipmentGallery';
import { Header } from './components/layout/Header';
import './styles/App.css';

function App() {
  return (
    <div className="app">
      <Header />
      <main className="main-content">
        <div className="container">
          <section className="hero-section">
            <h1>Equipment Platform</h1>
            <p>Capture, catalog, and manage heavy equipment with confidence</p>
          </section>
          
          <section className="equipment-section">
            <h2>New Equipment Listings</h2>
            <EquipmentGallery />
          </section>
        </div>
      </main>
    </div>
  );
}

export default App;