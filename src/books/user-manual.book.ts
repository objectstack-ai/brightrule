import { defineBook } from '@objectstack/spec';

// 用户手册的目录：每章取 src/docs 里同一前缀的页面，章内按页面开头的 order 排。
// 网站（apps/site）从这个文件读各章的名称和顺序，所以每章写成一行，格式不要改。
export const UserManual = defineBook({
  name: 'brightrule_user_manual',
  label: '明规用户手册',
  description: '员工怎样查制度、问制度，制度管理员怎样维护制度和处理意见。',
  icon: 'book-open',
  order: 1,
  groups: [
    { key: 'staff', label: '员工手册', order: 0, include: 'brightrule_staff_*' },
    { key: 'admin', label: '制度管理员手册', order: 1, include: 'brightrule_admin_*' },
  ],
});
