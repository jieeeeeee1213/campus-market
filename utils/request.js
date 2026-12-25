/**
 * utils/request.js
 * 作用：统一封装云对象调用与云存储操作，页面不直接写 uniCloud.xxx。
 *
 * 约定：云对象统一返回 { code, message, data }，code === 0 表示成功。
 * 处理规则：
 * 1. code !== 0 时用 uni.showToast 提示后端返回的 message（如 400 校验失败、403 越权）。
 * 2. code === 401 时自动清除本地登录态。
 * 3. 网络/运行异常时弹出可点击的“重试”，用户取消则返回 code = -1，由页面展示失败态。
 */

import { getToken, clearToken } from './auth.js'

/**
 * 弹出“重试”对话框
 * @returns {Promise<boolean>} 用户点“重试”返回 true，点“取消”或失败返回 false
 */
function askRetry() {
	return new Promise((resolve) => {
		uni.showModal({
			title: '网络异常',
			content: '网络不太稳定，是否重试？',
			confirmText: '重试',
			cancelText: '取消',
			success: (res) => resolve(!!res.confirm),
			fail: () => resolve(false)
		})
	})
}

/**
 * 调用云对象方法
 * @param {string} objectName 云对象名，如 'user-obj'
 * @param {string} method 方法名，如 'login'
 * @param {Object} data 业务参数（token 会自动附加）
 * @param {Object} options {
 *   loading: 是否显示 loading（默认 true）,
 *   loadingText: loading 文案,
 *   retry: 网络异常时是否弹出重试（默认 true）
 * }
 * @returns {Promise<Object>} { code, message, data }
 */
export async function callObject(objectName, method, data = {}, options = {}) {
	const { loading = true, loadingText = '加载中...', retry = true } = options
	// 记录 loading 是否仍在显示，避免 showToast 自动关闭 loading 后重复 hideLoading
	let loadingVisible = loading
	if (loadingVisible) {
		uni.showLoading({ title: loadingText, mask: true })
	}

	try {
		// customUI: true 关闭 uniCloud 自带错误弹窗，统一由这里处理
		const cloudObject = uniCloud.importObject(objectName, { customUI: true })
		// 自动附带 token，云对象据此识别当前用户
		const params = Object.assign({}, data, { token: getToken() })
		const res = await cloudObject[method](params)

		if (!res || res.code !== 0) {
			const message = (res && res.message) || '操作失败'
			// 登录失效：清掉本地登录态
			if (res && res.code === 401) {
				clearToken()
			}
			// 先关 loading 再弹 toast，保证 showLoading / hideLoading 成对
			if (loadingVisible) {
				uni.hideLoading()
				loadingVisible = false
			}
			uni.showToast({ title: message, icon: 'none' })
			return { code: res ? res.code : -1, message, data: null }
		}

		return res
	} catch (e) {
		if (loadingVisible) {
			uni.hideLoading()
			loadingVisible = false
		}
		// 打印真实错误，便于在浏览器/HBuilderX 控制台定位问题
		console.error('[callObject] 云对象调用失败：', objectName + '.' + method, e)

		// 网络异常：弹出可点击的“重试”，用户确认后重新发起同一次调用
		if (retry && (await askRetry())) {
			return callObject(objectName, method, data, Object.assign({}, options, { loading: false }))
		}

		return { code: -1, message: '网络不太稳定，请重试', data: null }
	} finally {
		if (loadingVisible) {
			uni.hideLoading()
		}
	}
}

/**
 * 上传单张图片到云存储
 * @param {string} filePath uni.chooseImage 返回的本地临时路径
 * @returns {Promise<string>} 云存储 fileID
 */
export async function uploadImage(filePath) {
	// H5 下 uni.chooseImage 返回的是 blob: 地址，通常不含扩展名。
	// 若直接 split('.') 会把整串 URL 当后缀，拼出非法的 cloudPath 导致上传失败。
	// 这里用正则从结尾取真实扩展名，取不到就默认 jpg。
	const matched = /\.([a-zA-Z0-9]+)(?:\?.*)?$/.exec(filePath)
	const ext = matched ? matched[1].toLowerCase() : 'jpg'
	const cloudPath = 'goods/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext
	const res = await uniCloud.uploadFile({ filePath, cloudPath })
	return res.fileID
}

/**
 * 批量把云存储 fileID 转成可显示的临时链接
 * @param {string[]} fileIDs fileID 数组
 * @returns {Promise<string[]>} 与入参顺序一致的临时链接数组（空项返回空字符串）
 */
export async function getTempFileURLs(fileIDs = []) {
	const valid = (fileIDs || []).filter(Boolean)
	if (valid.length === 0) {
		return (fileIDs || []).map(() => '')
	}
	try {
		const res = await uniCloud.getTempFileURL({ fileList: valid })
		const map = {}
		;(res.fileList || []).forEach((f) => {
			if (f && f.fileID) {
				map[f.fileID] = f.tempFileURL || ''
			}
		})
		return (fileIDs || []).map((id) => (id ? map[id] || '' : ''))
	} catch (e) {
		// 转换失败时返回空串，页面会回退到占位图
		return (fileIDs || []).map(() => '')
	}
}
