const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  host: process.env.POSTGRES_HOST,
  port: process.env.POSTGRES_PORT,
  database: process.env.POSTGRES_DB,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
});

async function ensureSchema() {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS candidates (
      id SERIAL PRIMARY KEY,
      name TEXT,
      skills TEXT[],
      experience_years REAL,
      companies TEXT[],
      location TEXT,
      roles TEXT[],
      domains TEXT[],
      resume_text TEXT,
      resume_embedding VECTOR(1536),
      candidate_metadata JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
}

pool.ensureSchema = ensureSchema;
module.exports = pool;
