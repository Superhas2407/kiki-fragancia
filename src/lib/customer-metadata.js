// Customer metadata only. Never used for access-control decisions.
export async function updateCustomerMetadata(expectedUserId,patch){
  const {supabase}=await import('./supabaseClient')
  const {data,error:sessionError}=await supabase.auth.getSession()
  if(sessionError||data?.session?.user?.id!==expectedUserId)throw Error('La sesión cambió')
  const {data:updated,error}=await supabase.auth.updateUser({data:patch})
  if(error||updated?.user?.id!==expectedUserId)throw error||Error('La sesión cambió')
  return updated.user
}
