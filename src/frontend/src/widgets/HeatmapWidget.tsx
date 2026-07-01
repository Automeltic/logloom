import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { LogEvent } from '../types';

interface HeatmapWidgetProps {
  data: LogEvent[];
  width?: number;
  height?: number;
}

export function HeatmapWidget({ data, width = 500, height = 200 }: HeatmapWidgetProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 20, bottom: 30, left: 40 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    const bins: { hour: Date; severity: string; count: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const binStart = new Date(oneHourAgo.getTime() + i * 5 * 60 * 1000);
      const binEnd = new Date(binStart.getTime() + 5 * 60 * 1000);

      const severities = ['debug', 'info', 'warn', 'error', 'fatal'];
      severities.forEach((severity) => {
        const count = data.filter((d) => {
          const eventTime = new Date(d.timestamp);
          return eventTime >= binStart && eventTime < binEnd && d.severity === severity;
        }).length;

        bins.push({ hour: binStart, severity, count });
      });
    }

    const x = d3.scaleTime()
      .domain([oneHourAgo, now])
      .range([0, innerWidth]);

    const y = d3.scaleBand()
      .domain(['debug', 'info', 'warn', 'error', 'fatal'])
      .range([0, innerHeight])
      .padding(0.05);

    const colorScale = d3.scaleSequential(d3.interpolateReds)
      .domain([0, d3.max(bins, (d) => d.count) || 10]);

    g.selectAll('rect')
      .data(bins)
      .enter()
      .append('rect')
      .attr('x', (d) => x(d.hour))
      .attr('y', (d) => y(d.severity) || 0)
      .attr('width', innerWidth / 12 - 1)
      .attr('height', y.bandwidth())
      .attr('fill', (d) => d.count === 0 ? '#1e293b' : colorScale(d.count))
      .attr('rx', 2);

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat(d3.timeFormat('%H:%M') as any))
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', '10px');

    g.append('g')
      .call(d3.axisLeft(y))
      .selectAll('text')
      .attr('fill', '#94a3b8')
      .attr('font-size', '10px');

    g.selectAll('g.domain, g.tick line').attr('stroke', '#475569');
  }, [data, width, height]);

  return (
    <div className="heatmap-container">
      <svg ref={svgRef} width={width} height={height} />
    </div>
  );
}
