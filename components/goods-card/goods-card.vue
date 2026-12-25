<template>
	<!-- 物品卡片：左图右文，供首页、我的发布等列表复用 -->
	<view class="goods-card" @tap="handleTap">
		<image class="cover" :src="item.cover || '/static/logo.png'" mode="aspectFill"></image>
		<view class="info">
			<text class="title">{{ item.title }}</text>
			<view class="meta">
				<text class="price">¥{{ item.price }}</text>
				<text class="time">{{ timeText }}</text>
			</view>
			<text class="category">{{ item.category }}</text>
		</view>
	</view>
</template>

<script setup>
	// 物品卡片组件：只负责展示，不发起任何请求
	// 父组件通过 :item 传入物品对象，点击时通过 @tap 把 item 回传给父组件
	import { computed } from 'vue'

	// 物品数据：字段与 goods 表保持一致（_id、title、price、category、create_time、images）
	const props = defineProps({
		item: {
			type: Object,
			default: () => ({})
		}
	})

	// 点击事件，把当前物品回传给父组件
	const emit = defineEmits(['tap'])

	// 格式化发布时间：1 小时内显示“x分钟前”，24 小时内显示“x小时前”，更早显示月-日
	function formatTime(ts) {
		if (!ts) return ''
		const diff = Date.now() - ts
		const hour = 1000 * 60 * 60
		if (diff < hour) {
			const m = Math.max(1, Math.floor(diff / (1000 * 60)))
			return m + '分钟前'
		}
		if (diff < hour * 24) {
			return Math.floor(diff / hour) + '小时前'
		}
		const d = new Date(ts)
		return d.getMonth() + 1 + '-' + d.getDate()
	}

	// 计算展示用时间文案
	const timeText = computed(() => formatTime(props.item.create_time))

	// 点击卡片：把 item 抛给父组件处理跳转
	function handleTap() {
		emit('tap', props.item)
	}
</script>

<style lang="scss" scoped>
	.goods-card {
		display: flex;
		background-color: #ffffff;
		border-radius: 16rpx;
		padding: 20rpx;
		margin-bottom: 20rpx;

		.cover {
			width: 200rpx;
			height: 200rpx;
			border-radius: 12rpx;
			background-color: #f0f2f5;
			flex-shrink: 0;
		}

		.info {
			flex: 1;
			margin-left: 20rpx;
			display: flex;
			flex-direction: column;
			justify-content: space-between;
			min-width: 0;

			.title {
				font-size: 30rpx;
				font-weight: 600;
				color: #12212e;
				line-height: 1.4;
				overflow: hidden;
				text-overflow: ellipsis;
				display: -webkit-box;
				-webkit-line-clamp: 2;
				-webkit-box-orient: vertical;
			}

			.meta {
				display: flex;
				align-items: center;
				justify-content: space-between;

				.price {
					font-size: 34rpx;
					font-weight: 700;
					color: #e74c3c;
				}

				.time {
					font-size: 22rpx;
					color: #b8bfca;
				}
			}

			.category {
				align-self: flex-start;
				font-size: 22rpx;
				color: #2c6e8f;
				background-color: rgba(44, 110, 143, 0.1);
				padding: 4rpx 14rpx;
				border-radius: 20rpx;
			}
		}
	}
</style>
