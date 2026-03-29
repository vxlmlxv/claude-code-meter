import Database from 'better-sqlite3';
export declare function getDb(dbPath: string): Database.Database;
export declare function closeDb(): void;
