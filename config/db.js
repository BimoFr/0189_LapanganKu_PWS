const { Sequelize } = require('sequelize');
const pg = require('pg');
require('dotenv').config();

if (!process.env.DATABASE_URL) {
  throw new Error('Environment variable DATABASE_URL belum diatur di file .env');
}

const useSsl = process.env.DB_SSL !== 'false';

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  dialectModule: pg,
  timezone: '+07:00',
  logging: false,
  dialectOptions: useSsl
    ? {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      }
    : {},
  define: {
    freezeTableName: true,
    underscored: true,
  },
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

async function connectDatabase() {
  await sequelize.authenticate();
  console.log('[DB] Terhubung ke PostgreSQL (Supabase) via Sequelize.');
  await sequelize.sync();
  console.log('[DB] Seluruh tabel Sequelize tersinkronisasi.');
}

module.exports = {
  sequelize,
  connectDatabase,
};