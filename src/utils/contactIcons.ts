import { markRaw, type Component } from 'vue';
import {
  Cellphone,
  ChatDotRound,
  ChatLineRound,
  ChromeFilled,
  Compass,
  Connection,
  House,
  Iphone,
  Link,
  Location,
  MapLocation,
  Message,
  Monitor,
  Phone,
  Place,
  Platform,
  Position,
  Postcard,
  Promotion,
  Service,
  Star,
  User,
} from '@element-plus/icons-vue';

/**
 * 联系方式与个人站点可选图标白名单（唯一权威源）。
 * 禁止使用 `import * as Icons from '@element-plus/icons-vue'`，避免将全部 290+ SVG 图标打包进首屏入口。
 */
export const CONTACT_ICON_MAP = {
  Cellphone: markRaw(Cellphone),
  ChatDotRound: markRaw(ChatDotRound),
  ChatLineRound: markRaw(ChatLineRound),
  ChromeFilled: markRaw(ChromeFilled),
  Compass: markRaw(Compass),
  Connection: markRaw(Connection),
  House: markRaw(House),
  Iphone: markRaw(Iphone),
  Link: markRaw(Link),
  Location: markRaw(Location),
  MapLocation: markRaw(MapLocation),
  Message: markRaw(Message),
  Monitor: markRaw(Monitor),
  Phone: markRaw(Phone),
  Place: markRaw(Place),
  Platform: markRaw(Platform),
  Position: markRaw(Position),
  Postcard: markRaw(Postcard),
  Promotion: markRaw(Promotion),
  Service: markRaw(Service),
  Star: markRaw(Star),
  User: markRaw(User),
} satisfies Record<string, Component>;

export type ContactIconName = keyof typeof CONTACT_ICON_MAP;
export type ContactFieldType = 'email' | 'phone' | 'location' | 'website' | 'github' | 'custom';

export const CONTACT_ICON_OPTIONS: Record<'email' | 'phone' | 'location' | 'website', readonly ContactIconName[]> = {
  email: ['Message', 'Postcard', 'Promotion', 'ChatDotRound'],
  phone: ['Iphone', 'Phone', 'Cellphone', 'Service'],
  location: ['Location', 'MapLocation', 'Place', 'House'],
  website: ['Monitor', 'Link', 'ChromeFilled', 'Compass', 'Platform'],
};

export const CUSTOM_CONTACT_ICONS: readonly ContactIconName[] = [
  'Link',
  'Message',
  'ChatDotRound',
  'ChatLineRound',
  'Position',
  'Promotion',
  'Connection',
  'User',
  'Star',
  'Monitor',
];

export const DEFAULT_CONTACT_ICONS: Record<ContactFieldType, ContactIconName> = {
  email: 'Message',
  phone: 'Iphone',
  location: 'Location',
  website: 'Monitor',
  github: 'Platform',
  custom: 'Link',
};

/**
 * 按图标名解析白名单组件；历史数据若携带白名单外的图标名，则回退到对应字段的默认图标。
 */
export function resolveContactIcon(
  name?: string,
  fallbackName?: ContactIconName,
): Component | undefined {
  if (name && Object.prototype.hasOwnProperty.call(CONTACT_ICON_MAP, name)) {
    return CONTACT_ICON_MAP[name as ContactIconName];
  }
  return fallbackName ? CONTACT_ICON_MAP[fallbackName] : undefined;
}
