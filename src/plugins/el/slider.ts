/* 按需加载滑块组件（含 input-number 与 tooltip 依赖样式）并维持主题覆盖顺序 */
import 'element-plus/theme-chalk/el-slider.css';
import 'element-plus/theme-chalk/el-input-number.css';
import 'element-plus/theme-chalk/el-tooltip.css';
import '@/styles/el-overrides/slider.css';

export { ElSlider } from 'element-plus';
