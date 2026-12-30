import {
  readdirSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from 'node:fs'
import { createInterface } from 'node:readline'
import { homedir } from 'node:os'
import { join } from 'node:path'

const root = new URL('../../games/', import.meta.url)
const games = []
for (const dir of readdirSync(root)) {
  const url = new URL(dir + '/manifest.js', root)
  if (!existsSync(url)) continue
  const { default: g } = await import(url)
  if (g.platforms.includes('cli')) games.push(g)
}
const rl = createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: Boolean(process.stdin.isTTY),
})
const lines = rl[Symbol.asyncIterator]()
const exit = Symbol('exit')
async function ask(prompt) {
  process.stdout.write(prompt === '' ? '> ' : prompt + ' › ')
  const line = await lines.next()
  if (line.done) throw exit
  return line.value.trim()
}
async function start(g, args) {
  const dir = process.env.MINI_GAMES_HOME || join(homedir(), '.mini-games')
  const slot = g.cliSaveSlots?.find((name) => name === args[0])
  const path = join(dir, (slot ? g.id + '-' + slot : g.id) + '.json')
  const load = () => {
    if (!existsSync(path)) return null
    const value = JSON.parse(readFileSync(path, 'utf8'))
    // null 专用于尚未创建的存档, 防止误把已有的损坏文件当作空槽覆盖.
    if (value === null) throw Error('存档内容为 null, 已保留原文件')
    return value
  }
  function save(data) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(path + '.tmp', JSON.stringify(data, null, 2))
    renameSync(path + '.tmp', path)
  }
  const { default: run } = await import(new URL(g.id + '/' + (g.cliEntry ?? 'cli/index.js'), root))
  await run({ ask, load, save, args })
}
try {
  const [id, ...args] = process.argv.slice(2)
  if (id) {
    const g = games.find((g) => g.id === id)
    if (!g) throw Error('可用游戏：' + games.map((g) => g.id).join(', '))
    await start(g, args)
  } else
    while (true) {
      console.log('\n✦ T13MAX MINI GAMES  /  游戏大厅')
      games.forEach((g, i) => console.log(i + 1, g.name, '·', g.id))
      const choice = await ask('选择游戏，0 退出')
      if (choice === '0') break
      const g = games[Number(choice) - 1]
      if (g) await start(g, [])
    }
} catch (e) {
  if (e !== exit) {
    console.error(e.message)
    process.exitCode = 1
  }
} finally {
  rl.close()
}
