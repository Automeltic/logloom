import React, { useEffect } from 'react';
import { useAlertStore } from '../stores/appStore';
import { Layout } from '../components/Layout';
import { format } from 'date-fns';

export function NotificationsPage() {
  const { notifications, fetchNotifications, markNotificationRead } = useAlertStore();

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <Layout>
      <div className="topbar">
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Notifications</h1>
      </div>

      <div className="page-content">
        {notifications.length === 0 ? (
          <div className="empty-state">
            <p>No notifications</p>
          </div>
        ) : (
          <div>
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className="card"
                style={{
                  opacity: notification.read ? 0.7 : 1,
                  borderLeft: notification.read ? 'none' : '3px solid var(--error)'
                }}
                onClick={() => !notification.read && markNotificationRead(notification.id)}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <h3 style={{ fontSize: '1rem', marginBottom: '4px' }}>
                      {notification.alertName || 'Alert'}
                    </h3>
                    <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                      {notification.message}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '8px' }}>
                      {format(new Date(notification.sentAt), 'PPpp')}
                    </p>
                  </div>
                  {!notification.read && (
                    <span className="badge badge-error">New</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
