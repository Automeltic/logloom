import React, { useEffect, useState } from 'react';
import { Plus, Search, Trash2, Bell, BellOff } from 'lucide-react';
import { useAlertStore, useStreamStore } from '../stores/appStore';
import { Layout } from '../components/Layout';
import type { AlertRule } from '../types';

export function AlertsPage() {
  const { alerts, fetchAlerts, createAlert, deleteAlert, toggleAlert } = useAlertStore();
  const { streams, fetchStreams } = useStreamStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [newAlertName, setNewAlertName] = useState('');
  const [newAlertStreamId, setNewAlertStreamId] = useState('');
  const [newAlertDsl, setNewAlertDsl] = useState('');
  const [newAlertTargetType, setNewAlertTargetType] = useState<'webhook' | 'email'>('webhook');
  const [newAlertEndpoint, setNewAlertEndpoint] = useState('');

  useEffect(() => {
    fetchAlerts();
    fetchStreams();
  }, [fetchAlerts, fetchStreams]);

  const handleCreateAlert = async () => {
    if (!newAlertName || !newAlertStreamId || !newAlertDsl || !newAlertEndpoint) return;

    await createAlert({
      name: newAlertName,
      streamId: newAlertStreamId,
      dslExpression: newAlertDsl,
      notificationTargets: [
        {
          type: newAlertTargetType,
          endpoint: newAlertEndpoint
        }
      ],
      enabled: true
    });

    setShowCreateModal(false);
    resetForm();
  };

  const resetForm = () => {
    setNewAlertName('');
    setNewAlertStreamId('');
    setNewAlertDsl('');
    setNewAlertEndpoint('');
  };

  const filteredAlerts = alerts.filter(
    (alert) =>
      alert.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      alert.dslExpression.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStreamName = (streamId: string) => {
    const stream = streams.find((s) => s.id === streamId);
    return stream?.name || streamId;
  };

  return (
    <Layout>
      <div className="topbar">
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Alert Rules</h1>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={16} />
          Create Alert
        </button>
      </div>

      <div className="page-content">
        <div className="filter-bar">
          <input
            type="text"
            className="input"
            placeholder="Search alerts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ maxWidth: '300px' }}
          />
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="empty-state">
            <Bell size={64} />
            <h2 style={{ marginBottom: '8px' }}>No alert rules</h2>
            <p style={{ marginBottom: '16px' }}>Create your first alert rule to get notified</p>
            <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
              <Plus size={16} />
              Create Alert
            </button>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Stream</th>
                <th>Expression</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAlerts.map((alert) => (
                <tr key={alert.id}>
                  <td>
                    <strong>{alert.name}</strong>
                  </td>
                  <td>{getStreamName(alert.streamId)}</td>
                  <td>
                    <code style={{ fontSize: '0.75rem', background: 'var(--bg-primary)', padding: '2px 6px', borderRadius: '4px' }}>
                      {alert.dslExpression}
                    </code>
                  </td>
                  <td>
                    <span className={`badge ${alert.enabled ? 'badge-success' : 'badge-warning'}`}>
                      {alert.enabled ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button
                        className="btn btn-sm btn-secondary"
                        onClick={() => toggleAlert(alert.id, !alert.enabled)}
                        title={alert.enabled ? 'Disable' : 'Enable'}
                      >
                        {alert.enabled ? <BellOff size={14} /> : <Bell size={14} />}
                      </button>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => deleteAlert(alert.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100
          }}
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="card alert-form"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: '16px' }}>Create Alert Rule</h3>

            <div className="input-group">
              <label className="input-label">Alert Name</label>
              <input
                type="text"
                className="input"
                value={newAlertName}
                onChange={(e) => setNewAlertName(e.target.value)}
                placeholder="High Error Rate"
              />
            </div>

            <div className="input-group">
              <label className="input-label">Stream</label>
              <select
                className="input"
                value={newAlertStreamId}
                onChange={(e) => setNewAlertStreamId(e.target.value)}
              >
                <option value="">Select a stream</option>
                {streams.map((stream) => (
                  <option key={stream.id} value={stream.id}>
                    {stream.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="input-group">
              <label className="input-label">DSL Expression</label>
              <input
                type="text"
                className="input"
                value={newAlertDsl}
                onChange={(e) => setNewAlertDsl(e.target.value)}
                placeholder="count(severity=error) > 10 in 5m"
              />
              <small className="text-muted" style={{ marginTop: '4px', display: 'block' }}>
                Examples: count(severity=error) {'>'} 10 in 5m, rate(severity=warn) {'>'} 0.5 in 10m
              </small>
            </div>

            <div className="input-group">
              <label className="input-label">Notification Type</label>
              <select
                className="input"
                value={newAlertTargetType}
                onChange={(e) => setNewAlertTargetType(e.target.value as 'webhook' | 'email')}
              >
                <option value="webhook">Webhook</option>
                <option value="email">Email</option>
              </select>
            </div>

            <div className="input-group">
              <label className="input-label">Endpoint</label>
              <input
                type="text"
                className="input"
                value={newAlertEndpoint}
                onChange={(e) => setNewAlertEndpoint(e.target.value)}
                placeholder={newAlertTargetType === 'webhook' ? 'https://hooks.example.com/alerts' : 'admin@example.com'}
              />
            </div>

            <div className="alert-preview">
              <div className="alert-preview-title">Preview</div>
              <div>
                <strong>{newAlertName || 'Alert Name'}</strong>
                <br />
                <small className="text-muted">
                  When {newAlertDsl || 'expression'} on {getStreamName(newAlertStreamId) || 'stream'}
                </small>
              </div>
            </div>

            <div className="flex gap-2 mt-4" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleCreateAlert}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
