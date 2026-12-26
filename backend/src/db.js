
import pg from 'pg';
import { MongoClient } from 'mongodb';

pg.types.setTypeParser(20, (v) => parseInt(v, 10));   // bigint -> number
pg.types.setTypeParser(1700, (v) => parseFloat(v));   // numeric -> number
pg.types.setTypeParser(1082, (v) => v);               // date stays 'YYYY-MM-DD'

export const pool = new pg.Pool({ connectionString: process.env.POSTGRES_URL, max: 5, connectionTimeoutMillis: 30000 });

const mongo = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost');
let mdb;
export const mongoDb = () => mdb;

export async function connectMongo() {
  await mongo.connect();
  mdb = mongo.db(process.env.MONGODB_DB || 'uniMarket');
  await mdb.collection('notifications').createIndex({ userId: 1, createdAt: -1 });
  await mdb.collection('support_messages').createIndex({ from: 1, createdAt: -1 });
  await mdb.collection('support_messages').createIndex({ to: 1, createdAt: -1 });
  await mdb.collection('activity_logs').createIndex({ userId: 1, createdAt: -1 });
}

/** Runs fn inside a PostgreSQL transaction. */
export async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
