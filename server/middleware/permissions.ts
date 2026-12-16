import { hasPermission, permissionForPath } from '../../shared/permissions'
export default defineEventHandler(async(event)=>{
 const path=getRequestURL(event).pathname;const p=permissionForPath(path);if(!p)return
 const u=await getUser(event);if(!u)return // route itself returns 401
 if(!hasPermission(u.role,u.permissions,p))throw createError({statusCode:403,statusMessage:'permission_denied'})
})
