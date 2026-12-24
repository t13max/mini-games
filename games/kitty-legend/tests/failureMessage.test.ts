import {expect, it} from 'vitest'
import {ErrorCode} from '../gameplay/defines/ErrorCode.ts'
import {fail} from '../gameplay/defines/Result.ts'
import {shouldCopyFailure} from '../web/ui/components/failureMessage.ts'

it('金币不足等正常提示不复制, 分类不依赖文案', () => {
    for (const code of [
        ErrorCode.ResourceNotEnough,
        ErrorCode.NotUnlocked,
        ErrorCode.InvalidState,
        ErrorCode.Cancelled,
        ErrorCode.InvalidArgument,
        ErrorCode.DataNotFound
    ]) {
        expect(shouldCopyFailure(fail(code, '金币不足'))).toBe(false)
    }
    expect(shouldCopyFailure('')).toBe(false)
})

it('保留异常与内部报错的复制功能', () => {
    expect(shouldCopyFailure('无法保存设置')).toBe(true)
    for (const code of [ErrorCode.InternalError, ErrorCode.CombatFailed, ErrorCode.TemplateNotFound]) {
        expect(shouldCopyFailure(fail(code, '执行异常'))).toBe(true)
    }
})
