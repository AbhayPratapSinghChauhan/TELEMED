import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../services/api';

function formatDate(dateString) {
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function iconFor(entryType) {
  switch (entryType) {
    case 'appointment':
      return '📅';
    case 'consultation':
      return '🩺';
    case 'prescription':
      return '💊';
    case 'report':
      return '📎';
    case 'diagnosis':
      return '🧾';
    case 'follow_up':
      return '🔁';
    default:
      return '📋';
  }
}

export default function PatientHistoryDashboard({ onBack }) {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const data = await apiFetch('/api/medical-history/patient');
        if (!alive) return;
        setEntries(data.entries || []);
      } catch (e) {
        if (!alive) return;
        setError(e.message || 'Failed to load history');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const grouped = useMemo(() => {
    return (entries || []).map(e => ({
      ...e,
      occurredAtLabel: formatDate(e.occurredAt || e.createdAt)
    }));
  }, [entries]);

  return (
    <div className="patient-history">
      <div className="container">
        <div className="patient-history__header">
          <button className="btn btn-text" onClick={onBack}>
            ← Back to Dashboard
          </button>
          <h2>Medical History</h2>
          <p>Your consultations, prescriptions, reports, and visits</p>
        </div>

        {loading ? (
          <div className="loading">Loading medical history...</div>
        ) : error ? (
          <div className="empty-state">
            <p>{error}</p>
          </div>
        ) : grouped.length === 0 ? (
          <div className="empty-state">
            <p>No medical history entries yet.</p>
          </div>
        ) : (
          <div className="history__list">
            {grouped.map(entry => (
              <div key={entry._id} className="history-card">
                <div className="history-card__header">
                  <div>
                    <h4>
                      {iconFor(entry.entryType)} {entry.title || entry.entryType}
                    </h4>
                    <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: '0.25rem' }}>
                      {entry.occurredAtLabel}
                    </p>
                  </div>
                  <span className="history-card__badge">{entry.entryType}</span>
                </div>
                {entry.summary && (
                  <div className="history-card__content">
                    <p>{entry.summary}</p>
                  </div>
                )}
                {entry.prescription && (
                  <div className="history-card__content">
                    <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
                      Linked prescription: {entry.prescription._id}
                    </p>
                  </div>
                )}
                {entry.consultation?.uploadedReports?.length > 0 && (
                  <div className="history-card__content">
                    <p>
                      <strong>Reports:</strong> {entry.consultation.uploadedReports.length}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

