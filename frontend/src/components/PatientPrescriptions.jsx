import React, { useState, useEffect } from 'react';
import PrescriptionViewer from './PrescriptionViewer';
import { useAuth } from '../context/AuthContext';

function PatientPrescriptions({ onBack }) {
  const { user } = useAuth();
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPrescription, setSelectedPrescription] = useState(null);

  // Purchase states
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [purchasePrescription, setPurchasePrescription] = useState(null);
  const [pharmacies, setPharmacies] = useState([]);
  const [selectedPharmacy, setSelectedPharmacy] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [purchasing, setPurchasing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [transactionId, setTransactionId] = useState('');

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:4000/api/prescriptions/patient', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      
      if (data.success) {
        setPrescriptions(data.prescriptions);
      } else {
        alert('Failed to fetch prescriptions');
      }
    } catch (error) {
      console.error('Error fetching prescriptions:', error);
      alert('Error fetching prescriptions');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const handleBuyClick = async (prescription) => {
    setPurchasePrescription(prescription);
    setDeliveryAddress(user?.address || '');
    setContactPhone(user?.phone || '');
    setPaymentMethod('COD');
    setTransactionId('');
    setShowPurchaseModal(true);
    
    // Fetch pharmacy list
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:4000/api/patient/pharmacies', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setPharmacies(data.pharmacies);
        if (data.pharmacies.length > 0) {
          setSelectedPharmacy(data.pharmacies[0]._id);
        }
      }
    } catch (err) {
      console.error('Error loading pharmacies:', err);
    }
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    if (!purchasePrescription || !selectedPharmacy || !deliveryAddress || !contactPhone) {
      alert('Please fill in all fields.');
      return;
    }

    try {
      setPurchasing(true);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:4000/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          prescriptionId: purchasePrescription._id,
          vendorId: selectedPharmacy,
          deliveryAddress,
          contactPhone,
          paymentMethod,
          transactionId
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('Order placed successfully! You can track the delivery status in the "Track Deliveries" section of your dashboard.');
        setShowPurchaseModal(false);
      } else {
        alert(data.message || 'Failed to place purchase order.');
      }
    } catch (err) {
      console.error('Error placing order:', err);
      alert('Network error placing order.');
    } finally {
      setPurchasing(false);
    }
  };

  if (loading) {
    return (
      <div className="patient-prescriptions">
        <div className="container">
          <div className="loading">Loading prescriptions...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="patient-prescriptions">
      <div className="container">
        <div className="patient-prescriptions__header">
          <button className="btn btn-text" onClick={onBack}>
            ← Back to Dashboard
          </button>
          <h2>My Prescriptions</h2>
          <p>View your e-prescriptions and medication history</p>
        </div>

        {prescriptions.length === 0 ? (
          <div className="empty-state">
            <p>You don't have any prescriptions yet.</p>
          </div>
        ) : (
          <div className="prescriptions__list">
            {prescriptions.map((prescription) => (
              <div key={prescription._id} className="prescription-card">
                <div className="prescription-card__header">
                  <div>
                    <h4>Prescription from Dr. {prescription.doctor?.name}</h4>
                    <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                      {formatDate(prescription.createdAt)}
                    </p>
                    {prescription.doctor?.specialization && (
                      <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        {prescription.doctor.specialization.charAt(0).toUpperCase() + prescription.doctor.specialization.slice(1)}
                      </p>
                    )}
                  </div>
                  <span className={`prescription-card__status prescription-card__status--${prescription.status}`}>
                    {prescription.status}
                  </span>
                </div>

                {prescription.diagnosis && (
                  <div className="prescription-card__section">
                    <h5>Diagnosis</h5>
                    <p>{prescription.diagnosis}</p>
                  </div>
                )}

                <div className="prescription-card__section">
                  <h5>Medications</h5>
                  <div className="medications__list">
                    {prescription.medications.map((med, index) => (
                      <div key={index} className="medication-item">
                        <div className="medication-item__header">
                          <strong>{med.name}</strong>
                          <span className="medication-item__dosage">{med.dosage}</span>
                        </div>
                        <div className="medication-item__details">
                          <span>Frequency: {med.frequency}</span>
                          <span>Duration: {med.duration}</span>
                        </div>
                        {med.instructions && (
                          <p className="medication-item__instructions">{med.instructions}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {prescription.notes && (
                  <div className="prescription-card__section">
                    <h5>Notes</h5>
                    <p>{prescription.notes}</p>
                  </div>
                )}

                {prescription.appointment && (
                  <div className="prescription-card__section">
                    <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
                      Related to appointment on {formatDate(prescription.appointment.date)} at {prescription.appointment.time}
                    </p>
                  </div>
                )}

                <div className="prescription-card__section" style={{ display: 'flex', gap: '1rem' }}>
                  <button className="btn btn-outline" onClick={() => setSelectedPrescription(prescription)}>
                    View / Download
                  </button>
                  {prescription.status === 'active' && (
                    <button className="btn btn-primary" onClick={() => handleBuyClick(prescription)}>
                      💊 Buy Medicines
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedPrescription && (
        <PrescriptionViewer
          prescription={selectedPrescription}
          onClose={() => setSelectedPrescription(null)}
        />
      )}

      {/* Checkout Purchase Modal */}
      {showPurchaseModal && purchasePrescription && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="modal-card" style={{ background: '#0b1020', border: '1px solid var(--outline)', borderRadius: '20px', padding: '2rem', width: '95%', maxWidth: '500px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h4>Purchase Prescription Medicines</h4>
              <button className="btn btn-text" onClick={() => setShowPurchaseModal(false)} style={{ fontSize: '1.2rem', padding: 0 }}>✕</button>
            </div>

            <div style={{ marginBottom: '1.5rem', background: '#050816', border: '1px solid var(--outline)', padding: '1rem', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '0.5rem' }}>Prescribed Medicines:</div>
              <ul style={{ paddingLeft: '1.25rem', margin: 0, fontSize: '0.9rem' }}>
                {purchasePrescription.medications.map((med, index) => (
                  <li key={index} style={{ marginBottom: '0.25rem' }}>
                    💊 <strong>{med.name}</strong> - {med.dosage} (₹150)
                  </li>
                ))}
              </ul>
              <div style={{ borderTop: '1px solid var(--outline)', marginTop: '0.75rem', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                <span>Total Amount:</span>
                <span style={{ color: 'var(--primary)' }}>₹{purchasePrescription.medications.length * 150}</span>
              </div>
            </div>

            <form onSubmit={handlePurchaseSubmit}>
              <div className="form__grid" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                <div className="form__field">
                  <label className="form__label">Choose Pharmacy Partner *</label>
                  <select
                    className="form__select"
                    value={selectedPharmacy}
                    onChange={(e) => setSelectedPharmacy(e.target.value)}
                    required
                  >
                    {pharmacies.length === 0 ? (
                      <option value="">No pharmacies available</option>
                    ) : (
                      pharmacies.map(pharm => (
                        <option key={pharm._id} value={pharm._id}>
                          🏪 {pharm.pharmacyName} ({pharm.pharmacyAddress})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="form__field">
                  <label className="form__label">Delivery Address *</label>
                  <textarea
                    className="form__textarea"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Enter your full home delivery address"
                    rows="2"
                    required
                  />
                </div>

                <div className="form__field">
                  <label className="form__label">Contact Phone Number *</label>
                  <input
                    type="tel"
                    className="form__input"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="e.g. +91 99887 76655"
                    required
                  />
                </div>

                <div className="form__field">
                  <label className="form__label">Payment Method *</label>
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', background: 'var(--panel)', padding: '0.75rem 1rem', borderRadius: '10px', border: paymentMethod === 'COD' ? '2px solid var(--primary)' : '1px solid var(--outline)', flex: 1, minWidth: '160px' }}>
                      <input 
                        type="radio" 
                        name="paymentMethod" 
                        value="COD" 
                        checked={paymentMethod === 'COD'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        style={{ cursor: 'pointer' }}
                      />
                      <span>💵 Cash on Delivery</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', background: 'var(--panel)', padding: '0.75rem 1rem', borderRadius: '10px', border: paymentMethod === 'QR' ? '2px solid var(--primary)' : '1px solid var(--outline)', flex: 1, minWidth: '160px' }}>
                      <input 
                        type="radio" 
                        name="paymentMethod" 
                        value="QR" 
                        checked={paymentMethod === 'QR'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        style={{ cursor: 'pointer' }}
                      />
                      <span>📱 Pay Online via QR</span>
                    </label>
                  </div>
                </div>

                {paymentMethod === 'QR' && (
                  <div style={{ background: '#050816', border: '1px solid var(--outline)', padding: '1rem', borderRadius: '12px', textAlign: 'center', marginTop: '0.5rem' }}>
                    <div style={{ fontWeight: '600', fontSize: '0.95rem', marginBottom: '0.5rem', color: 'var(--text)' }}>
                      Scan QR Code to Pay
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', margin: '0.75rem 0' }}>
                      <img 
                        src="http://localhost:4000/uploads/payment_qr.jpg" 
                        alt="UPI Payment QR Code" 
                        style={{ width: '100%', maxWidth: '240px', borderRadius: '12px', border: '2px solid var(--outline)' }}
                      />
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--muted)', lineHeight: '1.4' }}>
                      <p style={{ margin: '0.2rem 0' }}>👤 Name: <strong>Abhay Chauhan</strong></p>
                      <p style={{ margin: '0.2rem 0' }}>💳 UPI ID: <strong style={{ color: 'var(--primary)', fontFamily: 'monospace' }}>ac8218696734@oksbi</strong></p>
                      <p style={{ margin: '0.5rem 0 0.2rem', fontSize: '0.75rem', opacity: 0.8 }}>Scan to pay with Google Pay, PhonePe, Paytm or any UPI App.</p>
                    </div>

                    <div className="form__field" style={{ marginTop: '1rem', textAlign: 'left' }}>
                      <label className="form__label">UPI Transaction Reference ID (Optional)</label>
                      <input
                        type="text"
                        className="form__input"
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder="e.g. 12-digit UPI Ref No."
                      />
                    </div>
                  </div>
                )}

              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.75rem' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowPurchaseModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={purchasing || pharmacies.length === 0}>
                  {purchasing ? 'Placing Order...' : 'Confirm Purchase'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default PatientPrescriptions;


