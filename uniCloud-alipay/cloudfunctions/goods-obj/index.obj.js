/**
 * 云对象：goods-obj
 * 作用：物品的列表、详情、新增、修改、软删除、我发布的。
 *
 * 安全说明：
 * 1. 所有写操作（add/update/remove）都从 token 解析当前用户 user_id，不信任前端传的 user_id。
 * 2. update / remove 在云对象内部校验物品归属，非本人一律返回 403，不能只靠前端隐藏按钮。
 * 3. myList 必须以 token 解析出的 user_id 为查询条件，不能由前端指定 user_id。
 * 4. goods 表的数据库权限已设为“所有用户不可读写”，只有云对象（admin 权限）能访问。
 * 5. 后端再次执行与前端相同的字段校验，非法数据返回 code = 400。
 */

const crypto = require('crypto')

// 数据库实例与集合
const db = uniCloud.database()
const goodsCollection = db.collection('goods')
const usersCollection = db.collection('users')

// token 配置，必须与 user-obj 保持一致
const TOKEN_SECRET = process.env.CAMPUS_TOKEN_SECRET || 'campus-market-dev-secret'
const TOKEN_EXPIRE = 7 * 24 * 60 * 60 * 1000

// 分类白名单，必须与 goods.schema.json 的 enum 一致
const CATEGORIES = ['教材', '数码', '生活用品', '运动', '其他']
// ObjectId 格式，用于避免非法 id 让数据库报错
const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/

/**
 * 校验 token
 * @param {string} token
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
 * 校验并规整物品字段（与前端 utils/validate.js 规则一致）
 * @param {Object} params 前端提交的数据
 * @returns {Object} { error } 校验失败；或 { data } 规整后的合法数据
 */
function normalizeGoods(params = {}) {
	const title = typeof params.title === 'string' ? params.title.trim() : ''
	const desc = typeof params.desc === 'string' ? params.desc.trim() : ''
	const category = params.category
	const priceStr = params.price === undefined || params.price === null ? '' : String(params.price).trim()
	const images = Array.isArray(params.images)
		? params.images.filter((i) => typeof i === 'string' && i)
		: []

	// 标题：2-30 字
	if (title.length < 2 || title.length > 30) {
		return { error: '标题要在 2-30 字之间' }
	}
	// 描述：10-500 字
	if (desc.length < 10 || desc.length > 500) {
		return { error: '描述要在 10-500 字之间' }
	}
	// 分类：白名单
	if (!CATEGORIES.includes(category)) {
		return { error: '请选择正确的分类' }
	}
	// 价格：非负数、最多两位小数、上限 99999
	if (!/^\d+(\.\d{1,2})?$/.test(priceStr)) {
		return { error: '价格需为 0-99999 之间的数字，最多两位小数' }
	}
	const price = Number(priceStr)
	if (!(price >= 0 && price <= 99999)) {
		return { error: '价格需为 0-99999 之间的数字，最多两位小数' }
	}
	// 图片：最多 3 张
	if (images.length > 3) {
		return { error: '最多上传 3 张图片' }
	}

	return {
		data: {
			title,
			desc,
			category,
			price,
			images
		}
	}
}

module.exports = {
	/**
	 * 物品列表：分页 + 关键词搜索，只返回在售（status=0），按 create_time 倒序
	 * @param {Object} params { page, pageSize, keyword }
	 * @returns {Object} { code, message, data: { list, total, hasMore } }
	 */
	async list(params = {}) {
		const page = Math.max(1, parseInt(params.page, 10) || 1)
		const pageSize = Math.min(50, Math.max(1, parseInt(params.pageSize, 10) || 10))
		const keyword = typeof params.keyword === 'string' ? params.keyword.trim() : ''

		const dbCmd = db.command
		let where = { status: 0 }
		if (keyword) {
			// 标题或描述包含关键词（不区分大小写）
			where = dbCmd.and([
				{ status: 0 },
				dbCmd.or([
					{ title: db.RegExp({ regexp: keyword, options: 'i' }) },
					{ desc: db.RegExp({ regexp: keyword, options: 'i' }) }
				])
			])
		}

		const countRes = await goodsCollection.where(where).count()
		const total = countRes.total || 0

		const res = await goodsCollection
			.where(where)
			.orderBy('create_time', 'desc')
			.skip((page - 1) * pageSize)
			.limit(pageSize)
			.get()

		return {
			code: 0,
			message: 'ok',
			data: {
				list: res.data,
				total,
				page,
				pageSize,
				hasMore: page * pageSize < total
			}
		}
	},

	/**
	 * 物品详情：附带发布者昵称/头像（只取安全字段）
	 * @param {Object} params { id, token }
	 * @returns {Object}
	 */
	async detail(params = {}) {
		const id = params.id
		if (!OBJECT_ID_RE.test(id || '')) {
			return { code: 400, message: '物品不存在或已删除' }
		}

		const res = await goodsCollection.doc(id).get()
		const goods = res.data[0]
		if (!goods) {
			return { code: 400, message: '物品不存在或已删除' }
		}

		// 已下架的物品只允许发布者本人查看
		const viewerId = verifyToken(params.token)
		if (goods.status === 1 && goods.user_id !== viewerId) {
			return { code: 403, message: '物品已下架' }
		}

		// 关联查询发布者安全字段
		let publisher = null
		if (goods.user_id && OBJECT_ID_RE.test(goods.user_id)) {
			const uRes = await usersCollection.doc(goods.user_id).field({ nickname: true, avatar: true }).get()
			const u = uRes.data[0]
			if (u) {
				publisher = { _id: u._id, nickname: u.nickname, avatar: u.avatar || '' }
			}
		}

		return { code: 0, message: 'ok', data: { ...goods, publisher } }
	},

	/**
	 * 新增物品
	 * @param {Object} params { token, title, desc, price, category, images }
	 * @returns {Object}
	 */
	async add(params = {}) {
		const userId = verifyToken(params.token)
		if (!userId) {
			return { code: 403, message: '请先登录' }
		}

		const v = normalizeGoods(params)
		if (v.error) {
			return { code: 400, message: v.error }
		}

		const now = Date.now()
		const res = await goodsCollection.add({
			// user_id 一律取自 token，防止伪造发布者
			user_id: userId,
			title: v.data.title,
			desc: v.data.desc,
			price: v.data.price,
			category: v.data.category,
			images: v.data.images,
			status: 0,
			create_time: now,
			update_time: now
		})

		return { code: 0, message: '发布成功', data: { _id: res.id } }
	},

	/**
	 * 修改物品：必须校验登录态与物品归属当前登录用户
	 * @param {Object} params { token, id, title, desc, price, category, images }
	 * @returns {Object}
	 */
	async update(params = {}) {
		const userId = verifyToken(params.token)
		if (!userId) {
			return { code: 403, message: '请先登录' }
		}

		const id = params.id
		if (!OBJECT_ID_RE.test(id || '')) {
			return { code: 400, message: '物品不存在或已删除' }
		}

		const res = await goodsCollection.doc(id).get()
		const goods = res.data[0]
		if (!goods) {
			return { code: 400, message: '物品不存在或已删除' }
		}
		// 服务端强制校验归属，越权直接 403
		if (goods.user_id !== userId) {
			return { code: 403, message: '无权操作他人发布的物品' }
		}

		const v = normalizeGoods(params)
		if (v.error) {
			return { code: 400, message: v.error }
		}

		await goodsCollection.doc(id).update({
			title: v.data.title,
			desc: v.data.desc,
			price: v.data.price,
			category: v.data.category,
			images: v.data.images,
			update_time: Date.now()
		})

		return { code: 0, message: '修改成功' }
	},

	/**
	 * 软删除物品：把 status 改成 1，必须校验登录态与物品归属当前登录用户
	 * @param {Object} params { token, id }
	 * @returns {Object}
	 */
	async remove(params = {}) {
		const userId = verifyToken(params.token)
		if (!userId) {
			return { code: 403, message: '请先登录' }
		}

		const id = params.id
		if (!OBJECT_ID_RE.test(id || '')) {
			return { code: 400, message: '物品不存在或已删除' }
		}

		const res = await goodsCollection.doc(id).get()
		const goods = res.data[0]
		if (!goods) {
			return { code: 400, message: '物品不存在或已删除' }
		}
		// 服务端强制校验归属，越权直接 403
		if (goods.user_id !== userId) {
			return { code: 403, message: '无权操作他人发布的物品' }
		}

		await goodsCollection.doc(id).update({
			status: 1,
			update_time: Date.now()
		})

		return { code: 0, message: '已删除' }
	},

	/**
	 * 我发布的物品（包含已下架），按 create_time 倒序
	 * user_id 只取自 token，前端无法伪造
	 * @param {Object} params { token, page, pageSize }
	 * @returns {Object}
	 */
	async myList(params = {}) {
		const userId = verifyToken(params.token)
		if (!userId) {
			return { code: 403, message: '请先登录' }
		}

		const page = Math.max(1, parseInt(params.page, 10) || 1)
		const pageSize = Math.min(50, Math.max(1, parseInt(params.pageSize, 10) || 20))
		const where = { user_id: userId }

		const countRes = await goodsCollection.where(where).count()
		const total = countRes.total || 0

		const res = await goodsCollection
			.where(where)
			.orderBy('create_time', 'desc')
			.skip((page - 1) * pageSize)
			.limit(pageSize)
			.get()

		return {
			code: 0,
			message: 'ok',
			data: {
				list: res.data,
				total,
				hasMore: page * pageSize < total
			}
		}
	}
}
