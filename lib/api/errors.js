export function httpError(message,status=400){return Object.assign(new Error(message),{status,expose:true})}
export function apiFailure(res,error) {
  let status=error?.expose && Number.isInteger(error.status)?error.status:error?.status===503?503:500
  if(error?.code==='23505'||error?.code==='23503')status=409
  else if(['23514','23502','22001','22003','22007','22008','22P02'].includes(error?.code))status=400
  else if(/^(08|53|57)/.test(error?.code||'')||['ECONNREFUSED','ETIMEDOUT','ENOTFOUND','42P01','42703'].includes(error?.code)||/Rate limiter unavailable/.test(error?.message||''))status=503
  const message=error?.expose?error.message:status===409?'Record conflicts with existing data.':status===400?'Invalid request data.':status===503?'Service temporarily unavailable. Please try again.':'Internal request failure.'
  return res.status(status).json({error:message})
}
