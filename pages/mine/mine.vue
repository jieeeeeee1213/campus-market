<template>
	<view class="mine-page">
		<!-- 顶部用户信息：头像 + 昵称 -->
		<view class="header">
			<image
				class="avatar"
				:src="(user && user.avatar) || '/static/logo.png'"
				mode="aspectFill"
			></image>
			<view class="user-info">
				<text class="nickname">{{ (user && user.nickname) || '未登录' }}</text>
				<text class="uid">校园二手用户</text>
			</view>
		</view>

		<!-- 功能入口：我发布的、我收藏的 -->
		<view class="menu">
			<view class="menu-item" @tap="goMyPublish">
				<view class="menu-left">
					<text class="menu-icon">📦</text>
					<text class="menu-text">我发布的</text>
				</view>
				<text class="menu-count">{{ publishCount }}</text>
				<text class="menu-arrow">›</text>
			</view>
			<view class="menu-item" @tap="goMyFavorite">
				<view class="menu-left">
					<text class="menu-icon">⭐</text>
					<text class="menu-text">我收藏的</text>
				</view>
				<text class="menu-count">{{ favoriteCount }}</text>
				<text class="menu-arrow">›</text>
			</view>
		</view>

		<!-- 退出登录 -->
		<view class="logout-wrap">
			<button class="logout-btn" @tap="handleLogout">退出登录</button>
		</view>

		<!-- 我发布的物品列表弹层 -->
		<view v-if="showMyList" class="sheet-mask" @tap="showMyList = false">
			<view class="sheet" @tap.stop>
				<view class="sheet-title">我发布的（{{ publishCount }}）</view>
				<scroll-view scroll-y class="sheet-list">
					<view v-for="it in myList" :key="it._id" class="sheet-item" @tap="goDetail(it._id)">
						<text class="si-title">{{ it.title }}</text>
						<view class="si-right">
							<text class="si-price">¥{{ it.price }}</text>
							<text class="si-status" :class="{ off: it.status === 1 }">
								{{ it.status === 1 ? '已下架' : '在售' }}
							</text>
						</view>
					</view>
					<view v-if="myList.length === 0" class="sheet-empty">还没有发布任何物品</view>
				</scroll-view>
				<view class="sheet-close" @tap="showMyList = false">关闭</view>
			</view>
		</view>
	</view>
</template>

<script setup>
	// 我的页面：展示用户信息、我发布的（goods-obj.myList）、退出登录
	import { ref } from 'vue'
	import { onShow } from '@dcloudio/uni-app'
	import { callObject } from '../../utils/request.js'
	import { getUserInfo, clearToken, requireLogin } from '../../utils/auth.js'

	// 当前用户
	const user = ref(null)
	// 我发布的物品数量
	const publishCount = ref(0)
	// 收藏数量（收藏功能未实现，固定 0）
	const favoriteCount = ref(0)
	// 我发布的列表弹层
	const showMyList = ref(false)
	const myList = ref([])

	/**
	 * 拉取我发布的物品，同时得到发布数量
	 * 静默调用：不显示 loading，也不弹网络重试弹窗
	 */
	async function loadMyList() {
		const res = await callObject(
			'goods-obj',
			'myList',
			{ page: 1, pageSize: 50 },
			{ loading: false, retry: false }
		)
		if (res.code !== 0) return
		const data = res.data || {}
		myList.value = data.list || []
		publishCount.value = data.total || 0
	}

	// 打开“我发布的”弹层
	async function goMyPublish() {
		showMyList.value = true
		await loadMyList()
	}

	// “我收藏的”入口（收藏功能本轮未实现）
	function goMyFavorite() {
		uni.showToast({ title: '收藏功能开发中', icon: 'none' })
	}

	// 从弹层进入物品详情
	function goDetail(id) {
		showMyList.value = false
		uni.navigateTo({ url: '/pages/detail/detail?id=' + id })
	}

	// 退出登录：清空 token 与用户信息，并清空页面栈回到首页
	function handleLogout() {
		uni.showModal({
			title: '提示',
			content: '确定退出登录吗？',
			success: async (res) => {
				if (!res.confirm) return
				// 通知后端登出（无状态 token，失败也不影响本地清理）
				await callObject('user-obj', 'logout', {}, { loading: false, retry: false })
				// 清空 token + 用户信息
				clearToken()
				uni.showToast({ title: '已退出登录', icon: 'none' })
				setTimeout(() => {
					// reLaunch 会清空页面栈，回到首页
					uni.reLaunch({ url: '/pages/index/index' })
				}, 400)
			}
		})
	}

	// 每次显示时先做登录守卫，再刷新用户信息与发布数量
	onShow(() => {
		// 未登录会跳到登录页，并记录登录后回到本页
		if (!requireLogin('/pages/mine/mine')) return
		user.value = getUserInfo()
		loadMyList()
	})
</script>

<style lang="scss" scoped>
	.mine-page {
		min-height: 100vh;
	}

	.header {
		display: flex;
		align-items: center;
		padding: 60rpx 40rpx;
		background: linear-gradient(135deg, #2c6e8f, #3f8fb5);

		.avatar {
			width: 130rpx;
			height: 130rpx;
			border-radius: 50%;
			border: 4rpx solid rgba(255, 255, 255, 0.6);
			background-color: #ffffff;
		}

		.user-info {
			margin-left: 28rpx;
			display: flex;
			flex-direction: column;

			.nickname {
				font-size: 38rpx;
				font-weight: 600;
				color: #ffffff;
			}

			.uid {
				margin-top: 10rpx;
				font-size: 24rpx;
				color: rgba(255, 255, 255, 0.8);
			}
		}
	}

	.menu {
		margin: 20rpx 24rpx;
		background-color: #ffffff;
		border-radius: 16rpx;
		overflow: hidden;

		.menu-item {
			display: flex;
			align-items: center;
			padding: 32rpx 28rpx;
			border-bottom: 1rpx solid #f5f6f8;

			&:last-child {
				border-bottom: none;
			}

			.menu-left {
				flex: 1;
				display: flex;
				align-items: center;

				.menu-icon {
					font-size: 36rpx;
					margin-right: 18rpx;
				}

				.menu-text {
					font-size: 30rpx;
					color: #12212e;
				}
			}

			.menu-count {
				font-size: 26rpx;
				color: #b8bfca;
				margin-right: 12rpx;
			}

			.menu-arrow {
				font-size: 36rpx;
				color: #d0d5dd;
			}
		}
	}

	.logout-wrap {
		margin: 60rpx 24rpx;

		.logout-btn {
			height: 88rpx;
			line-height: 88rpx;
			background-color: #ffffff;
			color: #e74c3c;
			font-size: 32rpx;
			border-radius: 44rpx;
		}
	}

	/* 我发布的弹层 */
	.sheet-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.4);
		display: flex;
		align-items: flex-end;
		z-index: 99;
	}

	.sheet {
		width: 100%;
		background-color: #ffffff;
		border-top-left-radius: 24rpx;
		border-top-right-radius: 24rpx;
		padding-bottom: calc(20rpx + env(safe-area-inset-bottom));

		.sheet-title {
			text-align: center;
			padding: 28rpx 0;
			font-size: 30rpx;
			font-weight: 600;
			color: #12212e;
			border-bottom: 1rpx solid #f0f2f5;
		}

		.sheet-list {
			max-height: 600rpx;
		}

		.sheet-item {
			display: flex;
			align-items: center;
			justify-content: space-between;
			padding: 28rpx 30rpx;
			border-bottom: 1rpx solid #f5f6f8;

			.si-title {
				flex: 1;
				font-size: 28rpx;
				color: #12212e;
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
				margin-right: 20rpx;
			}

			.si-right {
				display: flex;
				align-items: center;

				.si-price {
					font-size: 28rpx;
					font-weight: 600;
					color: #e74c3c;
					margin-right: 16rpx;
				}

				.si-status {
					font-size: 22rpx;
					color: #2c6e8f;
					background-color: rgba(44, 110, 143, 0.1);
					padding: 4rpx 14rpx;
					border-radius: 20rpx;

					&.off {
						color: #8a94a6;
						background-color: #eef0f3;
					}
				}
			}
		}

		.sheet-empty {
			padding: 80rpx 0;
			text-align: center;
			font-size: 26rpx;
			color: #b8bfca;
		}

		.sheet-close {
			margin-top: 10rpx;
			padding: 28rpx 0;
			text-align: center;
			font-size: 30rpx;
			color: #8a94a6;
			border-top: 1rpx solid #f0f2f5;
		}
	}
</style>
