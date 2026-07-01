import { v4 as uuidv4 } from 'uuid';
import { query } from '../db/pool.js';
import type { Dashboard, Widget, GridLayout, WidgetConfig } from '../../shared/types/index.js';

export class DashboardService {
  async create(name: string, ownerId: string, layout: GridLayout[] = []): Promise<Dashboard> {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO dashboards (id, name, owner_id, layout)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, name, ownerId, JSON.stringify(layout)]
    );
    return this.mapToDashboard(result.rows[0]);
  }

  async findById(id: string): Promise<Dashboard | null> {
    const result = await query('SELECT * FROM dashboards WHERE id = $1', [id]);
    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToDashboard(result.rows[0]);
  }

  async findByOwner(ownerId: string): Promise<Dashboard[]> {
    const result = await query(
      'SELECT * FROM dashboards WHERE owner_id = $1 ORDER BY created_at DESC',
      [ownerId]
    );
    return result.rows.map(this.mapToDashboard);
  }

  async update(id: string, updates: Partial<Pick<Dashboard, 'name' | 'layout'>>): Promise<Dashboard | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.name !== undefined) {
      setClauses.push(`name = $${paramIndex++}`);
      values.push(updates.name);
    }
    if (updates.layout !== undefined) {
      setClauses.push(`layout = $${paramIndex++}`);
      values.push(JSON.stringify(updates.layout));
    }

    if (setClauses.length === 0) {
      return this.findById(id);
    }

    setClauses.push('updated_at = NOW()');
    values.push(id);

    const result = await query(
      `UPDATE dashboards SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToDashboard(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    const result = await query('DELETE FROM dashboards WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async addWidget(dashboardId: string, widget: Omit<Widget, 'id' | 'dashboardId' | 'createdAt' | 'updatedAt'>): Promise<Widget> {
    const id = uuidv4();
    const result = await query(
      `INSERT INTO widgets (id, dashboard_id, type, title, config, position)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, dashboardId, widget.type, widget.title, JSON.stringify(widget.config), JSON.stringify(widget.position)]
    );
    return this.mapToWidget(result.rows[0]);
  }

  async getWidgets(dashboardId: string): Promise<Widget[]> {
    const result = await query(
      'SELECT * FROM widgets WHERE dashboard_id = $1 ORDER BY created_at',
      [dashboardId]
    );
    return result.rows.map(this.mapToWidget);
  }

  async updateWidget(id: string, updates: Partial<Pick<Widget, 'title' | 'config' | 'position'>>): Promise<Widget | null> {
    const setClauses: string[] = [];
    const values: unknown[] = [];
    let paramIndex = 1;

    if (updates.title !== undefined) {
      setClauses.push(`title = $${paramIndex++}`);
      values.push(updates.title);
    }
    if (updates.config !== undefined) {
      setClauses.push(`config = $${paramIndex++}`);
      values.push(JSON.stringify(updates.config));
    }
    if (updates.position !== undefined) {
      setClauses.push(`position = $${paramIndex++}`);
      values.push(JSON.stringify(updates.position));
    }

    if (setClauses.length === 0) {
      const result = await query('SELECT * FROM widgets WHERE id = $1', [id]);
      if (!result.rowCount || result.rowCount === 0) {
        return null;
      }
      return this.mapToWidget(result.rows[0]);
    }

    setClauses.push('updated_at = NOW()');
    values.push(id);

    const result = await query(
      `UPDATE widgets SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToWidget(result.rows[0]);
  }

  async deleteWidget(id: string): Promise<boolean> {
    const result = await query('DELETE FROM widgets WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  private mapToDashboard(row: Record<string, unknown>): Dashboard {
    return {
      id: row.id as string,
      name: row.name as string,
      ownerId: row.owner_id as string,
      layout: (row.layout || []) as GridLayout[],
      createdAt: row.created_at as Date,
      updatedAt: row.updated_at as Date
    };
  }

  private mapToWidget(row: Record<string, unknown>): Widget {
    return {
      id: row.id as string,
      dashboardId: row.dashboard_id as string,
      type: row.type as Widget['type'],
      title: row.title as string,
      config: (row.config || {}) as WidgetConfig,
      position: row.position as GridLayout,
      createdAt: row.created_at as Date,
      updatedAt: row.updated_at as Date
    };
  }
}

export const dashboardService = new DashboardService();
