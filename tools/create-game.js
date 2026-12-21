import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const id = process.argv[2]
if (!id || !/^[a-z][a-z0-9-]*$/.test(id))
  throw Error('用法 npm run create-game -- fishing')
const dir = 'games/' + id
const page = 'apps/web/' + id
if ([dir, page].some((p) => existsSync(resolve(root, p))))
  throw Error('游戏目录或网页入口已存在')
function put(path, contents) {
  const full = resolve(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, contents + '\n', { flag: 'wx' })
}
put(
  dir + '/package.json',
  JSON.stringify(
    { name: '@mini-games/' + id, private: true, type: 'module' },
    null,
    2,
  ),
)
put(
  dir + '/manifest.js',
  `export default { id:'${id}',name:'${id}',description:'',tags:[],platforms:['web','cli'] }`,
)
put(dir + '/config/game.json', '{ "step": 1 }')
put(
  dir + '/core/index.js',
  `import config from '../config/game.json' with {type:'json'}
export const next=score=>score+config.step`,
)
put(
  dir + '/tests/game.test.js',
  `import {expect,test} from 'vitest'
import {next} from '../core/index.js'
test('score',()=>expect(next(0)).toBe(1))`,
)
put(
  dir + '/cli/index.js',
  `import {next} from '../core/index.js'
export default async function run({ask,load,save}){
  let score=load()?.score??0
  while(await ask('得分 '+score+'，回车计分，0 返回')!=='0'){
    score=next(score)
    save({score})
  }
}`,
)
put(
  dir + '/web/main.js',
  `import {next} from '../core/index.js'
const key='mini-games:${id}:v1'
const button=document.querySelector('button')
let score=Number(localStorage.getItem(key)||0)
button.textContent='得分 '+score
button.onclick=()=>{score=next(score);localStorage.setItem(key,String(score));button.textContent='得分 '+score}`,
)
put(
  page + '/index.html',
  `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${id}</title><body><a href="../">返回大厅</a><button>计分</button>
<script type="module">import "../../../games/${id}/web/main.js"</script></body></html>`,
)
console.log(
  '已创建 ' + dir + '。运行 npm install 更新锁文件，然后重启开发服务。',
)
