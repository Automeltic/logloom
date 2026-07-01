import React, { useEffect, useState } from 'react';
import { Plus, Search, Trash2, Edit2 } from 'lucide-react';
import { useStreamStore } from '../stores/appStore';
import { Layout } from '../components/Layout';

export function StreamsPage() {
  const { streams, fetchStreams, createStream, deleteStream } = useStreamStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newStreamName, setNewStreamName] = useState('');
  const [newStreamDescription, setNewStreamDescription] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchStreams();
  }, [fetchStreams]);

  const handleCreateStream = async () => {
    if (!newStreamName.trim()) return;

    await createStream({
      name: newStreamName,
      description: newStreamDescription,
      retentionDays: 30
    });

    setShowCreateModal(false);
    setNewStreamName('');
    setNewStreamDescription('');
  };

  const filteredStreams = streams.filter(
    (stream) =>
      stream.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      stream.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Layout>
      <div className="topbar">
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Streams</h1>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={16} />
          Create Stream
        </button>
      </div>

      <div className="page-content">
        <div className="filter-bar">
          <input
            type="text"
            className="input"
            placeholder="Search streams..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ maxWidth: '300px' }}
          />
        </div>

        {filteredStreams.length === 0 ? (
          <div className="empty-state">
            <p>No streams found</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Retention</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStreams.map((stream) => (
                <tr key={stream.id}>
                  <td>
                    <strong>{stream.name}</strong>
                  </td>
                  <td>{stream.description || '-'}</td>
                  <td>{stream.retentionDays} days</td>
                  <td>{new Date(stream.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="flex gap-2">
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => deleteStream(stream.id)}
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
            className="card"
            style={{ width: '400px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginBottom: '16px' }}>Create Stream</h3>
            <div className="input-group">
              <label className="input-label">Stream Name</label>
              <input
                type="text"
                className="input"
                value={newStreamName}
                onChange={(e) => setNewStreamName(e.target.value)}
                placeholder="my-service"
                autoFocus
              />
            </div>
            <div className="input-group">
              <label className="input-label">Description</label>
              <textarea
                className="input"
                value={newStreamDescription}
                onChange={(e) => setNewStreamDescription(e.target.value)}
                placeholder="Description of the stream..."
                rows={3}
              />
            </div>
            <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleCreateStream}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
