import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Filter } from 'lucide-react';
import { useStreamStore } from '../stores/appStore';
import { useEventStore } from '../stores/eventStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { TimelineWidget } from '../widgets/TimelineWidget';
import { Layout } from '../components/Layout';
import type { LogEvent } from '../types';

export function TimelinePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentStream, fetchStream } = useStreamStore();
  const { events } = useEventStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [eventsData, setEventsData] = useState<LogEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useWebSocket(id ? [id] : []);

  useEffect(() => {
    if (id) {
      fetchStream(id);
      fetchEvents();
    }
  }, [id, fetchStream]);

  useEffect(() => {
    if (currentStream) {
      document.title = `${currentStream.name} - LogLoom`;
    }
  }, [currentStream]);

  const fetchEvents = async () => {
    if (!id) return;

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `/api/v1/streams/${id}/events?limit=100${severityFilter ? `&severity=${severityFilter}` : ''}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const data = await response.json();
      if (data.success) {
        setEventsData(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [id, severityFilter]);

  const filteredEvents = eventsData.filter((event) => {
    const matchesSearch = !searchTerm || event.message.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = !severityFilter || event.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const liveEvents = events.filter((e) => e.streamId === id);
  const allEvents = [...liveEvents, ...filteredEvents.filter((e) => !liveEvents.some((le) => le.id === e.id))];

  if (!currentStream) {
    return (
      <Layout>
        <div className="page-content">
          <div className="empty-state">
            <p>Loading stream...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="topbar">
        <div className="flex items-center gap-4">
          <button
            className="btn btn-secondary"
            onClick={() => navigate('/streams')}
          >
            <ArrowLeft size={16} />
            Back
          </button>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>{currentStream.name}</h1>
            <p className="text-sm text-muted">{currentStream.description}</p>
          </div>
        </div>
      </div>

      <div className="page-content">
        <div className="filter-bar">
          <input
            type="text"
            className="input"
            placeholder="Search events..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            style={{ width: '150px' }}
          >
            <option value="">All Severities</option>
            <option value="debug">Debug</option>
            <option value="info">Info</option>
            <option value="warn">Warning</option>
            <option value="error">Error</option>
            <option value="fatal">Fatal</option>
          </select>
          <button className="btn btn-secondary" onClick={fetchEvents}>
            <Filter size={16} />
            Refresh
          </button>
        </div>

        <div className="widget">
          <div className="widget-header">
            <span className="widget-title">
              Events ({filteredEvents.length}
              {liveEvents.length > 0 && ` + ${liveEvents.length} live`})
            </span>
          </div>
          <div className="widget-body">
            {loading ? (
              <div className="empty-state">
                <div className="loading-spinner" />
                <p>Loading events...</p>
              </div>
            ) : (
              <TimelineWidget data={allEvents} autoScroll={false} />
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
