import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { GameSession } from './types';

interface CashflowDB extends DBSchema {
    gameSessions: {
        key: string;
        value: GameSession;
        indexes: { 'by-updated': number };
    };
}

const DB_NAME = 'cashflow-app';
const DB_VERSION = 2; // bumped for new schema

let dbPromise: Promise<IDBPDatabase<CashflowDB>> | null = null;

function getDB(): Promise<IDBPDatabase<CashflowDB>> {
    if (!dbPromise) {
        dbPromise = openDB<CashflowDB>(DB_NAME, DB_VERSION, {
            upgrade(db, oldVersion) {
                if (oldVersion < 2) {
                    // Delete old store if exists (schema changed completely)
                    if (db.objectStoreNames.contains('gameSessions')) {
                        db.deleteObjectStore('gameSessions');
                    }
                    const store = db.createObjectStore('gameSessions', { keyPath: 'id' });
                    store.createIndex('by-updated', 'updatedAt');
                }
            },
        });
    }
    return dbPromise;
}

export async function saveSession(session: GameSession): Promise<void> {
    const db = await getDB();
    session.updatedAt = Date.now();
    await db.put('gameSessions', session);
}

export async function loadSession(id: string): Promise<GameSession | undefined> {
    const db = await getDB();
    return db.get('gameSessions', id);
}

export async function deleteSession(id: string): Promise<void> {
    const db = await getDB();
    await db.delete('gameSessions', id);
}

export async function listSessions(): Promise<GameSession[]> {
    const db = await getDB();
    const all = await db.getAllFromIndex('gameSessions', 'by-updated');
    return all.reverse();
}
