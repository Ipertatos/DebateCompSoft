FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

COPY <<'EOF' /app/wait-for-db.cjs
const { Client } = require('pg');

async function main() {
  const config = {
    host: process.env.PGHOST || 'postgres',
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || 'postgres',
    database: process.env.PGDATABASE || 'debatecomp',
  };

  for (let attempt = 1; attempt <= 30; attempt++) {
    const client = new Client(config);
    try {
      await client.connect();
      await client.end();
      console.log('Postgres is ready.');
      return;
    } catch (err) {
      console.log(`Waiting for Postgres (${attempt}/30): ${err.message}`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  process.exit(1);
}

main();
EOF

EXPOSE 5173

CMD ["sh", "-c", "node wait-for-db.cjs && npm run live"]
