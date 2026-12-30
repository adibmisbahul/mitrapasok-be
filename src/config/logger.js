const fs = require('fs');
const path = require('path');
const morgan = require('morgan');

const dir = path.join(__dirname, '../../logs');
fs.mkdirSync(dir, { recursive: true });

const accessStream = fs.createWriteStream(path.join(dir, 'access.log'), { flags: 'a' });
const errorStream = fs.createWriteStream(path.join(dir, 'error.log'), { flags: 'a' });

module.exports = {
  accessFile: morgan('combined', { stream: accessStream }),
  consoleLog: morgan('dev'),
  logError: (req, err) =>
    errorStream.write(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${err.stack || err}\n`),
};
