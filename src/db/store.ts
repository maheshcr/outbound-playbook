/**
 * CampaignStore — SQLite wrapper for all outbound campaign data.
 *
 * Uses sql.js (SQLite compiled to WebAssembly) for zero-dependency
 * local persistence. Same pattern as tweet-scheduler-mcp.
 */

import initSqlJs, { type Database } from 'sql.js';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { SCHEMA_SQL } from './schema.js';

export class CampaignStore {
  private db: Database | null = null;
  private dbPath: string;
  private initPromise: Promise<void>;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    this.initPromise = this.init();
  }

  private async init(): Promise<void> {
    const SQL = await initSqlJs();

    if (existsSync(this.dbPath)) {
      const buffer = readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      const dir = dirname(this.dbPath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      this.db = new SQL.Database();
    }

    this.db.run('PRAGMA journal_mode = WAL');
    this.db.run('PRAGMA foreign_keys = ON');
    this.db.exec(SCHEMA_SQL);
    this.save();
  }

  private async ensureInit(): Promise<Database> {
    await this.initPromise;
    if (!this.db) throw new Error('Database not initialized');
    return this.db;
  }

  private save(): void {
    if (!this.db) return;
    const data = this.db.export();
    writeFileSync(this.dbPath, Buffer.from(data));
  }

  // ─── Campaigns ──────────────────────────────────────────

  async createCampaign(params: {
    name: string;
    thesis: string;
    vertical: string;
    product_name?: string;
    product_description?: string;
  }): Promise<number> {
    const db = await this.ensureInit();
    db.run(
      `INSERT INTO campaigns (name, thesis, vertical, product_name, product_description)
       VALUES (?, ?, ?, ?, ?)`,
      [params.name, params.thesis, params.vertical, params.product_name ?? '', params.product_description ?? '']
    );
    const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0] as number;
    this.save();
    return id;
  }

  async listCampaigns(): Promise<Record<string, unknown>[]> {
    const db = await this.ensureInit();
    const result = db.exec(`
      SELECT c.*,
        (SELECT COUNT(*) FROM prospects WHERE campaign_id = c.id) as prospect_count,
        (SELECT COUNT(*) FROM prospects WHERE campaign_id = c.id AND status = 'converted') as converted_count,
        (SELECT COUNT(*) FROM prospects WHERE campaign_id = c.id AND status = 'active') as active_count
      FROM campaigns c
      ORDER BY c.created_at DESC
    `);
    return this.rowsToObjects(result);
  }

  async getCampaign(id: number): Promise<Record<string, unknown> | null> {
    const db = await this.ensureInit();
    const result = db.exec(
      `SELECT c.*,
        (SELECT COUNT(*) FROM prospects WHERE campaign_id = c.id) as prospect_count,
        (SELECT COUNT(*) FROM prospects WHERE campaign_id = c.id AND status = 'converted') as converted_count
       FROM campaigns c WHERE c.id = ?`,
      [id]
    );
    const rows = this.rowsToObjects(result);
    return rows[0] ?? null;
  }

  async updateCampaign(id: number, updates: Record<string, unknown>): Promise<void> {
    const db = await this.ensureInit();
    const allowed = ['name', 'thesis', 'vertical', 'product_name', 'product_description', 'status'];
    const fields = Object.keys(updates).filter(k => allowed.includes(k));
    if (fields.length === 0) return;

    const sets = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => updates[f]);
    db.run(`UPDATE campaigns SET ${sets}, updated_at = datetime('now') WHERE id = ?`, [...values, id]);
    this.save();
  }

  // ─── Prospects ──────────────────────────────────────────

  async addProspect(params: {
    campaign_id: number;
    company: string;
    contact_name: string;
    contact_title?: string;
    contact_email?: string;
    linkedin_url?: string;
    signal_type?: string;
    observation: string;
    pain_language?: string;
    tier?: number;
    notes?: string;
  }): Promise<number> {
    const db = await this.ensureInit();
    const today = new Date().toISOString().split('T')[0];
    db.run(
      `INSERT INTO prospects
        (campaign_id, company, contact_name, contact_title, contact_email, linkedin_url,
         signal_type, observation, pain_language, tier, notes, sequence_start_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.campaign_id, params.company, params.contact_name,
        params.contact_title ?? '', params.contact_email ?? '', params.linkedin_url ?? '',
        params.signal_type ?? 'manual', params.observation, params.pain_language ?? '',
        params.tier ?? 2, params.notes ?? '', today,
      ]
    );
    const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0] as number;
    this.save();
    return id;
  }

  async listProspects(campaignId: number, statusFilter?: string): Promise<Record<string, unknown>[]> {
    const db = await this.ensureInit();
    let query = `
      SELECT p.*,
        (SELECT COUNT(*) FROM touchpoints WHERE prospect_id = p.id) as touchpoint_count,
        (SELECT COUNT(*) FROM touchpoints WHERE prospect_id = p.id AND action = 'replied') as reply_count,
        (SELECT COUNT(*) FROM touchpoints WHERE prospect_id = p.id AND action = 'meeting_booked') as meeting_count
      FROM prospects p
      WHERE p.campaign_id = ?
    `;
    const params: unknown[] = [campaignId];

    if (statusFilter) {
      query += ' AND p.status = ?';
      params.push(statusFilter);
    }
    query += ' ORDER BY p.tier ASC, p.created_at DESC';

    const result = db.exec(query, params);
    return this.rowsToObjects(result);
  }

  async getProspect(id: number): Promise<Record<string, unknown> | null> {
    const db = await this.ensureInit();
    const result = db.exec('SELECT * FROM prospects WHERE id = ?', [id]);
    const rows = this.rowsToObjects(result);
    return rows[0] ?? null;
  }

  async updateProspect(id: number, updates: Record<string, unknown>): Promise<void> {
    const db = await this.ensureInit();
    const allowed = [
      'company', 'contact_name', 'contact_title', 'contact_email', 'linkedin_url',
      'signal_type', 'observation', 'pain_language', 'tier', 'status', 'notes',
      'sequence_start_date',
    ];
    const fields = Object.keys(updates).filter(k => allowed.includes(k));
    if (fields.length === 0) return;

    const sets = fields.map(f => `${f} = ?`).join(', ');
    const values = fields.map(f => updates[f]);
    db.run(`UPDATE prospects SET ${sets}, updated_at = datetime('now') WHERE id = ?`, [...values, id]);
    this.save();
  }

  // ─── Touchpoints ────────────────────────────────────────

  async logTouchpoint(params: {
    prospect_id: number;
    channel: string;
    action: string;
    sequence_step?: string;
    content_summary?: string;
    objection_type?: string;
    notes?: string;
  }): Promise<number> {
    const db = await this.ensureInit();
    db.run(
      `INSERT INTO touchpoints
        (prospect_id, channel, action, sequence_step, content_summary, objection_type, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        params.prospect_id, params.channel, params.action,
        params.sequence_step ?? '', params.content_summary ?? '',
        params.objection_type ?? '', params.notes ?? '',
      ]
    );
    const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0] as number;
    this.save();
    return id;
  }

  async getProspectTouchpoints(prospectId: number): Promise<Record<string, unknown>[]> {
    const db = await this.ensureInit();
    const result = db.exec(
      'SELECT * FROM touchpoints WHERE prospect_id = ? ORDER BY created_at ASC',
      [prospectId]
    );
    return this.rowsToObjects(result);
  }

  async getProspectChannelActions(prospectId: number): Promise<Record<string, string[]>> {
    const touchpoints = await this.getProspectTouchpoints(prospectId);
    const channels: Record<string, string[]> = {
      email: [], linkedin: [], call: [], voicemail: [],
    };
    for (const tp of touchpoints) {
      const ch = tp.channel as string;
      if (channels[ch]) {
        channels[ch].push(tp.action as string);
      }
    }
    return channels;
  }

  // ─── Dashboard / Analytics ──────────────────────────────

  async getCampaignStats(campaignId: number): Promise<Record<string, unknown>> {
    const db = await this.ensureInit();

    const prospectStats = db.exec(`
      SELECT
        COUNT(*) as total_prospects,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END) as converted,
        SUM(CASE WHEN status = 'dead' THEN 1 ELSE 0 END) as dead,
        SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END) as paused,
        SUM(CASE WHEN tier = 1 THEN 1 ELSE 0 END) as tier_1,
        SUM(CASE WHEN tier = 2 THEN 1 ELSE 0 END) as tier_2
      FROM prospects WHERE campaign_id = ?
    `, [campaignId]);

    const touchpointStats = db.exec(`
      SELECT
        COUNT(*) as total_touchpoints,
        SUM(CASE WHEN t.channel = 'email' AND t.action = 'sent' THEN 1 ELSE 0 END) as emails_sent,
        SUM(CASE WHEN t.channel = 'email' AND t.action = 'opened' THEN 1 ELSE 0 END) as emails_opened,
        SUM(CASE WHEN t.action = 'replied' THEN 1 ELSE 0 END) as total_replies,
        SUM(CASE WHEN t.action = 'meeting_booked' THEN 1 ELSE 0 END) as meetings_booked,
        SUM(CASE WHEN t.channel = 'call' THEN 1 ELSE 0 END) as calls_made,
        SUM(CASE WHEN t.channel = 'linkedin' THEN 1 ELSE 0 END) as linkedin_touches
      FROM touchpoints t
      JOIN prospects p ON t.prospect_id = p.id
      WHERE p.campaign_id = ?
    `, [campaignId]);

    const pRows = this.rowsToObjects(prospectStats);
    const tRows = this.rowsToObjects(touchpointStats);

    return {
      prospects: pRows[0] ?? {},
      touchpoints: tRows[0] ?? {},
    };
  }

  // ─── Active Prospects for Sequence Logic ────────────────

  async getActiveProspectsWithTouchpoints(campaignId: number): Promise<Array<{
    prospect: Record<string, unknown>;
    touchpoints: Record<string, unknown>[];
  }>> {
    const prospects = await this.listProspects(campaignId, 'active');
    const result = [];
    for (const prospect of prospects) {
      const touchpoints = await this.getProspectTouchpoints(prospect.id as number);
      result.push({ prospect, touchpoints });
    }
    return result;
  }

  // ─── Helpers ────────────────────────────────────────────

  private rowsToObjects(result: { columns: string[]; values: unknown[][] }[]): Record<string, unknown>[] {
    if (!result.length) return [];
    const { columns, values } = result[0];
    return values.map(row => {
      const obj: Record<string, unknown> = {};
      columns.forEach((col, i) => { obj[col] = row[i]; });
      return obj;
    });
  }
}
