import {Link} from 'react-router-dom'
import {responsiveImage,responsiveSrcSet} from '../lib/responsiveImages'
import './RomeCampaign.css'

const ROME_ID='rome-man-collection'
const ROME_MODELS=[636,65,634]
const DESKTOP='/hero/rome-campaign-desktop.png'
const MOBILE='/hero/rome-campaign-mobile.png'

// The artwork depicts exactly these three models. If any is removed or
// unavailable, fall back to the normal campaign card with current participants.
export function isRomeCampaignReady(campaign){
 const ids=(campaign?.productIds||[]).map(Number)
 const available=new Set((campaign?.products||[]).filter(p=>p.agotado!==true).map(p=>Number(p.id)))
 return campaign?.id===ROME_ID && campaign?.count>1 && ids.length===ROME_MODELS.length &&
   ROME_MODELS.every(id=>ids.includes(id)&&available.has(id))
}
export function RomeCampaign({campaign}){
 const price='$'+Number(campaign.price).toLocaleString('en-US',{maximumFractionDigits:2})
 const target='/promociones/'+encodeURIComponent(campaign.id)
 return <article className="kf-rome-campaign" aria-labelledby="kf-rome-title">
  <picture className="kf-rome-campaign-image">
   <source media="(max-width: 767px)" srcSet={responsiveSrcSet(MOBILE)||MOBILE} sizes="(max-width: 480px) 94vw, 90vw" width="1122" height="1402"/>
   <img src={responsiveImage(DESKTOP,960)} srcSet={responsiveSrcSet(DESKTOP)} sizes="(max-width: 1023px) 75vw, 900px" width="1672" height="941" alt="Rome Extradose Pour Homme, Lucky y Pour Homme sobre piedra travertino" loading="lazy" decoding="async"/>
  </picture>
  <div className="kf-rome-campaign-copy">
   <h3 id="kf-rome-title">{campaign.name}</h3>
   <div className="kf-rome-campaign-offer"><span>{campaign.count} perfumes por</span><strong>{price}</strong></div>
   <p className="kf-rome-campaign-currency">Exclusivo en divisas</p>
   <Link to={target} className="kf-rome-campaign-cta">Armar combo <span aria-hidden="true">→</span></Link>
  </div>
 </article>
}
