import SQLite from 'react-native-sqlite-storage';

export class DatabaseService {
  private static db: SQLite.SQLiteDatabase | null = null;

  static async initialize(): Promise<void> {
    try {
      this.db = await SQLite.openDatabase(
        { name: 'equipment_capture.db', location: 'default' },
        () => console.log('Database opened successfully'),
        error => console.error('Failed to open database:', error)
      );

      await this.createTables();
    } catch (error) {
      console.error('Database initialization failed:', error);
      throw error;
    }
  }

  private static async createTables(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const createSessionsTable = `
      CREATE TABLE IF NOT EXISTS capture_sessions (
        id TEXT PRIMARY KEY,
        equipment_id TEXT,
        equipment_category TEXT,
        user_id TEXT,
        tenant_id TEXT,
        status TEXT,
        created_at TEXT,
        updated_at TEXT,
        data TEXT
      );
    `;

    const createMediaTable = `
      CREATE TABLE IF NOT EXISTS media_items (
        id TEXT PRIMARY KEY,
        session_id TEXT,
        purpose_code TEXT,
        file_name TEXT,
        file_path TEXT,
        size INTEGER,
        mime_type TEXT,
        status TEXT,
        uploaded_at TEXT,
        metadata TEXT,
        FOREIGN KEY (session_id) REFERENCES capture_sessions(id)
      );
    `;

    await this.db.executeSql(createSessionsTable);
    await this.db.executeSql(createMediaTable);
  }

  static getDatabase(): SQLite.SQLiteDatabase {
    if (!this.db) throw new Error('Database not initialized');
    return this.db;
  }
}