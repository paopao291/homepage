import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const file = '.dev.vars'
if (!existsSync(file) || !/^NOTES_KEY=/m.test(readFileSync(file, 'utf8'))) {
  appendFileSync(file, '\nNOTES_KEY=' + randomBytes(24).toString('base64url') + '\n', { mode: 0o600 })
  console.log('開発メモのローカル用キーを .dev.vars に作成しました。')
}
