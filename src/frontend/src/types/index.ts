export interface User {
  id: string;
  email: string;
  role: 'admin' | 'viewer';
  createdAt: string;
  updatedAt: string;
}

export interface Stream {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  retentionDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface LogEvent {
  id: string;
  streamId: string;
  timestamp: string;
  severity: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AlertRule {
  id: string;
  name: string;
  streamId: string;
  dslExpression: string;
  enabled: boolean;
  notificationTargets: NotificationTarget[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationTarget {
  type: 'webpush' | 'webhook' | 'email';
  endpoint: string;
}

export interface Dashboard {
  id: string;
  name: string;
  ownerId: string;
  layout: GridLayout[];
  createdAt: string;
  updatedAt: string;
  widgets?: Widget[];
}

export interface GridLayout {
  i: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  maxW?: number;
  maxH?: number;
}

export interface Widget {
  id: string;
  dashboardId: string;
  type: 'heatmap' | 'trend' | 'timeline' | 'bar' | 'pie' | 'table';
  title: string;
  config: WidgetConfig;
  position: GridLayout;
  createdAt: string;
  updatedAt: string;
}

export interface WidgetConfig {
  streamId?: string;
  filters?: EventFilters;
  timeRange?: TimeRange;
  chartOptions?: Record<string, unknown>;
}

export interface EventFilters {
  severity?: string[];
  search?: string;
  from?: string;
  to?: string;
  metadata?: Record<string, string>;
}

export interface TimeRange {
  type: 'relative' | 'absolute';
  value?: number;
  from?: string;
  to?: string;
}

export interface Notification {
  id: string;
  alertRuleId: string;
  alertName?: string;
  message: string;
  read: boolean;
  sentAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  nextCursor?: string;
}
