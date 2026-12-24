import {createServer} from 'vite'

// 固定本地来源, 保证每次打开窗口都能读取同一份 IndexedDB 存档.
const server = await createServer({
    server: {host: '127.0.0.1', port: 5179, strictPort: true, open: false},
    logLevel: 'error'
})
process.stdin.once('end', () => {
    server.close().catch(error => {
        console.error(error)
        process.exitCode = 1
    })
})
process.stdin.resume()
await server.listen()
console.log(server.resolvedUrls!.local[0])
