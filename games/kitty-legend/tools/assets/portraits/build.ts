import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {fileURLToPath} from 'node:url'
import {mkdir, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const output = join(tmpdir(), 'kitty-model-portraits')
const server = await createServer({root, configFile: false, server: {host: '127.0.0.1', port: 0, open: false}})
try {
    await server.listen()
    const browser = await chromium.launch({
        channel: process.env.CHROME_CHANNEL ?? 'chrome',
        args: ['--enable-unsafe-swiftshader']
    })
    try {
        const page = await browser.newPage({viewport: {width: 768, height: 576}})
        await page.goto(server.resolvedUrls!.local[0] + 'assets/characters/catalog.json')
        const images = await page.evaluate(async () => {
            const path = '/tools/assets/portraits/UnitIconCaptureBuilder.ts'
            return (await import(path)).captureAsync() as Promise<{id: number; data: string}[]>
        })
        await mkdir(output, {recursive: true})
        for (const {id, data} of images) await writeFile(join(output, id + '.png'), Buffer.from(data, 'base64'))
        await page.setContent(
            '<style>body{margin:0;background:#5b3740;display:grid;grid-template-columns:repeat(8,96px)}img{width:94px;border:1px solid #965}</style>' +
                images.map(({data}) => '<img src="data:image/png;base64,' + data + '">').join('')
        )
        const preview = join(tmpdir(), 'kitty-portrait-preview.png')
        await page.screenshot({path: preview})
        console.log(images.length, output, preview)
    } finally {
        await browser.close()
    }
} finally {
    await server.close()
}
