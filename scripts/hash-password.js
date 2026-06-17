#!/usr/bin/env node
// Uso: node scripts/hash-password.js SUA_SENHA
const bcrypt = require('bcryptjs')
const password = process.argv[2]
if (!password) {
  console.error('Uso: node scripts/hash-password.js SUA_SENHA')
  process.exit(1)
}
const hash = bcrypt.hashSync(password, 10)
console.log('\n✅ Hash gerado. Adicione ao .env:')
console.log(`ADMIN_PASSWORD_HASH=${hash}\n`)
