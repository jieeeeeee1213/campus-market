<template>
	<view class="edit-page">
		<view class="form">
			<!-- 标题 -->
			<view class="form-item">
				<text class="label">标题</text>
				<input
					class="input"
					v-model="form.title"
					placeholder="请输入物品标题（2-30字）"
					placeholder-class="ph"
					maxlength="30"
					@blur="handleTitleBlur"
				/>
			</view>

			<!-- 价格 -->
			<view class="form-item">
				<text class="label">价格</text>
				<view class="price-wrap">
					<text class="price-symbol">¥</text>
					<input
						class="input"
						v-model="form.price"
						type="digit"
						maxlength="8"
						placeholder="0-99999，最多两位小数"
						placeholder-class="ph"
						@blur="handlePriceBlur"
					/>
				</view>
			</view>

			<!-- 分类（点击弹层选择） -->
			<view class="form-item" @tap="showPicker = true">
				<text class="label">分类</text>
				<view class="picker-value">
					<text :class="form.category ? 'value' : 'ph'">{{ form.category || '请选择分类' }}</text>
					<text class="arrow">›</text>
				</view>
			</view>

			<!-- 描述 -->
			<view class="form-item column">
				<text class="label">描述</text>
				<textarea
					class="textarea"
					v-model="form.desc"
					placeholder="描述一下物品的成色、使用情况等（10-500字）"
					placeholder-class="ph"
					maxlength="500"
					@blur="handleDescBlur"
				/>
			</view>

			<!-- 图片上传：uni.chooseImage，最多 3 张，提交时上传到云存储 -->
			<view class="form-item column">
				<text class="label">图片（最多 3 张）</text>
				<view class="image-list">
					<view v-for="(img, idx) in images" :key="idx" class="img-box">
						<image class="img" :src="img.src" mode="aspectFill"></image>
						<view class="remove" @tap.stop="removeImage(idx)">×</view>
					</view>
					<view v-if="images.length < 3" class="img-box add" @tap="chooseImage">
						<text class="add-icon">+</text>
						<text class="add-text">添加图片</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 提交按钮：标题为空或正在上传/提交时置灰不可点 -->
		<view class="submit-wrap">
			<button
				class="submit-btn"
				:class="{ disabled: !canSubmit }"
				:disabled="!canSubmit"
				:loading="submitting"
				@tap="handleSubmit"
			>
				{{ submitting ? '上传中...' : isEdit ? '保存修改' : '发布物品' }}
			</button>
		</view>

		<!-- 分类选择弹层 -->
		<view v-if="showPicker" class="picker-mask" @tap="showPicker = false">
			<view class="picker-panel" @tap.stop>
				<view class="picker-title">选择分类</view>
				<view
					v-for="(c, i) in categories"
					:key="i"
					class="picker-option"
					:class="{ active: form.category === c }"
					@tap="pickCategory(c)"
				>
					<text>{{ c }}</text>
				</view>
				<view class="picker-cancel" @tap="showPicker = false">取消</view>
			</view>
		</view>
	</view>
</template>

<script setup>
	// 发布/编辑页：无 id 为新增（goods-obj.add），有 id 为编辑（goods-obj.update）
	// 校验规则统一来自 utils/validate.js，与云对象里的后端校验保持一致
	import { ref, reactive, computed } from 'vue'
	import { onShow } from '@dcloudio/uni-app'
	import { callObject, uploadImage, getTempFileURLs } from '../../utils/request.js'
	import { requireLogin } from '../../utils/auth.js'
	import { consumeEditItemId } from '../../utils/store.js'
	import {
		CATEGORIES,
		validateTitle,
		validateDesc,
		validatePrice,
		validateGoodsForm
	} from '../../utils/validate.js'

	// 分类必须与数据库 schema 的 enum 完全一致（统一从 validate.js 引入）
	const categories = CATEGORIES

	// 是否编辑模式
	const isEdit = ref(false)
	// 正在编辑的物品 id
	const editId = ref(null)
	// 分类弹层是否显示
	const showPicker = ref(false)
	// 提交中（含图片上传过程）
	const submitting = ref(false)

	// 文本表单数据
	const form = reactive({
		title: '',
		price: '',
		category: '',
		desc: ''
	})

	// 图片列表：每项 { src: 展示用地址, fileID: 云存储 fileID（新选的为空） }
	const images = ref([])

	// 提交按钮是否可用：标题非空且当前没有提交/上传任务
	const canSubmit = computed(() => form.title.trim().length > 0 && !submitting.value)

	// 标题失焦：即时校验并提示具体原因
	function handleTitleBlur() {
		const r = validateTitle(form.title)
		if (!r.ok) {
			uni.showToast({ title: r.msg, icon: 'none' })
		}
	}

	// 价格失焦：即时校验并提示具体原因
	function handlePriceBlur() {
		const r = validatePrice(form.price)
		if (!r.ok) {
			uni.showToast({ title: r.msg, icon: 'none' })
		}
	}

	// 描述失焦：即时校验并提示具体原因
	function handleDescBlur() {
		const r = validateDesc(form.desc)
		if (!r.ok) {
			uni.showToast({ title: r.msg, icon: 'none' })
		}
	}

	// 重置表单（新增模式调用）
	function resetForm() {
		isEdit.value = false
		editId.value = null
		form.title = ''
		form.price = ''
		form.category = ''
		form.desc = ''
		images.value = []
	}

	// 选择图片，最多 3 张，超出给出提示
	function chooseImage() {
		if (images.value.length >= 3) {
			uni.showToast({ title: '最多上传 3 张图片', icon: 'none' })
			return
		}
		const remain = 3 - images.value.length
		uni.chooseImage({
			count: remain,
			sizeType: ['compressed'],
			sourceType: ['album', 'camera'],
			success: (res) => {
				const chosen = (res.tempFilePaths || []).map((p) => ({ src: p, fileID: '' }))
				const next = images.value.concat(chosen)
				if (next.length > 3) {
					images.value = next.slice(0, 3)
					uni.showToast({ title: '最多上传 3 张图片', icon: 'none' })
				} else {
					images.value = next
				}
			}
		})
	}

	// 删除已选图片
	function removeImage(idx) {
		images.value.splice(idx, 1)
	}

	// 选择分类后关闭弹层
	function pickCategory(c) {
		form.category = c
		showPicker.value = false
	}

	/**
	 * 编辑模式：按 id 拉取详情并回填表单
	 * @param {string} id 物品 _id
	 */
	async function loadForEdit(id) {
		const res = await callObject('goods-obj', 'detail', { id }, { loading: false })
		if (res.code !== 0 || !res.data) {
			resetForm()
			return
		}
		const data = res.data
		isEdit.value = true
		editId.value = data._id
		form.title = data.title || ''
		form.price = data.price === undefined || data.price === null ? '' : String(data.price)
		form.category = data.category || ''
		form.desc = data.desc || ''
		// 已存在的图片：fileID 转临时链接用于展示，同时保留 fileID
		const urls = await getTempFileURLs(data.images || [])
		images.value = (data.images || []).map((fid, i) => ({ src: urls[i] || fid, fileID: fid }))
	}

	// 提交：整体校验 → 上传新图片 → 调 add / update
	async function handleSubmit() {
		if (!canSubmit.value) return

		// 提交前再整体校验一次，与后端保持同一套规则
		const check = validateGoodsForm({
			title: form.title,
			desc: form.desc,
			price: form.price,
			category: form.category,
			images: images.value
		})
		if (!check.ok) {
			uni.showToast({ title: check.msg, icon: 'none' })
			return
		}

		const title = form.title.trim()
		const desc = form.desc.trim()
		const priceStr = String(form.price).trim()

		// submitting 一置 true，按钮立即置灰，覆盖“图片未上传完成”的阶段
		submitting.value = true
		uni.showLoading({ title: '提交中...', mask: true })
		try {
			// 逐张上传：已上传过的直接复用 fileID，新选的才上传
			const fileIDs = []
			for (const img of images.value) {
				if (img.fileID) {
					fileIDs.push(img.fileID)
				} else {
					const fileID = await uploadImage(img.src)
					img.fileID = fileID
					fileIDs.push(fileID)
				}
			}

			const payload = {
				title,
				desc,
				price: Number(priceStr),
				category: form.category,
				images: fileIDs
			}

			let res
			if (isEdit.value) {
				res = await callObject('goods-obj', 'update', Object.assign({ id: editId.value }, payload), { loading: false })
			} else {
				res = await callObject('goods-obj', 'add', payload, { loading: false })
			}

			uni.hideLoading()
			if (res.code !== 0) return

			uni.showToast({ title: isEdit.value ? '修改成功' : '发布成功', icon: 'success' })
			setTimeout(() => {
				uni.switchTab({ url: '/pages/index/index' })
			}, 800)
		} catch (e) {
			uni.hideLoading()
			// 打印真实错误，便于区分是图片上传失败还是云对象调用失败
			console.error('[发布/编辑] 提交失败：', e)
			uni.showToast({ title: '网络不太稳定，请重试', icon: 'none' })
		} finally {
			submitting.value = false
		}
	}

	// 每次显示时先做登录守卫，再判断模式：优先读取详情页带来的待编辑 id，否则为新增
	onShow(async () => {
		// 未登录会跳到登录页，并记录登录后回到本页
		if (!requireLogin('/pages/edit/edit')) return

		const id = consumeEditItemId()
		if (id) {
			await loadForEdit(id)
		} else {
			resetForm()
		}
	})
</script>

<style lang="scss" scoped>
	.edit-page {
		min-height: 100vh;
		/* 预留提交栏 + tabBar 的高度，避免内容被遮挡 */
		padding-bottom: calc(200rpx + var(--window-bottom, 0px));
	}

	.form {
		margin-top: 20rpx;
		background-color: #ffffff;
	}

	.form-item {
		display: flex;
		align-items: center;
		padding: 28rpx 30rpx;
		border-bottom: 1rpx solid #f0f2f5;

		&.column {
			flex-direction: column;
			align-items: stretch;
		}

		.label {
			width: 130rpx;
			font-size: 30rpx;
			color: #12212e;
			font-weight: 600;
		}

		.input {
			flex: 1;
			font-size: 30rpx;
			color: #12212e;
		}

		.ph {
			color: #b8bfca;
		}

		.price-wrap {
			flex: 1;
			display: flex;
			align-items: center;

			.price-symbol {
				font-size: 32rpx;
				color: #e74c3c;
				margin-right: 8rpx;
			}
		}

		.picker-value {
			flex: 1;
			display: flex;
			align-items: center;
			justify-content: space-between;

			.value {
				font-size: 30rpx;
				color: #12212e;
			}

			.arrow {
				font-size: 36rpx;
				color: #b8bfca;
			}
		}

		.textarea {
			width: 100%;
			height: 180rpx;
			margin-top: 16rpx;
			font-size: 28rpx;
			color: #12212e;
			background-color: #f7f8fa;
			border-radius: 12rpx;
			padding: 16rpx;
			box-sizing: border-box;
		}
	}

	.image-list {
		display: flex;
		flex-wrap: wrap;
		margin-top: 16rpx;

		.img-box {
			position: relative;
			width: 200rpx;
			height: 200rpx;
			margin-right: 16rpx;
			margin-bottom: 16rpx;
			border-radius: 12rpx;
			overflow: hidden;
			background-color: #f0f2f5;

			.img {
				width: 100%;
				height: 100%;
			}

			.remove {
				position: absolute;
				top: 0;
				right: 0;
				width: 44rpx;
				height: 44rpx;
				line-height: 40rpx;
				text-align: center;
				background-color: rgba(0, 0, 0, 0.5);
				color: #ffffff;
				font-size: 32rpx;
				border-bottom-left-radius: 12rpx;
			}

			&.add {
				display: flex;
				flex-direction: column;
				align-items: center;
				justify-content: center;
				border: 2rpx dashed #d0d5dd;
				background-color: #fafbfc;

				.add-icon {
					font-size: 56rpx;
					color: #b8bfca;
					line-height: 1;
				}

				.add-text {
					margin-top: 8rpx;
					font-size: 22rpx;
					color: #b8bfca;
				}
			}
		}
	}

	/* 底部固定提交栏（仅提交栏，非整页 fixed 布局） */
	.submit-wrap {
		position: fixed;
		left: 0;
		right: 0;
		/* 关键：本页是 tabBar 页面，fixed 的 bottom 要加上 tabBar 高度，否则会盖住底部导航栏 */
		bottom: var(--window-bottom, 0px);
		padding: 16rpx 30rpx;
		padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
		background-color: #ffffff;
		box-shadow: 0 -2rpx 12rpx rgba(0, 0, 0, 0.06);

		.submit-btn {
			height: 88rpx;
			line-height: 88rpx;
			background-color: #2c6e8f;
			color: #ffffff;
			font-size: 32rpx;
			border-radius: 44rpx;

			/* 置灰态：标题为空或正在上传/提交 */
			&.disabled {
				background-color: #a9c2cf;
				color: #f2f6f8;
			}
		}
	}

	/* 分类选择底部弹层 */
	.picker-mask {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background-color: rgba(0, 0, 0, 0.4);
		display: flex;
		align-items: flex-end;
		z-index: 99;

		.picker-panel {
			width: 100%;
			background-color: #ffffff;
			border-top-left-radius: 24rpx;
			border-top-right-radius: 24rpx;
			padding-bottom: calc(20rpx + env(safe-area-inset-bottom));

			.picker-title {
				text-align: center;
				padding: 28rpx 0;
				font-size: 30rpx;
				color: #12212e;
				font-weight: 600;
				border-bottom: 1rpx solid #f0f2f5;
			}

			.picker-option {
				padding: 28rpx 0;
				text-align: center;
				font-size: 30rpx;
				color: #12212e;
				border-bottom: 1rpx solid #f5f6f8;

				&.active {
					color: #2c6e8f;
					font-weight: 600;
				}
			}

			.picker-cancel {
				padding: 28rpx 0;
				text-align: center;
				font-size: 30rpx;
				color: #8a94a6;
			}
		}
	}
</style>
