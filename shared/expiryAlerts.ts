// Emirates ID expiry remains employee data, not a tracked expiry alert.
export const expiryAlertFields = ['passport_expiry', 'visa_expiry'] as const
export function nearestAlertExpiry(row: { passport_expiry?: string | null; visa_expiry?: string | null }) {
  return expiryAlertFields.map(key => row[key]).filter((date): date is string => !!date).sort()[0] || null
}
export const nearestExpiryAlertSql = "LEAST(IFNULL(passport_expiry,'9999-12-31'),IFNULL(visa_expiry,'9999-12-31'))"
export const expiredAlertSql = "((passport_expiry IS NOT NULL AND passport_expiry<CURDATE()) OR (under_renewal=0 AND visa_expiry IS NOT NULL AND visa_expiry<CURDATE()))"
