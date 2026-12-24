import {expect, it, vi} from 'vitest'
import {nextVersion, shouldBumpVersion} from '../tools/version/Version.ts'
import {version} from '../package.json'
import {runCli} from '../tools/cli/main.ts'

it('仅文档, 测试, 开发工具或版本元数据不触发升版', () => {
    expect(shouldBumpVersion(['README.md', 'docs/wechat.md', 'AGENTS.md', 'web/README.md'])).toBe(false)
    expect(
        shouldBumpVersion(['tests/version.test.ts', 'tools/version/Version.ts', 'vitest.config.ts', 'package.json'])
    ).toBe(false)
    expect(
        shouldBumpVersion([
            'tools/cli/examples/combat-flow.txt',
            'tools/verification/battles/reports/duel.json',
            'tools/verification/battles/unity/fixtures/test.json'
        ])
    ).toBe(false)
})

it('混合提交只要包含游戏内容就升版', () => {
    for (const path of [
        'web/App.vue',
        'gameplay/GameBootstrap.ts',
        'assets/hero.glb',
        'tables/GameTemplate.xlsx',
        'mods/vanilla/mod.json',
        'tools/cli/main.ts',
        'tools/cli/index.js',
        'assets/battles/duel.json',
        'assets/battles/unity/battle-mode-survival.json'
    ]) {
        expect(shouldBumpVersion(['docs/wechat.md', path]), path).toBe(true)
    }
})

it('初次发布保留版本, 提交重试不重复递增', () => {
    expect(nextVersion(undefined, '0.1.0', 'patch')).toBe('0.1.0')
    expect(nextVersion('0.1.0', '0.1.0', 'patch')).toBe('0.1.1')
    expect(nextVersion('0.1.0', '0.1.1', 'patch')).toBe('0.1.1')
    expect(nextVersion('1.0.0', '1.0.0', 'patch')).toBe('1.0.1')
})

it('明确升级时重置末位, 提交时保留指定版本', () => {
    expect(nextVersion('0.1.9', '0.1.9', 'minor')).toBe('0.2.0')
    expect(nextVersion('0.1.9', '0.2.0', 'patch')).toBe('0.2.0')
    expect(nextVersion('0.2.1', '0.2.1', 'release')).toBe('1.0.0')
    expect(nextVersion('0.2.1', '1.0.0', 'patch')).toBe('1.0.0')
    expect(() => nextVersion('1.0.1', '1.0.1', 'release')).toThrow()
    expect(() => nextVersion('0.2.1', '0.2.1', 'other')).toThrow()
})

it('CLI 查询版本不访问存档', async () => {
    const output = vi.spyOn(console, 'log').mockImplementation(() => {})
    const load = vi.fn()
    const save = vi.fn()
    try {
        await runCli({args: ['--version'], load, save, ask: async () => '0'})
        expect(output).toHaveBeenCalledWith(version)
        expect(load).not.toHaveBeenCalled()
        expect(save).not.toHaveBeenCalled()
    } finally {
        output.mockRestore()
    }
})
