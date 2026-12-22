/**
 * 配置字段的通用分隔符. 字符串拆分直接使用星号, 无需正则转义.
 */
export class Constants {
    /**
     * 分隔各组条件.
     */
    static readonly SEMICOLON = ';'

    /**
     * 分隔列表元素.
     */
    static readonly COMMA = ','

    /**
     * 分隔类型和参数.
     */
    static readonly ASTERISK = '*'

    /**
     * 分隔命名空间和短键.
     */
    static readonly COLON = ':'
}
