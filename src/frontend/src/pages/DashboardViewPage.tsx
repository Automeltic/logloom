import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import GridLayout from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import { useDashboardStore } from '../stores/dashboardStore';
import { useStreamStore } from '../stores/appStore';
import { useEventStore } from '../stores/eventStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { TimelineWidget } from '../widgets/TimelineWidget';
import { TrendWidget } from '../widgets/TrendWidget';
import { HeatmapWidget } from '../widgets/HeatmapWidget';
import { Layout } from '../components/Layout';
import type { Widget } from '../types';

export function DashboardViewPage() {
  const { id } = useParams<{ id: string }>();
  const { currentDashboard, widgets, fetchDashboard, updateDashboard, deleteWidget } = useDashboardStore();
  const { streams, fetchStreams } = useStreamStore();
  const { events } = useEventStore();

  const streamIds = streams.map((s) => s.id);
  useWebSocket(streamIds);

  const [layout, setLayout] = useState<GridLayout.Layout[]>([]);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (id) {
      fetchDashboard(id);
    }
    fetchStreams();
  }, [id, fetchDashboard, fetchStreams]);

  useEffect(() => {
    if (currentDashboard?.layout) {
      setLayout(currentDashboard.layout.map((l) => ({
        i: l.i,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
        minW: l.minW,
        minH: l.minH
      })));
    }
  }, [currentDashboard]);

  const handleLayoutChange = (newLayout: GridLayout.Layout[]) => {
    if (!isEditing) return;
    setLayout(newLayout);
  };

  const handleSaveLayout = async () => {
    if (!currentDashboard) return;
    await updateDashboard(currentDashboard.id, {
      layout: layout.map((l) => ({
        i: l.i,
        x: l.x,
        y: l.y,
        w: l.w,
        h: l.h,
        minW: l.minW,
        minH: l.minH
      }))
    });
    setIsEditing(false);
  };

  const getWidgetComponent = (widget: Widget) => {
    const streamEvents = events.filter((e) => e.streamId === widget.config.streamId);

    switch (widget.type) {
      case 'heatmap':
        return <HeatmapWidget data={streamEvents} />;
      case 'trend':
        return <TrendWidget data={streamEvents} />;
      case 'timeline':
        return <TimelineWidget data={streamEvents} autoScroll={false} />;
      default:
        return <div>Unknown widget type</div>;
    }
  };

  if (!currentDashboard) {
    return (
      <Layout>
        <div className="page-content">
          <div className="empty-state">
            <p>Loading dashboard...</p>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="topbar">
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>{currentDashboard.name}</h1>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <button className="btn btn-secondary" onClick={() => setIsEditing(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSaveLayout}>
                Save Layout
              </button>
            </>
          ) : (
            <button className="btn btn-secondary" onClick={() => setIsEditing(true)}>
              Edit Layout
            </button>
          )}
        </div>
      </div>

      <div className="page-content">
        {widgets.length === 0 ? (
          <div className="empty-state">
            <p>No widgets on this dashboard. Edit the layout to add widgets.</p>
          </div>
        ) : (
          <GridLayout
            className="layout"
            layout={layout}
            cols={12}
            rowHeight={80}
            width={1200}
            onLayoutChange={handleLayoutChange}
            isDraggable={isEditing}
            isResizable={isEditing}
            draggableHandle=".widget-header"
          >
            {widgets.map((widget) => (
              <div key={widget.position.i} className="widget">
                <div className="widget-header">
                  <span className="widget-title">{widget.title}</span>
                  {isEditing && (
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => deleteWidget(widget.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
                <div className="widget-body">{getWidgetComponent(widget)}</div>
              </div>
            ))}
          </GridLayout>
        )}
      </div>
    </Layout>
  );
}
