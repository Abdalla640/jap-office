export default defineEventHandler(async(event)=>{await requireUser(event);const q=async(s:string)=>{try{const[[r]]=await db().query(s) as any;return Number(r.n||0)}catch{return 0}}
return{employees:await q(`SELECT COUNT(*) n FROM employees WHERE status<>'ended' AND is_test=0`),
missingPhoto:await q(`SELECT COUNT(*) n FROM employees e WHERE status<>'ended' AND is_test=0 AND NOT EXISTS(SELECT 1 FROM employee_documents d WHERE d.file_no=e.file_no AND d.kind='photo' AND d.deleted_at IS NULL)`),
missingGender:await q(`SELECT COUNT(*) n FROM employees WHERE status<>'ended' AND is_test=0 AND COALESCE(gender,'')=''`),
missingResidenceFile:await q(`SELECT COUNT(*) n FROM employees WHERE status<>'ended' AND is_test=0 AND COALESCE(residence_file_no,'')=''`),
missingBasic:await q(`SELECT COUNT(*) n FROM employees WHERE status<>'ended' AND is_test=0 AND COALESCE(basic_salary,0)=0`),
vehicles:await q(`SELECT COUNT(*) n FROM garage_vehicles`),
missingMulkiyaFront:await q(`SELECT COUNT(*) n FROM garage_vehicles WHERE mulkiya_data IS NULL`),
missingMulkiyaBack:await q(`SELECT COUNT(*) n FROM garage_vehicles WHERE mulkiya_back_data IS NULL`),
missingUser:await q(`SELECT COUNT(*) n FROM garage_vehicles WHERE COALESCE(user_name,'')=''`)}})
