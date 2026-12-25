<template>
	<view class="login-page">
		<!-- 顶部 Logo 与应用标题 -->
		<view class="header">
			<image class="logo" src="/static/logo.png" mode="aspectFit"></image>
			<text class="app-name">校园二手</text>
			<text class="app-desc">校园闲置，物尽其用</text>
		</view>

		<!-- 表单区域：账号、密码 -->
		<view class="form">
			<view class="form-item">
				<text class="label">账号</text>
				<input
					class="input"
					v-model="account"
					maxlength="20"
					placeholder="请输入账号（3-20位）"
					placeholder-class="ph"
					@blur="handleAccountBlur"
				/>
			</view>
			<view class="form-item">
				<text class="label">密码</text>
				<input
					class="input"
					v-model="password"
					password
					maxlength="20"
					placeholder="请输入密码（至少6位）"
					placeholder-class="ph"
					@blur="handlePasswordBlur"
				/>
			</view>

			<button class="login-btn" :loading="submitting" @tap="handleSubmit">
				{{ mode === 'login' ? '登 录' : '注 册' }}
			</button>

			<view class="to-register" @tap="toggleMode">
				<text>{{ mode === 'login' ? '没有账号？' : '已有账号？' }}</text>
				<text class="link">{{ mode === 'login' ? '去注册' : '去登录' }}</text>
			</view>
		</view>

		<!-- 底部安全说明 -->
		<view class="footer">
			<text class="tip">账号密码不会上传到第三方</text>
		</view>
	</view>
</template>

<script setup>
	// 登录/注册页：调用 user-obj 的 register / login，成功后保存 token 与用户信息
	import { ref } from 'vue'
	import { callObject } from '../../utils/request.js'
	import { setToken, setUserInfo, consumeRedirectUrl } from '../../utils/auth.js'
	import { validateUsername, validatePassword, validateAccount } from '../../utils/validate.js'

	// tabBar 页面只能用 switchTab 打开，登录后回跳时需要区分
	const TAB_PAGES = ['/pages/index/index', '/pages/edit/edit', '/pages/mine/mine']

	// 当前模式：login 登录，register 注册
	const mode = ref('login')
	// 账号输入
	const account = ref('')
	// 密码输入
	const password = ref('')
	// 提交中，防止重复点击
	const submitting = ref(false)

	// 切换登录 / 注册模式
	function toggleMode() {
		mode.value = mode.value === 'login' ? 'register' : 'login'
	}

	// 账号输入框失焦：即时校验并提示具体原因
	function handleAccountBlur() {
		const r = validateUsername(account.value)
		if (!r.ok) {
			uni.showToast({ title: r.msg, icon: 'none' })
		}
	}

	// 密码输入框失焦：即时校验并提示具体原因
	function handlePasswordBlur() {
		const r = validatePassword(password.value)
		if (!r.ok) {
			uni.showToast({ title: r.msg, icon: 'none' })
		}
	}

	// 登录成功后跳转：优先回到被拦截前想去的页面，否则回首页
	function goAfterLogin() {
		const redirect = consumeRedirectUrl()
		if (redirect && TAB_PAGES.includes(redirect)) {
			uni.switchTab({ url: redirect })
			return
		}
		if (redirect) {
			uni.reLaunch({ url: redirect })
			return
		}
		uni.switchTab({ url: '/pages/index/index' })
	}

	// 提交：注册模式下先注册再自动登录；登录模式直接登录
	async function handleSubmit() {
		if (submitting.value) return

		// 提交前再整体校验一次，不通过直接提示具体原因
		const check = validateAccount(account.value, password.value)
		if (!check.ok) {
			uni.showToast({ title: check.msg, icon: 'none' })
			return
		}

		const username = account.value.trim()
		const pwd = password.value

		submitting.value = true
		try {
			let successText = '登录成功'

			if (mode.value === 'register') {
				const reg = await callObject(
					'user-obj',
					'register',
					{ username, password: pwd },
					{ loadingText: '注册中...' }
				)
				if (reg.code !== 0) return
				successText = '注册成功'
			}

			const res = await callObject(
				'user-obj',
				'login',
				{ username, password: pwd },
				{ loadingText: '登录中...' }
			)
			if (res.code !== 0) return

			// 保存登录态：token 与用户信息分开存，由 auth.js 统一管理
			setToken(res.data.token)
			setUserInfo({
				_id: res.data._id,
				nickname: res.data.nickname,
				avatar: res.data.avatar || ''
			})

			uni.showToast({ title: successText, icon: 'success' })
			setTimeout(() => {
				goAfterLogin()
			}, 600)
		} finally {
			submitting.value = false
		}
	}
</script>

<style lang="scss" scoped>
	.login-page {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		padding: 0 60rpx;
		box-sizing: border-box;
		background-color: #ffffff;

		.header {
			display: flex;
			flex-direction: column;
			align-items: center;
			margin-top: 160rpx;
			margin-bottom: 100rpx;

			.logo {
				width: 140rpx;
				height: 140rpx;
				margin-bottom: 24rpx;
			}

			.app-name {
				font-size: 44rpx;
				font-weight: 600;
				color: #12212e;
			}

			.app-desc {
				margin-top: 12rpx;
				font-size: 26rpx;
				color: #8a94a6;
			}
		}

		.form {
			.form-item {
				display: flex;
				align-items: center;
				border-bottom: 1rpx solid #eef0f3;
				padding: 28rpx 0;

				.label {
					width: 110rpx;
					font-size: 30rpx;
					color: #12212e;
				}

				.input {
					flex: 1;
					font-size: 30rpx;
					color: #12212e;
				}

				.ph {
					color: #b8bfca;
				}
			}

			.login-btn {
				margin-top: 80rpx;
				height: 88rpx;
				line-height: 88rpx;
				background-color: #2c6e8f;
				color: #ffffff;
				font-size: 32rpx;
				border-radius: 44rpx;
			}

			.to-register {
				margin-top: 36rpx;
				text-align: center;
				font-size: 26rpx;
				color: #8a94a6;

				.link {
					color: #2c6e8f;
					margin-left: 8rpx;
				}
			}
		}

		.footer {
			margin-top: auto;
			padding-bottom: 60rpx;
			text-align: center;

			.tip {
				font-size: 22rpx;
				color: #b8bfca;
			}
		}
	}
</style>
