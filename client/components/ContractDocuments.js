'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, apiBlob, apiForm } from '../lib/api';

function formatWhen(value) {
  if (!value) return '';
  return new Date(value).toLocaleString();
}

export default function ContractDocuments({ requestId }) {
  const [pack, setPack] = useState(null);
  const [label, setLabel] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await api(`/api/contracts/${requestId}`);
    setPack(data);
  }, [requestId]);

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [load]);

  const documents = pack?.documents || [];
  const contracts = documents.filter((row) => row.kind === 'contract');
  const signed = documents.filter((row) => row.kind === 'signed' && !row.archivedAt);
  const archived = documents.filter((row) => row.kind === 'signed' && row.archivedAt);
  const uploadKind = pack?.canUploadContract ? 'contract' : pack?.canUploadSigned ? 'signed' : '';

  async function download(row) {
    setError('');
    try {
      const blob = await apiBlob(`/api/contracts/${requestId}/${row.id}/file`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = row.originalName || row.label;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!file || !uploadKind) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const body = new FormData();
      body.append('kind', uploadKind);
      body.append('label', label.trim());
      body.append('file', file);
      await apiForm(`/api/contracts/${requestId}`, body);
      setLabel('');
      setFile(null);
      event.target.reset();
      setMessage(uploadKind === 'signed' ? 'Signed document sent.' : 'Contract uploaded.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack contract-box">
      <h3 style={{ margin: 0 }}>Contract documents</h3>
      {error ? <div className="error">{error}</div> : null}
      {message ? <div className="success">{message}</div> : null}
      <DocumentList
        title="From the business"
        empty="No contract documents yet."
        rows={contracts}
        onDownload={download}
      />
      <DocumentList
        title="Signed documents"
        empty="No signed documents yet."
        rows={signed}
        onDownload={download}
      />
      {archived.length ? (
        <DocumentList
          title="Archived signed documents"
          empty=""
          rows={archived}
          onDownload={download}
        />
      ) : null}
      {uploadKind ? (
        <form className="stack" onSubmit={onSubmit}>
          <strong>{uploadKind === 'signed' ? 'Send a signed document' : 'Add a document'}</strong>
          <label>
            Name
            <input
              required
              maxLength={80}
              value={label}
              placeholder={uploadKind === 'signed' ? 'Signed service agreement' : 'Service agreement'}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          <label>
            File
            <input
              required
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(event) => setFile(event.target.files?.[0] || null)}
            />
          </label>
          <p className="muted">PDF, PNG, or JPG. Up to 10 MB.</p>
          <button type="submit" disabled={busy}>
            {busy ? 'Sending…' : uploadKind === 'signed' ? 'Send' : 'Upload'}
          </button>
        </form>
      ) : null}
    </div>
  );
}

function DocumentList({ title, empty, rows, onDownload }) {
  return (
    <div className="stack">
      <strong>{title}</strong>
      {rows.length === 0 ? <p className="muted">{empty}</p> : null}
      {rows.map((row) => (
        <div className="item row" key={String(row.id)} style={{ justifyContent: 'space-between' }}>
          <div>
            <div>{row.label}</div>
            <div className="muted">
              {row.originalName} · {formatWhen(row.createdAt)}
            </div>
          </div>
          <button type="button" className="secondary" onClick={() => onDownload(row)}>
            Download
          </button>
        </div>
      ))}
    </div>
  );
}
