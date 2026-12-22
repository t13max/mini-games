/**
 * 所有配置表 Template 的基类. 每张 Excel 表的一行数据对应一个模板实例.
 * 内置内容 Id 必填, Mod 新增内容留 0, 由 ContentRegistry 分配稳定 ID.
 * Excel 列名与模板属性名对应, 忽略大小写. JSON 文件名与类名一致.
 */
export abstract class TemplateBase {
    /**
     * 行唯一主键.
     */
    Id = 0

    /**
     * 可选内容 Key. 格式为 "namespace:name". Mod 新增内容必须填写.
     * Mod 自己的 JSON 表可以省略命名空间前缀, 由 TemplateManager 补齐.
     */
    Key = ''

    /**
     * 热重载原子替换前执行自检. null 表示通过, 错误信息将阻断此次重载.
     */
    check(): string | null {
        return null
    }
}
