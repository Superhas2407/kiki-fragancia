// Count distinct, currently available participant models, not the bottles shown in the artwork.
export function availableCampaignModels(campaign){
  const participants=new Set((campaign?.productIds||[]).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0))
  return new Set((campaign?.products||[]).filter(p=>p&&p.agotado!==true)
    .map(p=>Number(p.id)).filter(id=>participants.has(id)))
}

export function canDisplayComboArtwork(campaign){
  const count=Number(campaign?.count)
  return campaign?.active!==false && Number.isInteger(count) && count>1 &&
    availableCampaignModels(campaign).size>=count
}

export function unavailableArtworkModels(campaign, depicted=[]){
  const available=availableCampaignModels(campaign)
  return [...new Set(depicted.map(Number))].filter(id=>!available.has(id)).length
}
