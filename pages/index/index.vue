<template>
	<view class="index-page">
		<!-- 顶部搜索框 -->
		<view class="search-bar">
			<view class="search-input">
				<text class="search-icon">🔍</text>
				<input
					class="input"
					v-model="keyword"
					maxlength="30"
					placeholder="搜索二手物品"
					placeholder-class="ph"
					confirm-type="search"
					@confirm="handleSearch"
				/>
				<text v-if="keyword" class="clear" @tap="clearKeyword">×</text>
			</view>
		</view>

		<!-- 状态一：首次加载，展示骨架屏 -->
		<view v-if="loading && list.length === 0" class="skeleton-list">
			<view v-for="n in 3" :key="n" class="skeleton-card">
				<view class="skeleton-img"></view>
				<view class="skeleton-info">
					<view class="skeleton-line line-80"></view>
					<view class="skeleton-line line-50"></view>
					<view class="skeleton-line line-30"></view>
				</view>
			</view>
		</view>

		<!-- 状态二：加载失败，展示错误文案 + 重试按钮 -->
		<view v-else-if="error && list.length === 0" class="state-box">
			<view class="state-icon">⚠️</view>
			<text class="state-text">加载失败，请检查网络后重试</text>
			<button class="state-btn" @tap="handleRetry">重试</button>
		</view>

		<!-- 状态三：空数据，展示插画位 + 文案 + 去发布按钮 -->
		<view v-else-if="loaded && list.length === 0" class="state-box">
			<view class="state-icon">{{ keyword ? '🔍' : '📦' }}</view>
			<text class="state-text">{{ keyword ? '没有找到相关物品' : '还没有人发布，去发第一个吧' }}</text>
			<button v-if="!keyword" class="state-btn" @tap="goPublish">去发布</button>
		</view>

		<!-- 状态四：正常列表，卡片统一交给 goods-card 组件渲染 -->
		<view v-else class="list">
			<goods-card
				v-for="item in list"
				:key="item._id"
				:item="item"
				@tap="goDetail(item._id)"
			/>

			<!-- 上拉加载更多提示 -->
			<view class="load-more">
				<text v-if="loading" class="load-text">加载中...</text>
				<text v-else-if="!hasMore && list.length > 0" class="load-text">已经到底啦</text>
			</view>
		</view>

		<!-- 右下角浮动发布按钮 -->
		<view class="fab" @tap="goPublish">
			<text class="fab-text">发布</text>
		</view>
	</view>
</template>

<script setup>
	// 首页列表：调用 goods-obj.list 获取真实数据，支持搜索、下拉刷新、上拉加载更多
	// 页面处理四种状态：加载中（骨架屏）、加载失败（重试）、空数据（去发布）、正常列表
	import { ref } from 'vue'
	import { onShow, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
	import { callObject, getTempFileURLs } from '../../utils/request.js'
	import GoodsCard from '../../components/goods-card/goods-card.vue'

	// 搜索关键字
	const keyword = ref('')
	// 当前显示的列表
	const list = ref([])
	// 当前页码与每页条数
	const pageNo = ref(1)
	const pageSize = 10
	// 是否还有更多
	const hasMore = ref(true)
	// 是否正在请求
	const loading = ref(false)
	// 是否已完成过一次加载（用于控制空状态显示时机）
	const loaded = ref(false)
	// 是否加载失败（用于展示失败态）
	const error = ref(false)

	/**
	 * 给列表项补充可显示的封面图（把云存储 fileID 转成临时链接）
	 * @param {Array} items 物品数组
	 * @returns {Promise<Array>} 带 cover 字段的物品数组
	 */
	async function withCovers(items) {
		const firsts = items.map((it) => (it.images && it.images[0]) || '')
		const urls = await getTempFileURLs(firsts)
		return items.map((it, idx) => {
			const fallback = (it.images && it.images[0]) || ''
			return Object.assign({}, it, { cover: urls[idx] || fallback })
		})
	}

	/**
	 * 拉取列表
	 * @param {boolean} reset 是否重置到第一页
	 */
	async function fetchList(reset = false) {
		if (loading.value) return
		loading.value = true
		if (reset) {
			pageNo.value = 1
			error.value = false
		}

		const res = await callObject(
			'goods-obj',
			'list',
			{
				page: pageNo.value,
				pageSize,
				keyword: keyword.value.trim()
			},
			// 首页/刷新时显示全屏 loading，上拉加载时只显示底部文案
			{ loading: reset, loadingText: '加载中...' }
		)

		if (res.code === 0) {
			const data = res.data || {}
			const items = await withCovers(data.list || [])
			list.value = reset ? items : list.value.concat(items)
			hasMore.value = !!data.hasMore
			error.value = false
		} else if (reset) {
			// 首屏加载失败：清空列表并进入失败态，页面展示“重试”按钮
			list.value = []
			hasMore.value = false
			error.value = true
		}

		loaded.value = true
		loading.value = false
	}

	// 点击键盘“搜索”：重置到第一页
	function handleSearch() {
		if (loading.value) return
		fetchList(true)
	}

	// 清空搜索框并重新加载
	function clearKeyword() {
		keyword.value = ''
		fetchList(true)
	}

	// 失败态点击“重试”
	function handleRetry() {
		fetchList(true)
	}

	// 跳转到物品详情（非 tab 页用 navigateTo，可携带 id 参数）
	function goDetail(id) {
		uni.navigateTo({ url: '/pages/detail/detail?id=' + id })
	}

	// 跳转到发布页（tab 页用 switchTab，未登录会被发布页的守卫拦到登录页）
	function goPublish() {
		uni.switchTab({ url: '/pages/edit/edit' })
	}

	// 页面每次显示时刷新数据（保证增删改后列表同步）
	onShow(() => {
		fetchList(true)
	})

	// 下拉刷新
	onPullDownRefresh(async () => {
		await fetchList(true)
		uni.stopPullDownRefresh()
	})

	// 上拉加载更多（失败态下不触发）
	onReachBottom(() => {
		if (loading.value || !hasMore.value || error.value) return
		pageNo.value += 1
		fetchList(false)
	})
</script>

<style lang="scss" scoped>
	.index-page {
		min-height: 100vh;
		padding-bottom: 40rpx;
	}

	.search-bar {
		padding: 20rpx 24rpx;
		background-color: #f5f6f8;

		.search-input {
			display: flex;
			align-items: center;
			height: 72rpx;
			padding: 0 24rpx;
			background-color: #ffffff;
			border-radius: 36rpx;

			.search-icon {
				font-size: 28rpx;
				margin-right: 12rpx;
			}

			.input {
				flex: 1;
				font-size: 28rpx;
				color: #12212e;
			}

			.ph {
				color: #b8bfca;
			}

			.clear {
				font-size: 36rpx;
				color: #b8bfca;
				padding: 0 10rpx;
			}
		}
	}

	/* 骨架屏 */
	.skeleton-list {
		padding: 0 24rpx;
	}

	.skeleton-card {
		display: flex;
		background-color: #ffffff;
		border-radius: 16rpx;
		padding: 20rpx;
		margin-bottom: 20rpx;
	}

	.skeleton-img {
		width: 200rpx;
		height: 200rpx;
		border-radius: 12rpx;
		background-color: #eef0f3;
		flex-shrink: 0;
	}

	.skeleton-info {
		flex: 1;
		margin-left: 20rpx;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}

	.skeleton-line {
		height: 28rpx;
		border-radius: 14rpx;
		background-color: #eef0f3;

		&.line-80 {
			width: 80%;
		}

		&.line-50 {
			width: 50%;
		}

		&.line-30 {
			width: 30%;
		}
	}

	/* 空数据 / 加载失败 通用状态块 */
	.state-box {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 140rpx 40rpx;

		.state-icon {
			width: 160rpx;
			height: 160rpx;
			line-height: 160rpx;
			text-align: center;
			font-size: 76rpx;
			border-radius: 50%;
			background-color: #ffffff;
			box-shadow: 0 6rpx 20rpx rgba(18, 33, 46, 0.06);
		}

		.state-text {
			margin-top: 32rpx;
			font-size: 28rpx;
			color: #8a94a6;
			text-align: center;
		}

		.state-btn {
			margin-top: 40rpx;
			min-width: 240rpx;
			height: 76rpx;
			line-height: 76rpx;
			padding: 0 40rpx;
			background-color: #2c6e8f;
			color: #ffffff;
			font-size: 28rpx;
			border-radius: 38rpx;
		}
	}

	.list {
		padding: 0 24rpx;
	}

	.load-more {
		padding: 30rpx 0;
		text-align: center;

		.load-text {
			font-size: 24rpx;
			color: #b8bfca;
		}
	}

	/* 右下角浮动发布按钮（仅单个悬浮元素，非整页 fixed 布局） */
	.fab {
		position: fixed;
		right: 36rpx;
		bottom: 60rpx;
		width: 120rpx;
		height: 120rpx;
		border-radius: 50%;
		background-color: #2c6e8f;
		display: flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 8rpx 20rpx rgba(44, 110, 143, 0.4);

		.fab-text {
			color: #ffffff;
			font-size: 30rpx;
			font-weight: 600;
		}
	}
</style>
