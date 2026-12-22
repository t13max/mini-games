import {tsImport} from 'tsx/esm/api'

/**
 * 仅在进入小猫猫传奇时加载 TS 入口.
 */
export default async function run(options) {
    const {runCli} = await tsImport('./main.ts', import.meta.url)
    await runCli(options)
}
