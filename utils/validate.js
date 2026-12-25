/**
 * utils/validate.js
 * 作用：前端表单校验规则集合，所有校验函数统一返回 { ok, msg }。
 * 说明：这里的规则与云对象（user-obj / goods-obj）中的后端校验保持一致。
 *      前端负责输入时即时提示，后端负责最终兜底，二者缺一不可。
 */

// 物品分类白名单，必须与 goods.schema.json 的 enum 完全一致
export const CATEGORIES = ['教材', '数码', '生活用品', '运动', '其他']

/**
 * 校验物品标题
 * 规则：去掉首尾空格后 2-30 字
 * @param {string} value 标题
 * @returns {{ok: boolean, msg: string}}
 */
export function validateTitle(value) {
	const text = typeof value === 'string' ? value.trim() : ''
	if (text.length < 2 || text.length > 30) {
		return { ok: false, msg: '标题要在 2-30 字之间' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验物品描述
 * 规则：去掉首尾空格后 10-500 字
 * @param {string} value 描述
 * @returns {{ok: boolean, msg: string}}
 */
export function validateDesc(value) {
	const text = typeof value === 'string' ? value.trim() : ''
	if (text.length < 10 || text.length > 500) {
		return { ok: false, msg: '描述要在 10-500 字之间' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验价格
 * 规则：0-99999，最多两位小数
 * @param {string|number} value 价格
 * @returns {{ok: boolean, msg: string}}
 */
export function validatePrice(value) {
	const text = value === undefined || value === null ? '' : String(value).trim()
	// 只允许非负数字，且小数位不超过两位
	if (!/^\d+(\.\d{1,2})?$/.test(text)) {
		return { ok: false, msg: '价格需为 0-99999 之间的数字，最多两位小数' }
	}
	const num = Number(text)
	if (!(num >= 0 && num <= 99999)) {
		return { ok: false, msg: '价格需为 0-99999 之间的数字，最多两位小数' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验分类
 * @param {string} value 分类
 * @returns {{ok: boolean, msg: string}}
 */
export function validateCategory(value) {
	if (!CATEGORIES.includes(value)) {
		return { ok: false, msg: '请选择正确的分类' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验图片数量
 * 规则：最多 3 张
 * @param {Array} list 图片数组
 * @returns {{ok: boolean, msg: string}}
 */
export function validateImages(list) {
	if (Array.isArray(list) && list.length > 3) {
		return { ok: false, msg: '最多上传 3 张图片' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验用户名（注册/登录账号）
 * 规则：3-20 位，且不能包含空格
 * @param {string} value 用户名
 * @returns {{ok: boolean, msg: string}}
 */
export function validateUsername(value) {
	const text = typeof value === 'string' ? value.trim() : ''
	if (text.length < 3 || text.length > 20 || /\s/.test(text)) {
		return { ok: false, msg: '账号要在 3-20 位之间，且不能包含空格' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验密码
 * 规则：至少 6 位
 * @param {string} value 密码
 * @returns {{ok: boolean, msg: string}}
 */
export function validatePassword(value) {
	const text = typeof value === 'string' ? value : ''
	if (text.length < 6) {
		return { ok: false, msg: '密码至少 6 位' }
	}
	return { ok: true, msg: '' }
}

/**
 * 校验物品表单（提交前整体校验）
 * @param {Object} form { title, desc, price, category, images }
 * @returns {{ok: boolean, msg: string}} 返回第一条不通过的提示
 */
export function validateGoodsForm(form = {}) {
	const checks = [
		validateTitle(form.title),
		validateDesc(form.desc),
		validatePrice(form.price),
		validateCategory(form.category),
		validateImages(form.images)
	]
	for (let i = 0; i < checks.length; i++) {
		if (!checks[i].ok) return checks[i]
	}
	return { ok: true, msg: '' }
}

/**
 * 校验账号密码（登录/注册提交前整体校验）
 * @param {string} username 账号
 * @param {string} password 密码
 * @returns {{ok: boolean, msg: string}}
 */
export function validateAccount(username, password) {
	const nameCheck = validateUsername(username)
	if (!nameCheck.ok) return nameCheck
	const pwdCheck = validatePassword(password)
	if (!pwdCheck.ok) return pwdCheck
	return { ok: true, msg: '' }
}
