import fs from 'fs';
import path from 'path';
import { NodeVM } from 'vm2';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../db/pool.js';
import { config } from '../config/index.js';
import type { Processor, LogEvent, ProcessedEvent } from '../../shared/types/index.js';

interface ProcessorModule {
  name: string;
  version: string;
  type: 'transform' | 'filter' | 'enrich';
  process: (event: LogEvent, config?: Record<string, unknown>) => LogEvent | null;
  configSchema?: Record<string, unknown>;
}

export class ProcessorService {
  private loadedProcessors: Map<string, ProcessorModule> = new Map();
  private vm: NodeVM;

  constructor() {
    this.vm = new NodeVM({
      sandbox: {},
      eval: false,
      wasm: false
    });
  }

  async loadProcessors(): Promise<void> {
    const pluginDir = config.plugin.dir;

    if (!fs.existsSync(pluginDir)) {
      fs.mkdirSync(pluginDir, { recursive: true });
      console.log(`Created plugin directory: ${pluginDir}`);
      return;
    }

    const files = fs.readdirSync(pluginDir).filter((f) => f.endsWith('.js') || f.endsWith('.ts'));

    for (const file of files) {
      try {
        const filePath = path.join(pluginDir, file);
        await this.loadProcessorFromFile(filePath);
      } catch (err) {
        console.error(`Failed to load processor from ${file}:`, err);
      }
    }
  }

  async loadProcessorFromFile(filePath: string): Promise<Processor> {
    const code = fs.readFileSync(filePath, 'utf-8');

    let module: ProcessorModule;
    try {
      const factory = this.vm.run(code);
      if (typeof factory !== 'function') {
        throw new Error('Processor must export a function');
      }
      module = factory();
    } catch (err) {
      throw new Error(`Failed to execute processor: ${err}`);
    }

    if (!module.name || !module.version || !module.type || !module.process) {
      throw new Error('Processor must have name, version, type, and process function');
    }

    const processor = await this.registerProcessor(
      module.name,
      module.version,
      module.type,
      module.configSchema || {},
      filePath
    );

    this.loadedProcessors.set(processor.id, module);

    return processor;
  }

  async registerProcessor(
    name: string,
    version: string,
    type: 'transform' | 'filter' | 'enrich',
    configSchema: Record<string, unknown>,
    filePath: string
  ): Promise<Processor> {
    const existing = await query('SELECT id FROM processors WHERE name = $1', [name]);
    if (existing.rowCount && existing.rowCount > 0) {
      const id = existing.rows[0].id;
      await query(
        `UPDATE processors SET version = $1, type = $2, config_schema = $3, file_path = $4, updated_at = NOW()
         WHERE name = $5`,
        [version, type, JSON.stringify(configSchema), filePath, name]
      );
      const result = await query('SELECT * FROM processors WHERE id = $1', [id]);
      return this.mapToProcessor(result.rows[0]);
    }

    const id = uuidv4();
    const result = await query(
      `INSERT INTO processors (id, name, version, type, config_schema, file_path)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, name, version, type, JSON.stringify(configSchema), filePath]
    );
    return this.mapToProcessor(result.rows[0]);
  }

  async findAll(): Promise<Processor[]> {
    const result = await query('SELECT * FROM processors ORDER BY name');
    return result.rows.map(this.mapToProcessor);
  }

  async findById(id: string): Promise<Processor | null> {
    const result = await query('SELECT * FROM processors WHERE id = $1', [id]);
    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToProcessor(result.rows[0]);
  }

  async findByType(type: 'transform' | 'filter' | 'enrich'): Promise<Processor[]> {
    const result = await query('SELECT * FROM processors WHERE type = $1 ORDER BY name', [type]);
    return result.rows.map(this.mapToProcessor);
  }

  async toggleEnabled(id: string, enabled: boolean): Promise<Processor | null> {
    const result = await query(
      'UPDATE processors SET enabled = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [enabled, id]
    );
    if (!result.rowCount || result.rowCount === 0) {
      return null;
    }
    return this.mapToProcessor(result.rows[0]);
  }

  async delete(id: string): Promise<boolean> {
    this.loadedProcessors.delete(id);
    const result = await query('DELETE FROM processors WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async processEvent(event: LogEvent, processorIds: string[]): Promise<ProcessedEvent> {
    const processedBy: string[] = [];
    let processedEvent = { ...event };

    for (const processorId of processorIds) {
      const processor = this.loadedProcessors.get(processorId);
      if (!processor) {
        console.warn(`Processor ${processorId} not found`);
        continue;
      }

      const processorDef = await this.findById(processorId);
      if (!processorDef || !processorDef.enabled) {
        continue;
      }

      try {
        const result = processor.process(processedEvent, {});
        if (result === null) {
          break;
        }
        processedEvent = result;
        processedBy.push(processorId);
      } catch (err) {
        console.error(`Processor ${processorId} failed:`, err);
      }
    }

    return {
      ...processedEvent,
      id: event.id,
      streamId: event.streamId,
      timestamp: event.timestamp,
      processedBy
    };
  }

  private mapToProcessor(row: Record<string, unknown>): Processor {
    return {
      id: row.id as string,
      name: row.name as string,
      version: row.version as string,
      type: row.type as Processor['type'],
      configSchema: (row.config_schema || {}) as Record<string, unknown>,
      filePath: row.file_path as string,
      enabled: row.enabled as boolean,
      createdAt: row.created_at as Date,
      updatedAt: row.updated_at as Date
    };
  }
}

export const processorService = new ProcessorService();
