import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import BrowseDoctors from './BrowseDoctors';
import PatientAppointments from './PatientAppointments';
import PatientPrescriptions from './PatientPrescriptions';
import PatientHealthRecords from './PatientHealthRecords';
import PatientHistoryDashboard from './PatientHistoryDashboard';
import PatientAiAssistant from './PatientAiAssistant';
import PatientOrders from './PatientOrders';

function PatientDashboard() {
  const { user, logout } = useAuth();
  const [activeView, setActiveView] = useState('dashboard');
  const [activePrescriptions, setActivePrescriptions] = useState([]);
  const [loadingPrescriptions, setLoadingPrescriptions] = useState(false);

  useEffect(() => {
    const fetchActivePrescriptions = async () => {
      try {
        setLoadingPrescriptions(true);
        const token = localStorage.getItem('token');
        const res = await fetch('http://localhost:4000/api/prescriptions/patient', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (data.success) {
          // Filter to show only 'active' prescriptions
          setActivePrescriptions(data.prescriptions.filter(p => p.status === 'active'));
        }
      } catch (err) {
        console.error('Error fetching dashboard prescriptions:', err);
      } finally {
        setLoadingPrescriptions(false);
      }
    };

    fetchActivePrescriptions();
  }, [activeView]);

  const handleLogout = () => {
    logout();
    window.location.href = '/';
  };

  // Render different views
  if (activeView === 'browse-doctors') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <BrowseDoctors onBack={() => setActiveView('dashboard')} />
      </div>
    );
  }

  if (activeView === 'appointments') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <PatientAppointments onBack={() => setActiveView('dashboard')} />
      </div>
    );
  }

  if (activeView === 'prescriptions') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <PatientPrescriptions onBack={() => setActiveView('dashboard')} />
      </div>
    );
  }

  if (activeView === 'health-records') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <PatientHealthRecords onBack={() => setActiveView('dashboard')} />
      </div>
    );
  }

  if (activeView === 'history') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <PatientHistoryDashboard onBack={() => setActiveView('dashboard')} />
      </div>
    );
  }

  if (activeView === 'ai-assistant') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <PatientAiAssistant 
          onBack={() => setActiveView('dashboard')} 
          onViewPrescriptions={() => setActiveView('prescriptions')}
        />
      </div>
    );
  }

  if (activeView === 'orders') {
    return (
      <div className="dashboard">
        <header className="dashboard__header">
          <div className="container dashboard__header-inner">
            <div className="dashboard__brand">
              <h1>TeleMed</h1>
            </div>
            <nav className="dashboard__nav">
              <span className="dashboard__user">Welcome, {user?.name}</span>
              <button className="btn btn-text" onClick={handleLogout}>Logout</button>
            </nav>
          </div>
        </header>
        <PatientOrders onBack={() => setActiveView('dashboard')} />
      </div>
    );
  }

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <div className="container dashboard__header-inner">
          <div className="dashboard__brand">
            <h1>TeleMed</h1>
          </div>
          <nav className="dashboard__nav">
            <span className="dashboard__user">Welcome, {user?.name}</span>
            <button className="btn btn-text" onClick={handleLogout}>Logout</button>
          </nav>
        </div>
      </header>

      <main className="dashboard__main">
        <div className="container">
          {/* Welcome Section */}
          <section className="dashboard__welcome">
            <h2>Welcome back, {user?.name}!</h2>
            <p>Your health is our priority. Book appointments, view prescriptions, and manage your health records.</p>
          </section>

          {/* Quick Actions */}
          <section className="dashboard__actions">
            <h3>Quick Actions</h3>
            <div className="actions__grid">
              <div className="action-card">
                <div className="action-card__icon">👨‍⚕️</div>
                <h4>Find a Doctor</h4>
                <p>Search and book appointments with licensed physicians</p>
                <button 
                  className="btn btn-primary" 
                  onClick={() => setActiveView('browse-doctors')}
                >
                  Browse Doctors
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">📅</div>
                <h4>My Appointments</h4>
                <p>View and manage your upcoming appointments</p>
                <button 
                  className="btn btn-outline"
                  onClick={() => setActiveView('appointments')}
                >
                  View Appointments
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">💊</div>
                <h4>Prescriptions</h4>
                <p>Access your e-prescriptions and medication history</p>
                <button 
                  className="btn btn-outline"
                  onClick={() => setActiveView('prescriptions')}
                >
                  View Prescriptions
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">🛒</div>
                <h4>Buy Medicines</h4>
                <p>Purchase drugs directly from your active e‑prescriptions</p>
                <button 
                  className="btn btn-primary"
                  onClick={() => setActiveView('prescriptions')}
                >
                  Buy Medicines
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">📋</div>
                <h4>Health Records</h4>
                <p>View your medical history and health records</p>
                <button 
                  className="btn btn-outline"
                  onClick={() => setActiveView('health-records')}
                >
                  View Records
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">🤖</div>
                <h4>AI Assistant</h4>
                <p>Describe symptoms in English/Hindi and get instant e-prescriptions</p>
                <button 
                  className="btn btn-outline"
                  onClick={() => setActiveView('ai-assistant')}
                >
                  Start Consultation
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">🚚</div>
                <h4>Medicine Orders</h4>
                <p>Track delivery status and location logs of purchased prescriptions</p>
                <button 
                  className="btn btn-outline"
                  onClick={() => setActiveView('orders')}
                >
                  Track Deliveries
                </button>
              </div>
              <div className="action-card">
                <div className="action-card__icon">🗂️</div>
                <h4>Full History</h4>
                <p>See your complete medical timeline</p>
                <button 
                  className="btn btn-outline"
                  onClick={() => setActiveView('history')}
                >
                  Open History
                </button>
              </div>
            </div>
          </section>

          {/* Prescriptions available for purchase */}
          {activePrescriptions.length > 0 && (
            <section className="dashboard__info" style={{ marginTop: '2rem' }}>
              <h3>Prescriptions Ready for Purchase (सक्रिय नुस्खे)</h3>
              <p style={{ color: 'var(--muted)', marginTop: '0.25rem', marginBottom: '1.25rem' }}>
                You have active prescriptions generated by the AI assistant or doctors. Purchase them now to select a pharmacy vendor and choose your delivery options.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {activePrescriptions.map(p => (
                  <div 
                    key={p._id} 
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      background: 'var(--panel)', 
                      border: '1px solid var(--outline)', 
                      padding: '1.25rem', 
                      borderRadius: '16px', 
                      flexWrap: 'wrap', 
                      gap: '1rem',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '1.1rem', color: 'var(--text)' }}>📋 {p.diagnosis || 'General Triage Diagnosis'}</strong>
                      <div style={{ fontSize: '0.9rem', color: 'var(--muted)', marginTop: '0.35rem' }}>
                        🏥 Prescribed By: <strong>Dr. {p.doctor?.name}</strong> | Issued: {new Date(p.createdAt).toLocaleDateString()}
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.25rem' }}>
                        💊 Medications: {p.medications.map(m => m.name).join(', ')}
                      </div>
                    </div>
                    <button 
                      className="btn btn-primary"
                      onClick={() => setActiveView('prescriptions')}
                      style={{ padding: '0.6rem 1.2rem', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      🛒 Buy Medicines Now (दवा खरीदें)
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* User Information */}
          <section className="dashboard__info">
            <h3>Your Information</h3>
            <div className="info__card">
              <div className="info__row">
                <span className="info__label">Name:</span>
                <span className="info__value">{user?.name}</span>
              </div>
              <div className="info__row">
                <span className="info__label">Email:</span>
                <span className="info__value">{user?.email}</span>
              </div>
              {user?.phone && (
                <div className="info__row">
                  <span className="info__label">Phone:</span>
                  <span className="info__value">{user.phone}</span>
                </div>
              )}
              {user?.address && (
                <div className="info__row">
                  <span className="info__label">Address:</span>
                  <span className="info__value">{user.address}</span>
                </div>
              )}
              {user?.gender && (
                <div className="info__row">
                  <span className="info__label">Gender:</span>
                  <span className="info__value">{user.gender.charAt(0).toUpperCase() + user.gender.slice(1)}</span>
                </div>
              )}
            </div>
          </section>

          {/* Features from Landing Page */}
          <section className="dashboard__features">
            <h3>Why Choose TeleMed?</h3>
            <div className="features__grid">
              <div className="feature">
                <div className="feature__icon">🔒</div>
                <h4>Private & Secure</h4>
                <p>End‑to‑end encrypted sessions keep your health data safe.</p>
              </div>
              <div className="feature">
                <div className="feature__icon">⚡</div>
                <h4>Fast Access</h4>
                <p>Connect with a doctor in minutes, 24/7 from any device.</p>
              </div>
              <div className="feature">
                <div className="feature__icon">💊</div>
                <h4>e‑Prescriptions</h4>
                <p>Get prescriptions sent directly to your preferred pharmacy.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default PatientDashboard;

