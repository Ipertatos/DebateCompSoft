# Debate Competition Software

## PostgreSQL Setup

This application uses PostgreSQL as its database. Configure the connection via environment variables:

1. **Create the database** (if it doesn't exist):
   ```bash
   createdb debatecomp
   ```
   Or in `psql`: `CREATE DATABASE debatecomp;`

2. **Set connection details** – copy `.env.example` to `.env` and configure:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your PostgreSQL credentials (DATABASE_URL or PGHOST/PGUSER/PGPASSWORD/PGDATABASE).

3. **Run the app** – tables are created automatically on first connection.

## Migrating from SQLite

1. Create the PostgreSQL database and start the server once so tables are created.
2. Run the migration script: `node backend/migrate-sqlite-to-postgres.cjs [path/to/debate.sqlite]`
3. Default path is `backend/debate.sqlite` if no path is given.
