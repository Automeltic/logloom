export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'viewer';
  createdAt: Date;
  updatedAt: Date;
}

export interface Stream {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  retentionDays: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface LogEvent {
  id: string;
  streamId: string;
  timestamp: Date;
  severity: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface AlertRule {
  id: string;
  name: string;
  streamId: string;
  dslExpression: string;
  enabled: boolean;
  notificationTargets: NotificationTarget[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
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
  from?: Date;
  to?: Date;
  metadata?: Record<string, string>;
}

export interface TimeRange {
  type: 'relative' | 'absolute';
  value?: number;
  from?: Date;
  to?: Date;
}

export interface Processor {
  id: string;
  name: string;
  version: string;
  type: 'transform' | 'filter' | 'enrich';
  configSchema: Record<string, unknown>;
  filePath: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Notification {
  id: string;
  alertRuleId: string;
  userId: string;
  message: string;
  sentAt: Date;
  read: boolean;
}

export interface ProcessedEvent {
  id: string;
  streamId: string;
  timestamp: Date;
  severity: string;
  message: string;
  metadata: Record<string, unknown>;
  processedBy: string[];
  createdAt: Date;
}

export interface AuthPayload {
  userId: string;
  email: string;
  role: string;
}

export interface WebSocketMessage {
  type: string;
  payload: unknown;
  timestamp?: number;
}

export interface StreamEvent {
  streamId: string;
  events: LogEvent[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  nextCursor?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export type SeverityLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

export const SEVERITY_ORDER: Record<SeverityLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  fatal: 4
};
