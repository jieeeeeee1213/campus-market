/**
 * utils/auth.js
 * 作用：统一管理登录 token、当前用户信息、登录后要回到的页面。
 * 说明：页面里只调本文件的函数，不在页面里直接写 uni.getStorageSync / uni.setStorageSync，
 *      方便以后更换存储方案。存储统一使用 uni 同步存储，兼容 H5 与微信小程序。
 */

// token 的存储 key
const TOKEN_KEY = 'campus_token'
// 当前用户信息（_id、nickname、avatar）的存储 key
const USER_KEY = 'campus_user_info'
// 未登录被拦截时，记录登录成功后要回到的页面路径
const REDIRECT_KEY = 'campus_redirect_url'

/**
 * 获取 token，未登录返回空字符串
 * @returns {string}
 */
export function getToken() {
	return uni.getStorageSync(TOKEN_KEY) || ''
}

/**
 * 保存 token
 * @param {string} token 登录接口返回的 token
 */
export function setToken(token) {
	uni.setStorageSync(TOKEN_KEY, token || '')
}

/**
 * 获取当前用户信息，未登录返回 null
 * @returns {Object|null}
 */
export function getUserInfo() {
	return uni.getStorageSync(USER_KEY) || null
}

/**
 * 保存当前用户信息
 * @param {Object} userInfo { _id, nickname, avatar }
 */
export function setUserInfo(userInfo) {
	uni.setStorageSync(USER_KEY, userInfo || null)
}

/**
 * 清空登录态：同时清除 token 和用户信息
 */
export function clearToken() {
	uni.removeStorageSync(TOKEN_KEY)
	uni.removeStorageSync(USER_KEY)
}

/**
 * 是否已登录
 * @returns {boolean}
 */
export function isLogin() {
	return !!getToken()
}

/**
 * 记录“登录成功后要回到的页面”
 * @param {string} url 页面路径，如 /pages/edit/edit
 */
export function setRedirectUrl(url) {
	uni.setStorageSync(REDIRECT_KEY, url || '')
}

/**
 * 读取并清除“登录成功后要回到的页面”
 * @returns {string} 没有记录时返回空字符串
 */
export function consumeRedirectUrl() {
	const url = uni.getStorageSync(REDIRECT_KEY) || ''
	if (url) {
		uni.removeStorageSync(REDIRECT_KEY)
	}
	return url
}

/**
 * 页面登录守卫：未登录时记录当前页面并跳转登录页。
 * 页面 onShow 里调用：if (!requireLogin('/pages/edit/edit')) return
 * @param {string} currentPath 当前页面路径，登录成功后回到这里
 * @returns {boolean} 已登录返回 true；未登录返回 false（调用方应直接 return）
 */
export function requireLogin(currentPath) {
	if (isLogin()) return true
	setRedirectUrl(currentPath || '/pages/index/index')
	uni.reLaunch({ url: '/pages/login/login' })
	return false
}
