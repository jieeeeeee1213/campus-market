/**
 * utils/store.js
 * 作用：仅用于“详情页 → 发布/编辑页（tabBar 页）”传递待编辑物品 id。
 * 说明：tabBar 页面只能通过 switchTab 打开，不能携带 query 参数，
 *      所以用本地 storage 中转一次，编辑页读取后立即清除，避免下次误进编辑模式。
 *      物品数据本身已全部改为通过云对象读取，这里不再保存任何业务数据。
 */

// 待编辑物品 id 的存储 key
const EDIT_ID_KEY = 'campus_edit_item_id'

/**
 * 记录待编辑物品 id（详情页点“编辑”时调用）
 * @param {string} id 物品 _id
 */
export function setEditItemId(id) {
	uni.setStorageSync(EDIT_ID_KEY, id)
}

/**
 * 读取并清除待编辑物品 id（编辑页 onShow 时调用）
 * @returns {string|null}
 */
export function consumeEditItemId() {
	const id = uni.getStorageSync(EDIT_ID_KEY) || null
	if (id) {
		uni.removeStorageSync(EDIT_ID_KEY)
	}
	return id
}
