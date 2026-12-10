const fs = require('node:fs');
fs.mkdirSync('dist/src/db', { recursive: true });
fs.copyFileSync('src/db/schema.sql', 'dist/src/db/schema.sql');
