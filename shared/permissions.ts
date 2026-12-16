export const PERMISSIONS=['employees','letters','payroll','garage','insurance','reports','settings','users'] as const
export type Permission=typeof PERMISSIONS[number]
export function parsePermissions(v:any):Permission[]|null{if(v==null||v==='')return null;try{const a=typeof v==='string'?JSON.parse(v):v;return Array.isArray(a)?a.filter((x:any)=>PERMISSIONS.includes(x)):null}catch{return null}}
export function hasPermission(role:string,perms:Permission[]|null,p:Permission){return role==='manager'||perms===null||perms.includes(p)}
export function permissionForPath(path:string):Permission|null{
 if(/^\/api\/(employees|leave|permits)/.test(path))return'employees'
 if(/^\/api\/(letters|papers|templates|addressees|type-styles)/.test(path))return'letters'
 if(/^\/api\/payroll/.test(path))return'payroll'
 if(/^\/api\/garage/.test(path))return'garage'
 if(/^\/api\/insurance/.test(path))return'insurance'
 if(/^\/api\/reports/.test(path))return'reports'
 if(/^\/api\/users/.test(path))return'users'
 if(/^\/api\/(settings|backup|office-mail|hr-documents|import)/.test(path))return'settings'
 return null}
