<script setup>
	// App.vue：应用根组件，仅处理应用级生命周期与全局样式
	import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'

	// 应用启动时执行（登录态校验放在各 tab 页的 onShow 中处理）
	onLaunch(() => {
		console.log('App Launch')
	})

	// 应用从后台进入前台时执行
	onShow(() => {
		console.log('App Show')
	})

	// 应用从前台进入后台时执行
	onHide(() => {
		console.log('App Hide')
	})
</script>

<style>
	/* 全局公共样式：统一页面背景色与字体，所有页面默认继承 */
	page {
		background-color: #f5f6f8;
		font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Helvetica,
			'PingFang SC', 'Microsoft YaHei', sans-serif;
	}
</style>
