import React from 'react';

function formatDate(dateString) {
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function PrescriptionViewer({ prescription, onClose }) {
  if (!prescription) return null;

  const handleDownload = () => {
    const content = JSON.stringify(prescription, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prescription_${prescription._id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="modal">
      <div className="modal__backdrop" onClick={onClose}></div>
      <div className="modal__panel" style={{ maxWidth: '900px' }}>
        <div className="modal__header">
          <h3>Prescription</h3>
          <button className="modal__close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="prescription-viewer">
          <div className="prescription-viewer__meta">
            <div>
              <strong>Doctor:</strong> Dr. {prescription.doctor?.name || '—'}
            </div>
            <div>
              <strong>Date:</strong> {formatDate(prescription.createdAt)}
            </div>
            <div>
              <strong>Status:</strong> {prescription.status}
            </div>
            {prescription.appointment && (
              <div>
                <strong>Appointment:</strong> {formatDate(prescription.appointment.date)} {prescription.appointment.time}
              </div>
            )}
          </div>

          {prescription.diagnosis && (
            <div className="prescription-viewer__section">
              <h4>Diagnosis</h4>
              <p>{prescription.diagnosis}</p>
            </div>
          )}

          <div className="prescription-viewer__section">
            <h4>Medications</h4>
            <div className="medications__list">
              {(prescription.medications || []).map((med, idx) => (
                <div key={idx} className="medication-item">
                  <div className="medication-item__header">
                    <strong>{med.name}</strong>
                    <span className="medication-item__dosage">{med.dosage}</span>
                  </div>
                  <div className="medication-item__details">
                    <span>Frequency: {med.frequency}</span>
                    <span>Duration: {med.duration}</span>
                  </div>
                  {med.instructions && <p className="medication-item__instructions">{med.instructions}</p>}
                </div>
              ))}
            </div>
          </div>

          {prescription.notes && (
            <div className="prescription-viewer__section">
              <h4>Notes</h4>
              <p>{prescription.notes}</p>
            </div>
          )}

          <div className="prescription-viewer__actions">
            <button className="btn btn-outline" onClick={handleDownload}>
              Download
            </button>
            <button className="btn btn-outline" onClick={handlePrint} style={{ marginLeft: '0.5rem' }}>
              Print
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

