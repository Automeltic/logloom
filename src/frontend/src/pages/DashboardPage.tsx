import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, LayoutDashboard } from 'lucide-react';
import { useDashboardStore } from '../stores/dashboardStore';
import { useStreamStore } from '../stores/appStore';
import { TimelineWidget } from '../widgets/TimelineWidget';
import { TrendWidget } from '../widgets/TrendWidget';
import { HeatmapWidget } from '../widgets/HeatmapWidget';
import { useEventStore } from '../stores/eventStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { Layout } from '../components/Layout';

export function DashboardPage() {
  const navigate = useNavigate();
  const { dashboards, fetchDashboards, createDashboard } = useDashboardStore();
  const { streams, fetchStreams } = useStreamStore();
  const { events } = useEventStore();

  const streamIds = streams.map((s) => s.id);
  useWebSocket(streamIds);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDashboardName, setNewDashboardName] = useState('');

  useEffect(() => {
    fetchDashboards();
    fetchStreams();
  }, [fetchDashboards, fetchStreams]);

  const handleCreateDashboard = async () => {
    if (!newDashboardName.trim()) return;

    const dashboard = await createDashboard(newDashboardName);
    if (dashboard) {
      setShowCreateModal(false);
      setNewDashboardName('');
      navigate(`/dashboards/${dashboard.id}`);
    }
  };

  return (
    <Layout>
      <div className="topbar">
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Dashboards</h1>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={16} />
          Create Dashboard
        </button>
      </div>

      <div className="page-content">
        {dashboards.length === 0 ? (
          <div className="empty-state">
            <LayoutDashboard size={64} />
            <h2 style={{ marginBottom: '8px' }}>No dashboards yet</h2>
            <p style={{ marginBottom: '16px' }}>Create your first dashboard to visualize log data</p>
            <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
              <Plus size={16} />
              Create Dashboard
            </button>
          </div>
        ) : (
          <div className="grid grid-3">
            {dashboards.map((dashboard) => (
              <div
                key={dashboard.id}
                className="card"
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/dashboards/${dashboard.id}`)}
              >
                <div className="card-header">
                  <h3 className="card-title">{dashboard.name}</h3>
                </div>
                <p className="text-sm text-muted">
                  {dashboard.widgets?.length || 0} widgets
                </p>
                <p className="text-sm text-muted" style={{ marginTop: '8px' }}>
                  Created {new Date(dashboard.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}

        {streams.length > 0 && events.length > 0 && (
          <div style={{ marginTop: '32px' }}>
            <h2 style={{ marginBottom: '16px' }}>Live Preview</h2>
            <div className="grid grid-2">
              <div className="widget">
                <div className="widget-header">
                  <span className="widget-title">Error Heatmap</span>
                </div>
                <div className="widget-body">
                  <HeatmapWidget data={events} />
                </div>
              </div>

              <div className="widget">
                <div className="widget-header">
                  <span className="widget-title">Trend Chart</span>
                </div>
                <div className="widget-body">
                  <TrendWidget data={events} />
                </div>
              </div>

              <div className="widget" style={{ gridColumn: 'span 2' }}>
                <div className="widget-header">
                  <span className="widget-title">Recent Events</span>
                </div>
                <div className="widget-body">
                  <TimelineWidget data={events.slice(0, 50)} />
                </div>
              </div>
            </div>
          </div>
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
            <h3 style={{ marginBottom: '16px' }}>Create Dashboard</h3>
            <div className="input-group">
              <label className="input-label">Dashboard Name</label>
              <input
                type="text"
                className="input"
                value={newDashboardName}
                onChange={(e) => setNewDashboardName(e.target.value)}
                placeholder="My Dashboard"
                autoFocus
              />
            </div>
            <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleCreateDashboard}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
