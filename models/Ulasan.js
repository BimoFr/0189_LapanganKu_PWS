const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Ulasan = sequelize.define(
  'Ulasan',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    lapangan_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    booking_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: 'uq_ulasan_booking',
    },
    rating: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: {
        min: 1,
        max: 5,
      },
    },
    komentar: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
  },
  {
    tableName: 'ulasan',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [{ name: 'idx_ulasan_lapangan_id', fields: ['lapangan_id'] }],
  }
);

module.exports = Ulasan;