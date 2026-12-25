<template>
	<view class="detail-page" v-if="item">
		<!-- 物品主图 -->
		<view class="banner">
			<image class="banner-img" :src="imageUrls[0] || '/static/logo.png'" mode="aspectFill"></image>
		</view>

		<!-- 价格、标题、分类与发布时间 -->
		<view class="section">
			<text class="price">¥{{ item.price }}</text>
			<text class="title">{{ item.title }}</text>
			<view class="tags">
				<text class="tag">{{ item.category }}</text>
				<text v-if="item.status === 1" class="tag off">已下架</text>
				<text class="time">{{ formatTime(item.create_time) }} 发布</text>
			</view>
		</view>

		<!-- 物品描述 -->
		<view class="section">
			<text class="section-title">宝贝描述</text>
			<text class="desc">{{ item.desc || '卖家很懒，什么都没留下~' }}</text>
		</view>

		<!-- 发布者信息 -->
		<view class="section publisher">
			<image
				class="avatar"
				:src="(item.publisher && item.publisher.avatarUrl) || '/static/logo.png'"
				mode="aspectFill"
			></image>
			<view class="pub-info">
				<text class="pub-name">{{ (item.publisher && item.publisher.nickname) || '匿名用户' }}</text>
				<text class="pub-label">发布者</text>
			</view>
		</view>

		<!-- 底部操作栏：联系卖家常驻，编辑/删除仅发布者可见 -->
		<view class="bottom-bar">
			<button class="btn contact" @tap="handleContact">联系卖家</button>
			<block v-if="isOwner">
				<button class="btn edit" @tap="handleEdit">编辑</button>
				<button class="btn delete" @tap="handleDelete">删除</button>
			</block>
		</view>
	</view>

	<!-- 物品不存在时的兜底 -->
	<view v-else class="not-found">
		<text>{{ notFound ? '物品不存在或已删除' : '加载中...' }}</text>
	</view>
</template>

<script setup>
	// 物品详情页：调用 goods-obj.detail，按“当前用户是否为发布者”决定是否显示编辑/删除
	import { ref, computed } from 'vue'
	import { onLoad } from '@dcloudio/uni-app'
	import { callObject, getTempFileURLs } from '../../utils/request.js'
	import { getUserInfo } from '../../utils/auth.js'
	import { setEditItemId } from '../../utils/store.js'

	// 当前物品
	const item = ref(null)
	// 主图可显示链接（由云存储 fileID 转换而来）
	const imageUrls = ref([])
	// 物品不存在标记
	const notFound = ref(false)
	// 当前登录用户 id
	const currentUserId = ref('')

	// 是否为发布者本人（决定编辑/删除按钮是否显示，真正权限仍由云对象校验）
	const isOwner = computed(() => {
		if (!item.value || !currentUserId.value) return false
		return item.value.user_id === currentUserId.value
	})

	/**
	 * 加载物品详情
	 * @param {string} id 物品 _id
	 */
	async function loadDetail(id) {
		const res = await callObject('goods-obj', 'detail', { id })
		if (res.code !== 0 || !res.data) {
			notFound.value = true
			return
		}
		const data = res.data
		// 图片 fileID 转临时链接
		imageUrls.value = await getTempFileURLs(data.images || [])
		// 发布者头像可能是 fileID，转成可显示链接
		if (data.publisher && data.publisher.avatar) {
			const arr = await getTempFileURLs([data.publisher.avatar])
			data.publisher.avatarUrl = arr[0] || ''
		}
		item.value = data
	}

	// 格式化发布时间：年-月-日
	function formatTime(ts) {
		if (!ts) return ''
		const d = new Date(ts)
		return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
	}

	// 联系卖家（本轮仅提示）
	function handleContact() {
		uni.showToast({ title: '已向卖家发送联系请求', icon: 'none' })
	}

	// 编辑：把待编辑 id 写入本地，再跳转到 tabBar 的发布页
	function handleEdit() {
		setEditItemId(item.value._id)
		uni.switchTab({ url: '/pages/edit/edit' })
	}

	// 删除：二次确认后调用 goods-obj.remove（软删除），再返回上一页
	function handleDelete() {
		uni.showModal({
			title: '提示',
			content: '删除后不可恢复，确定删除吗',
			success: async (res) => {
				if (!res.confirm) return
				const r = await callObject('goods-obj', 'remove', { id: item.value._id }, { loadingText: '删除中...' })
				if (r.code !== 0) return
				uni.showToast({ title: '已删除', icon: 'success' })
				setTimeout(() => {
					uni.navigateBack()
				}, 800)
			}
		})
	}

	// 页面加载：记录当前用户并拉取详情
	onLoad((options) => {
		const user = getUserInfo()
		currentUserId.value = user ? user._id : ''
		const id = options && options.id
		if (!id) {
			notFound.value = true
			return
		}
		loadDetail(id)
	})
</script>

<style lang="scss" scoped>
	.detail-page {
		padding-bottom: 160rpx;
	}

	.banner {
		width: 100%;

		.banner-img {
			width: 750rpx;
			height: 560rpx;
			background-color: #f0f2f5;
		}
	}

	.section {
		margin-top: 20rpx;
		padding: 30rpx;
		background-color: #ffffff;

		.price {
			display: block;
			font-size: 44rpx;
			font-weight: 700;
			color: #e74c3c;
		}

		.title {
			display: block;
			margin-top: 16rpx;
			font-size: 34rpx;
			font-weight: 600;
			color: #12212e;
			line-height: 1.4;
		}

		.tags {
			margin-top: 16rpx;
			display: flex;
			align-items: center;

			.tag {
				font-size: 22rpx;
				color: #2c6e8f;
				background-color: rgba(44, 110, 143, 0.1);
				padding: 4rpx 14rpx;
				border-radius: 20rpx;

				&.off {
					color: #8a94a6;
					background-color: #eef0f3;
					margin-left: 12rpx;
				}
			}

			.time {
				margin-left: 20rpx;
				font-size: 22rpx;
				color: #b8bfca;
			}
		}

		.section-title {
			display: block;
			font-size: 28rpx;
			font-weight: 600;
			color: #12212e;
			margin-bottom: 16rpx;
		}

		.desc {
			font-size: 28rpx;
			color: #555e6b;
			line-height: 1.7;
		}
	}

	.publisher {
		display: flex;
		align-items: center;

		.avatar {
			width: 80rpx;
			height: 80rpx;
			border-radius: 50%;
			background-color: #f0f2f5;
		}

		.pub-info {
			margin-left: 20rpx;
			display: flex;
			flex-direction: column;

			.pub-name {
				font-size: 30rpx;
				color: #12212e;
				font-weight: 600;
			}

			.pub-label {
				font-size: 22rpx;
				color: #b8bfca;
				margin-top: 6rpx;
			}
		}
	}

	/* 底部固定操作栏（仅操作栏，非整页 fixed 布局） */
	.bottom-bar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		padding: 16rpx 24rpx;
		padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
		background-color: #ffffff;
		box-shadow: 0 -2rpx 12rpx rgba(0, 0, 0, 0.06);

		.btn {
			flex: 1;
			height: 80rpx;
			line-height: 80rpx;
			font-size: 30rpx;
			border-radius: 40rpx;
			margin: 0 8rpx;
		}

		.contact {
			background-color: #2c6e8f;
			color: #ffffff;
		}

		.edit {
			background-color: #ffffff;
			color: #2c6e8f;
			border: 1rpx solid #2c6e8f;
		}

		.delete {
			background-color: #ffffff;
			color: #e74c3c;
			border: 1rpx solid #e74c3c;
		}
	}

	.not-found {
		padding: 200rpx 0;
		text-align: center;
		font-size: 28rpx;
		color: #b8bfca;
	}
</style>
