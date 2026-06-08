import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';

export default function VendorDashboard() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  
  // Update form fields
  const [updateFields, setUpdateFields] = useState({
    status: '',
    location: '',
    notes: '',
    estimatedDelivery: '',
    paymentStatus: ''
  });
  const [updateLoading, setUpdateLoading] = useState(false);
  const [updateError, setUpdateError] = useState('');

  // Fetch orders
  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await apiFetch('/api/orders/vendor');
      if (data.success) {
        setOrders(data.orders);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
      setError(err.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleLogout = () => {
    logout();
    window.location.href = '/';
  };

  const openUpdateModal = (order) => {
    setSelectedOrder(order);
    
    // Format date for datetime-local input
    let formattedDate = '';
    if (order.estimatedDelivery) {
      const date = new Date(order.estimatedDelivery);
      // Adjust timezone offset to get local ISO string
      date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
      formattedDate = date.toISOString().slice(0, 16);
    }

    setUpdateFields({
      status: order.status,
      location: order.trackingHistory?.[order.trackingHistory.length - 1]?.location || '',
      notes: '',
      estimatedDelivery: formattedDate,
      paymentStatus: order.paymentStatus || 'Pending'
    });
    setUpdateError('');
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setUpdateFields(prev => ({ ...prev, [name]: value }));
  };

  const handleUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    try {
      setUpdateLoading(true);
      setUpdateError('');
      
      const payload = {
        status: updateFields.status,
        location: updateFields.location.trim() || `Status updated to ${updateFields.status}`,
        notes: updateFields.notes.trim() || `Order is ${updateFields.status}`,
        paymentStatus: updateFields.paymentStatus
      };

      if (updateFields.estimatedDelivery) {
        payload.estimatedDelivery = new Date(updateFields.estimatedDelivery).toISOString();
      }

      const res = await apiFetch(`/api/orders/${selectedOrder._id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.success) {
        alert('Order status updated successfully!');
        setSelectedOrder(null);
        fetchOrders(); // Refresh list
      }
    } catch (err) {
      console.error('Error updating order:', err);
      setUpdateError(err.message || 'Failed to update order status.');
    } finally {
      setUpdateLoading(false);
    }
  };

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <div className="container dashboard__header-inner">
          <div className="dashboard__brand">
            <h1>TeleMed Pharmacy Partner</h1>
          </div>
          <nav className="dashboard__nav">
            <span className="dashboard__user">Welcome, {user?.pharmacyName || user?.name}</span>
            <button className="btn btn-text" onClick={handleLogout}>Logout</button>
          </nav>
        </div>
      </header>

      <main className="dashboard__main">
        <div className="container">
          {/* Welcome Info */}
          <section className="dashboard__welcome" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h2>{user?.pharmacyName} Dashboard</h2>
              <p>Address: {user?.pharmacyAddress} | License: {user?.pharmacyLicense}</p>
            </div>
            <button className="btn btn-primary" onClick={fetchOrders} disabled={loading}>
              {loading ? 'Refreshing...' : '🔄 Refresh Orders'}
            </button>
          </section>

          {/* Orders Section */}
          <section style={{ marginTop: '2rem' }}>
            <h3>Customer Orders ({orders.length})</h3>

            {error && (
              <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(235, 87, 87, 0.1)', borderRadius: '8px', border: '1px solid rgba(235, 87, 87, 0.2)', marginBottom: '1rem' }}>
                {error}
              </div>
            )}

            {loading && orders.length === 0 ? (
              <p>Loading orders...</p>
            ) : orders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--panel)', border: '1px solid var(--outline)', borderRadius: '16px' }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📦</div>
                <h4>No Orders Yet</h4>
                <p style={{ color: 'var(--muted)' }}>Incoming customer prescription orders will appear here.</p>
              </div>
            ) : (
              <div className="table-container" style={{ background: 'var(--panel)', border: '1px solid var(--outline)', borderRadius: '16px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: '#0a0d1e', borderBottom: '1px solid var(--outline)' }}>
                      <th style={{ padding: '1rem' }}>Order ID</th>
                      <th style={{ padding: '1rem' }}>Patient Name</th>
                      <th style={{ padding: '1rem' }}>Medicines</th>
                      <th style={{ padding: '1rem' }}>Total Price</th>
                      <th style={{ padding: '1rem' }}>Payment</th>
                      <th style={{ padding: '1rem' }}>Status</th>
                      <th style={{ padding: '1rem' }}>Last Update</th>
                      <th style={{ padding: '1rem' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const latestUpdate = order.trackingHistory?.[order.trackingHistory.length - 1];
                      return (
                        <tr key={order._id} style={{ borderBottom: '1px solid var(--outline)' }}>
                          <td style={{ padding: '1rem', fontFamily: 'monospace', fontSize: '0.85rem' }}>{order._id.substring(18)}</td>
                          <td style={{ padding: '1rem' }}>
                            <div style={{ fontWeight: '600' }}>{order.patient?.name}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{order.contactPhone}</div>
                          </td>
                          <td style={{ padding: '1rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                              {order.items.map((item, idx) => (
                                <span key={idx} style={{ fontSize: '0.85rem' }}>
                                  💊 {item.name} ({item.dosage})
                                </span>
                              ))}
                            </div>
                          </td>
                          <td style={{ padding: '1rem', fontWeight: 'bold', color: 'var(--primary)' }}>
                            ₹{order.totalPrice}
                          </td>
                          <td style={{ padding: '1rem', fontSize: '0.85rem' }}>
                            <div>
                              <strong>{order.paymentMethod === 'QR' ? '📱 Online (QR)' : '💵 Cash (COD)'}</strong>
                            </div>
                            <div style={{ 
                              fontSize: '0.75rem', 
                              marginTop: '0.2rem', 
                              color: order.paymentStatus === 'Paid' ? '#27ae60' : '#f2c94c',
                              fontWeight: '600'
                            }}>
                              Status: {order.paymentStatus || 'Pending'}
                            </div>
                            {order.transactionId && (
                              <div style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '0.15rem', fontFamily: 'monospace' }}>
                                Ref: {order.transactionId}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '1rem' }}>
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
                          </td>
                          <td style={{ padding: '1rem', fontSize: '0.85rem', color: 'var(--muted)' }}>
                            {latestUpdate ? (
                              <div>
                                📍 {latestUpdate.location}
                                <div style={{ fontSize: '0.75rem', marginTop: '0.15rem' }}>
                                  {new Date(latestUpdate.updatedAt).toLocaleString()}
                                </div>
                              </div>
                            ) : 'No updates'}
                          </td>
                          <td style={{ padding: '1rem' }}>
                            <button className="btn btn-outline" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }} onClick={() => openUpdateModal(order)}>
                              ⚙️ Update Status
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Update Tracking Modal */}
      {selectedOrder && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.7)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="modal-card" style={{ background: '#0b1020', border: '1px solid var(--outline)', borderRadius: '20px', padding: '2rem', width: '90%', maxWidth: '550px', boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h4>Update Delivery Tracking</h4>
              <button className="btn btn-text" onClick={() => setSelectedOrder(null)} style={{ fontSize: '1.2rem', padding: 0 }}>✕</button>
            </div>

            <div style={{ marginBottom: '1.5rem', background: '#050816', border: '1px solid var(--outline)', padding: '1rem', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Recipient:</div>
              <div style={{ fontWeight: 'bold', fontSize: '1rem' }}>{selectedOrder.patient?.name}</div>
              <div style={{ fontSize: '0.9rem', marginTop: '0.25rem' }}>📍 {selectedOrder.deliveryAddress}</div>
              <div style={{ fontSize: '0.9rem', color: 'var(--primary)', fontWeight: '600', marginTop: '0.5rem' }}>Items: {selectedOrder.items.map(i => i.name).join(', ')}</div>
            </div>

            <form onSubmit={handleUpdateSubmit}>
              <div className="form__grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                
                <div className="form__field" style={{ gridColumn: 'span 2' }}>
                  <label className="form__label">Order Status *</label>
                  <select 
                    name="status"
                    className="form__select" 
                    value={updateFields.status} 
                    onChange={handleFieldChange}
                    required
                  >
                    <option value="Placed">Placed (ऑर्डर मिला)</option>
                    <option value="Preparing">Preparing (दवा पैक की जा रही है)</option>
                    <option value="Shipped">Shipped (भेज दिया गया है)</option>
                    <option value="Out for Delivery">Out for Delivery (वितरण के लिए बाहर है)</option>
                    <option value="Delivered">Delivered (वितरित हो गया)</option>
                    <option value="Cancelled">Cancelled (रद्द किया गया)</option>
                  </select>
                </div>

                <div className="form__field" style={{ gridColumn: 'span 2' }}>
                  <label className="form__label">Current Package Location *</label>
                  <input
                    type="text"
                    name="location"
                    className="form__input"
                    value={updateFields.location}
                    onChange={handleFieldChange}
                    placeholder="e.g. In Transit - Sector 4 Hub"
                    required
                  />
                </div>

                <div className="form__field" style={{ gridColumn: 'span 2' }}>
                  <label className="form__label">Estimated Delivery Time</label>
                  <input
                    type="datetime-local"
                    name="estimatedDelivery"
                    className="form__input"
                    value={updateFields.estimatedDelivery}
                    onChange={handleFieldChange}
                  />
                </div>

                <div className="form__field" style={{ gridColumn: 'span 2' }}>
                  <label className="form__label">Payment Status</label>
                  <select 
                    name="paymentStatus"
                    className="form__select" 
                    value={updateFields.paymentStatus} 
                    onChange={handleFieldChange}
                    required
                  >
                    <option value="Pending">Pending (लंबित)</option>
                    <option value="Paid">Paid (भुगतान पूरा हुआ)</option>
                    <option value="Refunded">Refunded (पैसे वापस किए)</option>
                  </select>
                </div>

                <div className="form__field" style={{ gridColumn: 'span 2' }}>
                  <label className="form__label">Tracking Notes / Remarks</label>
                  <textarea
                    name="notes"
                    className="form__textarea"
                    value={updateFields.notes}
                    onChange={handleFieldChange}
                    placeholder="e.g. Handed over to courier agent Hemant."
                    rows="2"
                  />
                </div>

              </div>

              {updateError && (
                <div style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  {updateError}
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setSelectedOrder(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={updateLoading}>
                  {updateLoading ? 'Updating...' : 'Save Updates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
