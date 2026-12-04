/* 按需加载表格组件并维持主题覆盖顺序：library CSS 必须先于 el-overrides */
import 'element-plus/theme-chalk/el-table.css';
import 'element-plus/theme-chalk/el-table-column.css';
import 'element-plus/theme-chalk/el-tooltip.css';
import '@/styles/el-overrides/table.css';

export { ElTable, ElTableColumn } from 'element-plus';
