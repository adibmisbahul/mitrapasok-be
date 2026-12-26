const pgp = require('pg-promise')();

const db = pgp('postgres://postgres:101812@localhost:5432/mitrapasok');

module.exports = db;
