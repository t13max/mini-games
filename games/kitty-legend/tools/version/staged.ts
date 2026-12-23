import {execFileSync} from 'node:child_process'
import {shouldBumpVersion} from './Version.ts'

// 关闭重命名合并, 确保移出运行目录的删除也参与判断.
const paths = execFileSync('git', ['diff', '--cached', '--relative', '--no-renames', '--name-only', '-z', '--', '.'], {
    encoding: 'utf8'
})
console.log(shouldBumpVersion(paths.split('\0')))
