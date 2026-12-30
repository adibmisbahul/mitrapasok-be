const pgp = require('pg-promise')();

pgp.pg.types.setTypeParser(20, Number); // BIGINT dibaca sebagai angka

module.exports = pgp(process.env.DATABASE_URL);
