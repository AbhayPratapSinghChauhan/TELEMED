import React, { useState, useEffect } from 'react';
import { apiFetch } from '../services/api';

export default function PatientOrders({ onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiFetch('/api/orders/patient');
      if (data.success) {
        setOrders(data.orders);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
      setError(err.message || 'Failed to load order history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const getStatusStep = (status) => {
    const steps = ['Placed', 'Preparing', 'Shipped', 'Out for Delivery', 'Delivered'];
    return steps.indexOf(status);
  };

  const steps = [
    { label: 'Order Placed', desc: 'Pharmacy accepted your order' },
    { label: 'Preparing', desc: 'Packing your medications' },
    { label: 'Shipped', desc: 'Handed over to delivery agent' },
    { label: 'Out for Delivery', desc: 'Courier is near your location' },
    { label: 'Delivered', desc: 'Package received safely' }
  ];

  return (
    <div className="patient-orders">
      <div className="container" style={{ maxWidth: '900px', margin: '0 auto', paddingBottom: '2rem' }}>
        
        {/* Header */}
        <div className="patient-appointments__header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <button className="btn btn-text" onClick={onBack} style={{ paddingLeft: 0 }}>
              ← Back to Dashboard
            </button>
            <h2 style={{ marginTop: '0.5rem' }}>Your Medicine Orders (दवा के आर्डर)</h2>
            <p>Track the delivery status and real-time location logs of your purchased prescriptions.</p>
          </div>
          <button className="btn btn-outline" onClick={fetchOrders} disabled={loading}>
            {loading ? 'Refreshing...' : '🔄 Refresh list'}
          </button>
        </div>

        {error && (
          <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(235, 87, 87, 0.1)', border: '1px solid rgba(235, 87, 87, 0.2)', borderRadius: '10px', marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {/* Orders List */}
        {loading && orders.length === 0 ? (
          <p>Loading your orders...</p>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--panel)', border: '1px solid var(--outline)', borderRadius: '16px' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🚚</div>
            <h4>No Medicine Purchased Yet</h4>
            <p style={{ color: 'var(--muted)', marginTop: '0.25rem' }}>Go to "My Prescriptions" and click "Buy Medicines" to order your drugs.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {orders.map((order) => {
              const latestUpdate = order.trackingHistory?.[order.trackingHistory.length - 1];
              return (
                <div 
                  key={order._id} 
                  style={{ 
                    background: 'var(--panel)', 
                    border: '1px solid var(--outline)', 
                    borderRadius: '16px', 
                    padding: '1.25rem',
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1rem',
                    transition: 'transform 0.2s',
                    cursor: 'pointer'
                  }}
                  onClick={() => setSelectedOrder(order)}
                >
                  <div style={{ flex: 1, minWidth: '250px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 'bold', fontSize: '1.05rem', color: 'var(--text)' }}>
                        🏪 {order.vendor?.pharmacyName}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        (Order: #{order._id.substring(18)})
                      </span>
                    </div>
                    
                    <div style={{ fontSize: '0.9rem', color: 'var(--muted)', marginTop: '0.35rem' }}>
                      💊 Medications: {order.items.map(i => i.name).join(', ')}
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', marginTop: '0.75rem', fontSize: '0.85rem' }}>
                      <span>💵 Total Paid: <strong>₹{order.totalPrice}</strong></span>
                      <span>📅 Date: {new Date(order.createdAt).toLocaleDateString()}</span>
                    </div>

                    {latestUpdate && (
                      <div style={{ marginTop: '0.75rem', fontSize: '0.85rem', padding: '0.4rem 0.75rem', background: '#050816', borderRadius: '8px', borderLeft: '3px solid var(--primary)', display: 'inline-block' }}>
                        📍 Current Location: <strong>{latestUpdate.location}</strong>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem', minWidth: '150px' }}>
                    <span 
                      className="badge" 
                      style={{ 
                        padding: '0.25rem 0.6rem', 
                        borderRadius: '12px', 
                        fontSize: '0.75rem',
                        background: 
                          order.status === 'Delivered' ? 'rgba(39, 174, 96, 0.15)' :
                          order.status === 'Cancelled' ? 'rgba(235, 87, 87, 0.15)' :
                          order.status === 'Placed' ? 'rgba(242, 201, 76, 0.15)' : 'rgba(108, 140, 255, 0.15)',
                        color:
                          order.status === 'Delivered' ? '#27ae60' :
                          order.status === 'Cancelled' ? '#eb5757' :
                          order.status === 'Placed' ? '#f2c94c' : '#6c8cff',
                        border: '1px solid currentColor'
                      }}
                    >
                      {order.status}
                    </span>
                    <button className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                      🔍 Track Status
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tracking Details Modal */}
        {selectedOrder && (
          <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
            <div className="modal-card" style={{ background: '#0b1020', border: '1px solid var(--outline)', borderRadius: '20px', padding: '2rem', width: '90%', maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h4>Delivery tracking Details</h4>
                <button className="btn btn-text" onClick={() => setSelectedOrder(null)} style={{ fontSize: '1.2rem', padding: 0 }}>✕</button>
              </div>

              {/* Order Basic info */}
              <div style={{ background: '#050816', border: '1px solid var(--outline)', padding: '1rem', borderRadius: '12px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Pharmacy Partner:</div>
                  <strong style={{ fontSize: '1rem' }}>{selectedOrder.vendor?.pharmacyName}</strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.2rem' }}>📍 {selectedOrder.vendor?.pharmacyAddress}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Estimated Delivery (ETA):</div>
                  <strong style={{ fontSize: '1rem', color: '#27ae60' }}>
                    {selectedOrder.estimatedDelivery ? new Date(selectedOrder.estimatedDelivery).toLocaleString() : 'Pending Confirmation'}
                  </strong>
                  <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.2rem' }}>Deliver to: {selectedOrder.deliveryAddress}</div>
                </div>
              </div>

              {/* Visual Stepper Progress Bar */}
              <div style={{ marginBottom: '2rem', padding: '0.5rem 0' }}>
                <h5 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Delivery Progress</h5>
                <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', marginTop: '1rem' }}>
                  
                  {/* Connecting Line */}
                  <div style={{ position: 'absolute', top: '15px', left: '5%', right: '5%', height: '3px', background: 'var(--outline)', zIndex: 0 }} />
                  
                  {/* Glowing Colored Line */}
                  <div 
                    style={{ 
                      position: 'absolute', 
                      top: '15px', 
                      left: '5%', 
                      width: `${Math.max(0, getStatusStep(selectedOrder.status)) * 22.5}%`, 
                      height: '3px', 
                      background: 'var(--primary)', 
                      boxShadow: '0 0 8px var(--primary)', 
                      zIndex: 1,
                      transition: 'width 0.5s ease'
                    }} 
                  />

                  {steps.map((step, idx) => {
                    const currentStep = getStatusStep(selectedOrder.status);
                    const isActive = idx <= currentStep;
                    const isCurrent = idx === currentStep;

                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '18%', textAlign: 'center', zIndex: 2 }}>
                        <div 
                          style={{ 
                            width: '30px', 
                            height: '30px', 
                            borderRadius: '50%', 
                            background: isCurrent ? 'var(--primary)' : isActive ? 'var(--panel)' : '#070913', 
                            border: isActive ? '2px solid var(--primary)' : '2px solid var(--outline)',
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            fontSize: '0.85rem',
                            color: isActive ? '#fff' : 'var(--muted)',
                            fontWeight: 'bold',
                            boxShadow: isCurrent ? '0 0 12px var(--primary)' : 'none',
                            transition: 'all 0.3s'
                          }}
                        >
                          {isActive ? '✓' : idx + 1}
                        </div>
                        <div style={{ fontSize: '0.75rem', fontWeight: isActive ? 'bold' : 'normal', color: isActive ? 'var(--text)' : 'var(--muted)', marginTop: '0.5rem' }}>
                          {step.label}
                        </div>
                      </div>
                    );
                  })}

                </div>
              </div>

              {/* Tracking Location History Log */}
              <div>
                <h5 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Tracking History & Location Logs</h5>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderLeft: '2px solid var(--outline)', paddingLeft: '1.25rem', marginLeft: '0.75rem' }}>
                  
                  {selectedOrder.trackingHistory && selectedOrder.trackingHistory.length > 0 ? (
                    selectedOrder.trackingHistory.slice().reverse().map((log, idx) => (
                      <div key={idx} style={{ position: 'relative', paddingBottom: '0.5rem' }}>
                        {/* Dot on line */}
                        <div 
                          style={{ 
                            position: 'absolute', 
                            left: '-26px', 
                            top: '4px', 
                            width: '10px', 
                            height: '10px', 
                            borderRadius: '50%', 
                            background: idx === 0 ? 'var(--primary)' : 'var(--outline)',
                            border: idx === 0 ? '2px solid #fff' : 'none'
                          }} 
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: idx === 0 ? 'var(--primary)' : 'var(--text)' }}>
                            📍 {log.location}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                            {new Date(log.updatedAt).toLocaleString()}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                          Status: <strong>{log.status}</strong> - {log.notes}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>No updates logged yet.</p>
                  )}

                </div>
              </div>

              {/* Order items purchased */}
              <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--outline)', paddingTop: '1rem' }}>
                <h5 style={{ marginBottom: '0.5rem', fontSize: '0.95rem' }}>Order Details</h5>
                <table style={{ width: '100%', fontSize: '0.85rem', textAlign: 'left', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ color: 'var(--muted)', borderBottom: '1px solid var(--outline)' }}>
                      <th style={{ padding: '0.35rem 0' }}>Medicine Name</th>
                      <th style={{ padding: '0.35rem 0' }}>Dosage</th>
                      <th style={{ padding: '0.35rem 0' }}>Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px dotted var(--outline)' }}>
                        <td style={{ padding: '0.5rem 0', fontWeight: '500' }}>{item.name}</td>
                        <td style={{ padding: '0.5rem 0' }}>{item.dosage}</td>
                        <td style={{ padding: '0.5rem 0' }}>₹{item.price}</td>
                      </tr>
                    ))}
                    <tr>
                      <td colSpan="2" style={{ padding: '1rem 0 0', fontWeight: 'bold', textAlign: 'right' }}>Total Paid:</td>
                      <td style={{ padding: '1rem 0 0', fontWeight: 'bold', color: 'var(--primary)' }}>₹{selectedOrder.totalPrice}</td>
                    </tr>
                    <tr>
                      <td colSpan="2" style={{ padding: '0.5rem 0 0', textAlign: 'right', color: 'var(--muted)' }}>Payment Method:</td>
                      <td style={{ padding: '0.5rem 0 0', fontWeight: '600' }}>
                        {selectedOrder.paymentMethod === 'QR' ? '📱 Online Transfer (QR)' : '💵 Cash on Delivery (COD)'}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan="2" style={{ padding: '0.5rem 0 0', textAlign: 'right', color: 'var(--muted)' }}>Payment Status:</td>
                      <td style={{ padding: '0.5rem 0 0', fontWeight: '600', color: selectedOrder.paymentStatus === 'Paid' ? '#27ae60' : '#f2c94c' }}>
                        {selectedOrder.paymentStatus || 'Pending'}
                      </td>
                    </tr>
                    {selectedOrder.transactionId && (
                      <tr>
                        <td colSpan="2" style={{ padding: '0.5rem 0 0', textAlign: 'right', color: 'var(--muted)' }}>Transaction Ref ID:</td>
                        <td style={{ padding: '0.5rem 0 0', fontFamily: 'monospace', fontSize: '0.8rem' }}>
                          {selectedOrder.transactionId}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" onClick={() => setSelectedOrder(null)}>
                  Close
                </button>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}
