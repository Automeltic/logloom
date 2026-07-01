import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format } from 'date-fns';
import type { LogEvent } from '../types';

interface TrendWidgetProps {
  data: LogEvent[];
  width?: number;
  height?: number;
}

interface TrendDataPoint {
  time: Date;
  total: number;
  errors: number;
  errorRate: number;
}

export function TrendWidget({ data, width = 500, height = 200 }: TrendWidgetProps) {
  const trendData: TrendDataPoint[] = React.useMemo(() => {
    const now = new Date();
    const points: TrendDataPoint[] = [];

    for (let i = 11; i >= 0; i--) {
      const minuteStart = new Date(now.getTime() - i * 5 * 60 * 1000);
      const minuteEnd = new Date(minuteStart.getTime() + 5 * 60 * 1000);

      const minuteData = data.filter((d) => {
        const eventTime = new Date(d.timestamp);
        return eventTime >= minuteStart && eventTime < minuteEnd;
      });

      const errors = minuteData.filter((d) => d.severity === 'error' || d.severity === 'fatal').length;
      const total = minuteData.length;

      points.push({
        time: minuteStart,
        total,
        errors,
        errorRate: total > 0 ? errors / total : 0
      });
    }

    return points;
  }, [data]);

  return (
    <div className="trend-container">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={trendData.map((d) => ({
          ...d,
          time: d.time
        }))}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="time"
            tickFormatter={(value) => format(new Date(value), 'HH:mm')}
            stroke="#94a3b8"
            fontSize={10}
          />
          <YAxis stroke="#94a3b8" fontSize={10} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1e293b',
              border: '1px solid #475569',
              borderRadius: '6px',
              color: '#f1f5f9'
            }}
            labelFormatter={(value) => format(new Date(value), 'HH:mm')}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="total"
            stroke="#3b82f6"
            name="Total Events"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="errors"
            stroke="#ef4444"
            name="Errors"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
