import {Link} from 'react-router-dom'
import {responsiveImage,responsiveSrcSet} from '../lib/responsiveImages'
import './RomeCampaign.css'

const ROME_ID='rome-man-collection'
const ROME_MODELS=[636,65,634]
const GUESS_ID='navidad-guess'
const GUESS_MODELS=[544,545,110,460]
const ARTWORK={
 [ROME_ID]:{
   desktop:'/hero/rome-campaign-desktop.png',
   mobile:'/hero/rome-campaign-mobile.png',
   desktopWidth:1672,
   alt:'Rome Extradose Pour Homme, Lucky y Pour Homme sobre piedra travertino'
 },
 [GUESS_ID]:{
   title:'Guess Collection',
   desktop:'/hero/guess-campaign-desktop.webp',
   mobile:'/hero/guess-campaign-mobile.webp',
   desktopWidth:1671,
   alt:'Guess Girl Belle, Girl Guess, Guess for Women y Seductive Kiss sobre piedra rosada'
 }
}

function artworkEligible(campaign,id,models){
 const ids=(campaign?.productIds||[]).map(Number)
 const available=new Set((campaign?.products||[]).filter(p=>p.agotado!==true).map(p=>Number(p.id)))
 return campaign?.id===id && campaign?.count>1 &&
   models.every(modelId=>ids.includes(modelId)&&available.has(modelId))
}

// The images only appear while every depicted fragrance remains eligible and available.
export function isRomeCampaignReady(campaign){
 return artworkEligible(campaign,ROME_ID,ROME_MODELS) &&
   campaign.productIds.length===ROME_MODELS.length
}
export function isGuessCampaignReady(campaign){
 return artworkEligible(campaign,GUESS_ID,GUESS_MODELS)
}
// Shared campaign artwork for the landing and combo builder. Never show a
// campaign picture when one of the depicted models is no longer available.
export function getCampaignArtwork(campaign){
  return (isRomeCampaignReady(campaign)||isGuessCampaignReady(campaign)) ? ARTWORK[campaign.id] : null
}
export function RomeCampaign({campaign}){
 const artwork=ARTWORK[campaign.id]
 if(!artwork)return null
 const price='$'+Number(campaign.price).toLocaleString('en-US',{maximumFractionDigits:2})
 const target='/promociones/'+encodeURIComponent(campaign.id)
 const titleId='kf-campaign-title-'+campaign.id
 return <article className={'kf-rome-campaign'+(campaign.id===GUESS_ID?' kf-guess-campaign':'')} aria-labelledby={titleId}>
  <picture className="kf-rome-campaign-image">
   <source media="(max-width: 767px)" srcSet={responsiveSrcSet(artwork.mobile)||artwork.mobile} sizes="(max-width: 480px) 94vw, 90vw" width="1122" height="1402"/>
   <img src={responsiveImage(artwork.desktop,960)} srcSet={responsiveSrcSet(artwork.desktop)} sizes="(max-width: 1023px) 75vw, 900px" width={artwork.desktopWidth} height="941" alt={artwork.alt} loading="lazy" decoding="async"/>
  </picture>
  <div className="kf-rome-campaign-copy">
   <h3 id={titleId}>{artwork.title||campaign.name}</h3>
   <div className="kf-rome-campaign-offer"><span>{campaign.count} perfumes por</span><strong>{price}</strong></div>
   <p className="kf-rome-campaign-currency">Exclusivo en divisas</p>
   <Link to={target} className="kf-rome-campaign-cta">Armar combo <span aria-hidden="true">→</span></Link>
  </div>
 </article>
}
