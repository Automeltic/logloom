import React, { useRef, useEffect } from 'react';
import { format } from 'date-fns';
import type { LogEvent } from '../types';
import { useEventStore } from '../stores/eventStore';

interface TimelineWidgetProps {
  data?: LogEvent[];
  autoScroll?: boolean;
  maxItems?: number;
}

export function TimelineWidget({
  data,
  autoScroll = true,
  maxItems = 100
}: TimelineWidgetProps) {
  const { events: storeEvents } = useEventStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  const events = data || storeEvents;
  const displayEvents = events.slice(0, maxItems);

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [events, autoScroll]);

  const getSeverityClass = (severity: string) => {
    return `severity-${severity}`;
  };

  const getSeverityBadge = (severity: string) => {
    const classes: Record<string, string> = {
      debug: 'badge-info',
      info: 'badge-info',
      warn: 'badge-warning',
      error: 'badge-error',
      fatal: 'badge-error'
    };
    return classes[severity] || 'badge-info';
  };

  return (
    <div className="timeline" ref={scrollRef}>
      {displayEvents.length === 0 ? (
        <div className="empty-state">
          <p>No events to display</p>
        </div>
      ) : (
        displayEvents.map((event) => (
          <div key={event.id} className="timeline-item">
            <div className="timeline-time">
              {format(new Date(event.timestamp), 'HH:mm:ss.SSS')}
            </div>
            <div className="timeline-content">
              <div className="flex items-center gap-2">
                <span className={`badge ${getSeverityBadge(event.severity)}`}>
                  {event.severity.toUpperCase()}
                </span>
                <span className="text-sm text-muted">
                  {format(new Date(event.timestamp), 'yyyy-MM-dd')}
                </span>
              </div>
              <div className="timeline-message">{event.message}</div>
              {Object.keys(event.metadata).length > 0 && (
                <div className="timeline-meta">
                  {Object.entries(event.metadata)
                    .slice(0, 3)
                    .map(([key, value]) => (
                      <span key={key} className="mr-2">
                        {key}: {String(value)}
                      </span>
                    ))}
                </div>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
