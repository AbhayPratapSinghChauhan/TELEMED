import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch, API_BASE } from '../services/api';

function formatDate(dateString) {
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function toBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function DoctorConsultationNotesPage({ appointmentId, onBack }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [appointment, setAppointment] = useState(null);
  const [historyEntries, setHistoryEntries] = useState([]);

  const [form, setForm] = useState({
    chiefComplaint: '',
    symptomsText: '',
    diagnosis: '',
    doctorNotes: '',
    followUpRecommendations: '',
    treatmentHistoryText: ''
  });

  const [reports, setReports] = useState([]);

  const symptoms = useMemo(() => {
    return form.symptomsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [form.symptomsText]);

  const treatmentHistory = useMemo(() => {
    return form.treatmentHistoryText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [form.treatmentHistoryText]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const [aptData, consultData, histData] = await Promise.all([
          apiFetch(`/api/appointments/${appointmentId}`),
          apiFetch(`/api/consultations/appointment/${appointmentId}`),
          apiFetch(`/api/medical-history/for-appointment/${appointmentId}`)
        ]);
        if (!alive) return;
        setAppointment(aptData.appointment);
        setHistoryEntries(histData.entries || []);

        const consult = consultData.consultation;
        if (consult) {
          setForm({
            chiefComplaint: consult.chiefComplaint || '',
            symptomsText: (consult.symptoms || []).join('\n'),
            diagnosis: consult.diagnosis || '',
            doctorNotes: consult.doctorNotes || '',
            followUpRecommendations: consult.followUpRecommendations || '',
            treatmentHistoryText: (consult.treatmentHistory || []).join('\n')
          });
          setReports(consult.uploadedReports || []);
        }
      } catch (e) {
        if (!alive) return;
        setError(e.message || 'Failed to load');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [appointmentId]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');
      const payload = {
        chiefComplaint: form.chiefComplaint || null,
        symptoms,
        diagnosis: form.diagnosis || null,
        doctorNotes: form.doctorNotes || null,
        followUpRecommendations: form.followUpRecommendations || null,
        treatmentHistory,
        uploadedReports: reports
      };
      const data = await apiFetch(`/api/consultations/appointment/${appointmentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      setReports(data.consultation?.uploadedReports || reports);
      alert('Consultation notes saved');
    } catch (e) {
      setError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleReportUpload = async (file) => {
    try {
      const base64 = await toBase64(file);
      const data = await apiFetch(`/api/consultations/appointment/${appointmentId}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, mimeType: file.type, base64 })
      });
      setReports((prev) => [...prev, data.report]);
    } catch (e) {
      alert(e.message || 'Failed to upload report');
    }
  };

  if (loading) {
    return (
      <div className="consult-notes">
        <div className="container">
          <div className="loading">Loading consultation...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="consult-notes">
      <div className="container">
        <div className="consult-notes__header">
          <button className="btn btn-text" onClick={onBack}>
            ← Back
          </button>
          <div>
            <h2>Consultation Notes</h2>
            <p style={{ color: 'var(--muted)', marginTop: '0.25rem' }}>
              {appointment?.patient?.name ? `Patient: ${appointment.patient.name}` : 'Patient'} •{' '}
              {appointment?.date ? formatDate(appointment.date) : '—'} • {appointment?.time || '—'}
            </p>
          </div>
        </div>

        {error && (
          <div className="empty-state">
            <p>{error}</p>
          </div>
        )}

        <div className="consult-notes__grid">
          <section className="panel">
            <h3>Notes</h3>
            <div className="form__field">
              <label className="form__label">Chief complaint</label>
              <input
                className="form__input"
                value={form.chiefComplaint}
                onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
                placeholder="What brought the patient in?"
              />
            </div>

            <div className="form__field">
              <label className="form__label">Symptoms (one per line)</label>
              <textarea
                className="form__textarea"
                value={form.symptomsText}
                onChange={(e) => setForm({ ...form, symptomsText: e.target.value })}
                placeholder="e.g., Fever\nHeadache\nCough"
              />
            </div>

            <div className="form__field">
              <label className="form__label">Diagnosis (preliminary)</label>
              <input
                className="form__input"
                value={form.diagnosis}
                onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                placeholder="Enter diagnosis..."
              />
            </div>

            <div className="form__field">
              <label className="form__label">Doctor notes</label>
              <textarea
                className="form__textarea"
                value={form.doctorNotes}
                onChange={(e) => setForm({ ...form, doctorNotes: e.target.value })}
                placeholder="Clinical notes..."
              />
            </div>

            <div className="form__field">
              <label className="form__label">Follow-up recommendations</label>
              <textarea
                className="form__textarea"
                value={form.followUpRecommendations}
                onChange={(e) => setForm({ ...form, followUpRecommendations: e.target.value })}
                placeholder="Follow-up plan..."
              />
            </div>

            <div className="form__field">
              <label className="form__label">Treatment history (one per line)</label>
              <textarea
                className="form__textarea"
                value={form.treatmentHistoryText}
                onChange={(e) => setForm({ ...form, treatmentHistoryText: e.target.value })}
                placeholder="e.g., Paracetamol 500mg\nHydration\nRest"
              />
            </div>

            <div className="form__submit">
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </section>

          <aside className="panel">
            <h3>Patient History</h3>
            {historyEntries.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No history entries found.</p>
            ) : (
              <div className="history-mini">
                {historyEntries.slice(0, 10).map((e) => (
                  <div key={e._id} className="history-mini__item">
                    <div className="history-mini__meta">
                      <strong>{e.title || e.entryType}</strong>
                      <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
                        {formatDate(e.occurredAt || e.createdAt)}
                      </span>
                    </div>
                    {e.summary && <p style={{ marginTop: '0.25rem' }}>{e.summary}</p>}
                  </div>
                ))}
              </div>
            )}

            <h3 style={{ marginTop: '1rem' }}>Reports</h3>
            <input
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleReportUpload(f);
                e.target.value = '';
              }}
            />
            <div style={{ marginTop: '0.75rem' }}>
              {reports.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No reports uploaded.</p>
              ) : (
                reports.map((r) => (
                  <div key={r.filename} style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {r.originalName || r.filename}
                    </span>
                    <a href={`${API_BASE}${r.url}`} target="_blank" rel="noreferrer">
                      View
                    </a>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

