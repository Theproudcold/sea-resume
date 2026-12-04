/* 按需加载标签页组件并维持主题覆盖顺序 */
import 'element-plus/theme-chalk/el-tabs.css';
import 'element-plus/theme-chalk/el-tab-pane.css';
import '@/styles/el-overrides/tabs.css';

export { ElTabs, ElTabPane } from 'element-plus';
