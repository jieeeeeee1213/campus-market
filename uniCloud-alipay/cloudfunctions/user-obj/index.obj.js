/**
 * 云对象：user-obj
 * 作用：处理用户注册、登录、退出登录、获取个人资料。
 *
 * 安全说明：
 * 1. 密码只保存 sha256(salt + 明文密码) 的结果，salt 用 crypto 随机生成，绝不存明文。
 * 2. 任何地方都不打印密码、密码哈希、salt 到控制台。
 * 3. users 表的数据库权限已设为“所有用户不可读写”，只有云对象（admin 权限）能访问。
 * 4. 后端再次执行与前端相同的账号密码校验，非法数据返回 code = 400，绝不只依赖前端。
 */

const crypto = require('crypto')

// 数据库实例与 users 集合
const db = uniCloud.database()
const usersCollection = db.collection('users')

// token 签名密钥（生产环境建议改成环境变量）与有效期
const TOKEN_SECRET = process.env.CAMPUS_TOKEN_SECRET || 'campus-market-dev-secret'
const TOKEN_EXPIRE = 7 * 24 * 60 * 60 * 1000 // 7 天

/**
 * 计算 sha256 十六进制摘要
 * @param {string} text 原文
 * @returns {string}
 */
function sha256(text) {
	return crypto.createHash('sha256').update(text).digest('hex')
}

/**
 * 生成 token，格式：userId|时间戳|签名
 * 签名 = HMAC-SHA256(secret, userId + '|' + 时间戳)
 * @param {string} userId 用户 _id
 * @returns {string}
 */
function createToken(userId) {
	const ts = Date.now()
	const payload = userId + '|' + ts
	const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('hex')
	return payload + '|' + sig
}

/**
 * 校验 token
 * @param {string} token 前端传入的 token
 * @returns {string|null} 合法返回 userId，否则返回 null
 */
function verifyToken(token) {
	if (!token || typeof token !== 'string') return null
	const parts = token.split('|')
	if (parts.length !== 3) return null
	const userId = parts[0]
	const ts = Number(parts[1])
	const sig = parts[2]
	if (!userId || !ts) return null
	const expect = crypto.createHmac('sha256', TOKEN_SECRET).update(userId + '|' + ts).digest('hex')
	if (expect !== sig) return null
	if (Date.now() - ts > TOKEN_EXPIRE) return null
	return userId
}

/**
 * 后端校验用户名：3-20 位且不含空格
 * @param {string} username
 * @returns {{ok: boolean, msg: string}}
 */
function validateUsername(username) {
	if (username.length < 3 || username.length > 20 || /\s/.test(username)) {
		return { ok: false, msg: '账号要在 3-20 位之间，且不能包含空格' }
	}
	return { ok: true, msg: '' }
}

/**
 * 后端校验密码：至少 6 位
 * @param {string} password
 * @returns {{ok: boolean, msg: string}}
 */
function validatePassword(password) {
	if (password.length < 6) {
		return { ok: false, msg: '密码至少 6 位' }
	}
	return { ok: true, msg: '' }
}

module.exports = {
	/**
	 * 注册
	 * @param {Object} params { username, password }
	 * @returns {Object} { code, message, data }
	 */
	async register(params = {}) {
		const username = typeof params.username === 'string' ? params.username.trim() : ''
		const password = typeof params.password === 'string' ? params.password : ''

		// 后端校验：与前端 utils/validate.js 使用同一套规则
		const nameCheck = validateUsername(username)
		if (!nameCheck.ok) {
			return { code: 400, message: nameCheck.msg }
		}
		const pwdCheck = validatePassword(password)
		if (!pwdCheck.ok) {
			return { code: 400, message: pwdCheck.msg }
		}

		// 用户名查重
		const exist = await usersCollection.where({ username }).count()
		if (exist.total > 0) {
			return { code: 400, message: '用户名已存在' }
		}

		// 生成盐并计算哈希（只存哈希，不存明文）
		const salt = crypto.randomBytes(16).toString('hex')
		const password_hash = sha256(salt + password)

		const res = await usersCollection.add({
			username,
			password_hash,
			salt,
			// 昵称默认取用户名
			nickname: username,
			avatar: '',
			create_time: Date.now()
		})

		return { code: 0, message: '注册成功', data: { _id: res.id } }
	},

	/**
	 * 登录
	 * @param {Object} params { username, password }
	 * @returns {Object} { code, message, data: { _id, nickname, avatar, token } }
	 */
	async login(params = {}) {
		const username = typeof params.username === 'string' ? params.username.trim() : ''
		const password = typeof params.password === 'string' ? params.password : ''

		// 后端校验：账号密码格式不合法直接返回 400
		const nameCheck = validateUsername(username)
		if (!nameCheck.ok) {
			return { code: 400, message: nameCheck.msg }
		}
		const pwdCheck = validatePassword(password)
		if (!pwdCheck.ok) {
			return { code: 400, message: pwdCheck.msg }
		}

		const res = await usersCollection.where({ username }).limit(1).get()
		const user = res.data[0]
		// 用户不存在与密码错误返回同一提示，避免泄露用户名是否存在
		if (!user) {
			return { code: 400, message: '账号或密码错误' }
		}

		const hash = sha256(user.salt + password)
		if (hash !== user.password_hash) {
			return { code: 400, message: '账号或密码错误' }
		}

		const token = createToken(user._id)
		return {
			code: 0,
			message: '登录成功',
			data: {
				_id: user._id,
				nickname: user.nickname,
				avatar: user.avatar || '',
				token
			}
		}
	},

	/**
	 * 退出登录：token 为无状态签名，这里只需前端清除本地 token
	 * @returns {Object}
	 */
	async logout() {
		return { code: 0, message: '已退出登录' }
	},

	/**
	 * 获取当前登录用户资料
	 * @param {Object} params { token }
	 * @returns {Object} { code, message, data }
	 */
	async getProfile(params = {}) {
		const userId = verifyToken(params.token)
		if (!userId) {
			return { code: 401, message: '登录已失效，请重新登录' }
		}

		// 只查询安全字段，绝不返回 password_hash / salt
		const res = await usersCollection
			.doc(userId)
			.field({ username: true, nickname: true, avatar: true, create_time: true })
			.get()
		const user = res.data[0]
		if (!user) {
			return { code: 401, message: '用户不存在' }
		}

		return {
			code: 0,
			message: 'ok',
			data: {
				_id: user._id,
				username: user.username,
				nickname: user.nickname,
				avatar: user.avatar || '',
				create_time: user.create_time
			}
		}
	}
}
