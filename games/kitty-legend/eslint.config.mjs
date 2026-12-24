import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

export default [
    {
        ignores: [
            'dist/**',
            'coverage/**',
            'outputs/**',
            'tools/cli/Mods/**',
            'tools/cli/Saves/**',
            'mods/**',
            'assets/*',
            '!assets/battles/'
        ]
    },
    {
        files: ['**/*.ts', '**/*.vue'],
        languageOptions: {parser: tseslint.parser},
        plugins: {'@typescript-eslint': tseslint.plugin},
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-duplicate-enum-values': 'error',
            'no-duplicate-case': 'error',
            'no-fallthrough': 'error',
            'no-unreachable': 'error'
        }
    },
    {
        files: ['**/*.vue'],
        languageOptions: {parser: vueParser, parserOptions: {parser: tseslint.parser}}
    },
    {
        files: [
            'framework/**/*.ts',
            'gameplay/**/*.ts',
            'assets/battles/**/*.ts',
            'web/**/*.ts',
            'web/**/*.vue',
            'tools/cli/**/*.ts'
        ],
        rules: {'@typescript-eslint/consistent-type-definitions': ['error', 'interface']}
    },
    {
        files: ['gameplay/**/*.ts', 'tools/cli/**/*.ts', 'web/**/*.ts', 'web/**/*.vue'],
        rules: {
            'no-restricted-syntax': [
                'error',
                {selector: 'Property[key.name="errorCode"] > Literal.value', message: '业务失败请使用 ErrorCode 枚举.'},
                {
                    selector: 'CallExpression[callee.name="fail"] > Literal.arguments:first-child',
                    message: '请使用 ErrorCode 枚举.'
                },
                {selector: 'Property[key.name="action"] > Literal.value', message: '玩法操作请使用对应的操作枚举.'}
            ]
        }
    }
]
