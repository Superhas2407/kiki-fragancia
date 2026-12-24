import {Link} from 'react-router-dom'
import {responsiveImage,responsiveSrcSet} from '../lib/responsiveImages'
import {canDisplayComboArtwork,unavailableArtworkModels} from '../lib/campaign-availability'
import './RomeCampaign.css'

const ROME_ID='rome-man-collection'
const ROME_MODELS=[636,65,634]
const GUESS_ID='navidad-guess'
const GUESS_MODELS=[544,545,110,460]
const ROME_FEMME_ID='rome-pour-femme-collection'
const ROME_FEMME_MODELS=[571,463,635,641,430]
const ODYSSEY_ID='navidad-odyssey'
const ODYSSEY_MODELS=[36,42,39,43]
const ARTWORK={
 [ROME_ID]:{
   depicted:ROME_MODELS,
   tabTitle:'Rome Man',
   desktop:'/hero/rome-campaign-desktop.png',
   mobile:'/hero/rome-campaign-mobile.png',
   desktopWidth:1672,
   alt:'Rome Extradose Pour Homme, Lucky y Pour Homme sobre piedra travertino'
 },
 [GUESS_ID]:{
   depicted:GUESS_MODELS,
   title:'Guess Collection',
   tabTitle:'Guess',
   theme:'wine',
   desktop:'/hero/guess-campaign-desktop.webp',
   mobile:'/hero/guess-campaign-mobile.webp',
   desktopWidth:1671,
   alt:'Guess Girl Belle, Girl Guess, Guess for Women y Seductive Kiss sobre piedra rosada'
 },
 [ROME_FEMME_ID]:{
   depicted:ROME_FEMME_MODELS,
   title:'Rome Pour Femme Collection',
   tabTitle:'Rome Femme',
   theme:'wine',
   desktop:'/hero/rome-femme-campaign-desktop.webp',
   mobile:'/hero/rome-femme-campaign-mobile.webp',
   desktopWidth:1672,
   alt:'Rome La Bomba, Pink PP Vanille, Melancholia, Ivory y Extradose Pour Femme sobre mármol'
 },
 [ODYSSEY_ID]:{
   depicted:ODYSSEY_MODELS,
   title:'Armaf Odyssey Collection',
   tabTitle:'Odyssey',
   theme:'teal',
   desktop:'/hero/odyssey-campaign-desktop.webp',
   mobile:'/hero/odyssey-campaign-mobile.webp',
   desktopWidth:1672,
   alt:'Odyssey Bahamas, Go Mango, Dubai Chocolat y Homme en un escenario tropical de piedra y verde petróleo'
 }
}

function artworkEligible(campaign,id){
 return campaign?.id===id && canDisplayComboArtwork(campaign)
}

// Keep a campaign's approved artwork as long as its combo can be completed.
export function isRomeCampaignReady(campaign){
 return artworkEligible(campaign,ROME_ID)
}
export function isGuessCampaignReady(campaign){
 return artworkEligible(campaign,GUESS_ID)
}
export function isRomeFemmeCampaignReady(campaign){
 return artworkEligible(campaign,ROME_FEMME_ID)
}
export function isOdysseyCampaignReady(campaign){
 return artworkEligible(campaign,ODYSSEY_ID)
}
export function getCampaignArtwork(campaign){
 if(!(isRomeCampaignReady(campaign)||isGuessCampaignReady(campaign)||isRomeFemmeCampaignReady(campaign)||isOdysseyCampaignReady(campaign)))return null
 const artwork=ARTWORK[campaign.id]
 const unavailableCount=unavailableArtworkModels(campaign,artwork.depicted)
 return {...artwork,unavailableCount}
}
export function artworkStockNotice(artwork){
 const count=artwork?.unavailableCount||0
 return count===1?'1 modelo de la imagen no está disponible.':count>1?count+' modelos de la imagen no están disponibles.':''
}
export function RomeCampaign({campaign}){
 const artwork=getCampaignArtwork(campaign)
 if(!artwork)return null
 const price='$'+Number(campaign.price).toLocaleString('en-US',{maximumFractionDigits:2})
 const target='/promociones/'+encodeURIComponent(campaign.id)
 const titleId='kf-campaign-title-'+campaign.id
 return <article className={'kf-rome-campaign'+(artwork.theme==='wine'?' kf-guess-campaign':artwork.theme==='teal'?' kf-odyssey-campaign':'')} aria-labelledby={titleId}>
  <picture className="kf-rome-campaign-image">
   <source media="(max-width: 767px)" srcSet={responsiveSrcSet(artwork.mobile)||artwork.mobile} sizes="(max-width: 480px) 94vw, 90vw" width="1122" height="1402"/>
   <img src={responsiveImage(artwork.desktop,960)} srcSet={responsiveSrcSet(artwork.desktop)} sizes="(max-width: 1023px) 75vw, 900px" width={artwork.desktopWidth} height="941" alt={artwork.alt} loading="lazy" decoding="async"/>
  </picture>
  <div className="kf-rome-campaign-copy">
   <h3 id={titleId}>{artwork.title||campaign.name}</h3>
   <div className="kf-rome-campaign-offer"><span>{campaign.count} perfumes por</span><strong>{price}</strong></div>
   <p className="kf-rome-campaign-currency">Exclusivo en divisas</p>
   {artwork.unavailableCount>0 && <p className="kf-rome-campaign-stock">{artworkStockNotice(artwork)}</p>}
   <Link to={target} className="kf-rome-campaign-cta">Armar combo <span aria-hidden="true">→</span></Link>
  </div>
 </article>
}
