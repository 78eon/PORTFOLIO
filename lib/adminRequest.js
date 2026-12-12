// A failed operation must never clear input or remove a row from the UI.
export async function adminRequest(url, options) {
  let response
  try { response=await fetch(url,options) }
  catch { throw new Error('Unable to connect. Your changes have not been saved. Please retry.') }
  let data
  if(response.status!==204) {
    try { data=await response.json() }
    catch { throw new Error('Unexpected server response. Your changes have not been confirmed. Please retry.') }
  }
  if(!response.ok) {
    const messages={401:'Session expired. Sign in again; your changes have not been saved.',403:'Operation forbidden. Your changes have not been saved.',429:'Too many requests. Please wait before retrying.',503:'Service temporarily unavailable. Your changes have not been saved.'}
    throw new Error(messages[response.status] || data?.error || 'Operation failed. Please retry.')
  }
  return data
}
