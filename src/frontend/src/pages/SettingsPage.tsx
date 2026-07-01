import React, { useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { Layout } from '../components/Layout';

export function SettingsPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications' | 'about'>('profile');

  return (
    <Layout>
      <div className="topbar">
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Settings</h1>
      </div>

      <div className="page-content">
        <div className="card">
          <div style={{ display: 'flex', gap: '8px', marginBottom: '24px', borderBottom: '1px solid var(--border)', paddingBottom: '16px' }}>
            <button
              className={`btn ${activeTab === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('profile')}
            >
              Profile
            </button>
            <button
              className={`btn ${activeTab === 'notifications' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('notifications')}
            >
              Notifications
            </button>
            <button
              className={`btn ${activeTab === 'about' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('about')}
            >
              About
            </button>
          </div>

          {activeTab === 'profile' && (
            <div>
              <h3 style={{ marginBottom: '16px' }}>Profile Information</h3>
              <div className="form-row">
                <div className="input-group">
                  <label className="input-label">Email</label>
                  <input type="email" className="input" value={user?.email || ''} disabled />
                </div>
                <div className="input-group">
                  <label className="input-label">Role</label>
                  <input type="text" className="input" value={user?.role || ''} disabled />
                </div>
              </div>
              <p className="text-sm text-muted" style={{ marginTop: '8px' }}>
                Contact an administrator to change your email or role.
              </p>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div>
              <h3 style={{ marginBottom: '16px' }}>Push Notifications</h3>
              <p className="text-muted" style={{ marginBottom: '16px' }}>
                Enable push notifications to receive alerts in your browser.
              </p>
              <button className="btn btn-primary" id="enable-push-btn">
                Enable Push Notifications
              </button>
            </div>
          )}

          {activeTab === 'about' && (
            <div>
              <h3 style={{ marginBottom: '16px' }}>About LogLoom</h3>
              <div style={{ display: 'grid', gap: '16px' }}>
                <div>
                  <strong>Version</strong>
                  <p className="text-muted">1.0.0</p>
                </div>
                <div>
                  <strong>Description</strong>
                  <p className="text-muted">
                    LogLoom is a real-time log aggregation and visualization platform designed
                    for distributed microservice environments.
                  </p>
                </div>
                <div>
                  <strong>Features</strong>
                  <ul style={{ marginTop: '8px', paddingLeft: '20px', color: 'var(--text-muted)' }}>
                    <li>Real-time WebSocket log ingestion</li>
                    <li>Interactive dashboards with customizable widgets</li>
                    <li>Dynamic alert rules with DSL</li>
                    <li>Push notifications</li>
                    <li>Custom processor plugins</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
