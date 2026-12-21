import { Link, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useCookieConsent, setCookieConsent } from '../lib/cookie-consent'
import Footer from '../components/Footer'
import { Helmet } from 'react-helmet-async'

const SECTIONS = [
  {
    title: '1. Identificación',
    body: `KiKi Fragancia es una tienda venezolana de perfumería de lujo con sede en CC Todo Tecnología, Local #29, Av. Francisco de Miranda, Los Cortijos, Caracas, Venezuela. Operamos bajo las leyes de la República Bolivariana de Venezuela.

Contacto: @kiki_fragancia (Instagram) · 0414-911-2002 (WhatsApp).`,
  },
  {
    title: '2. Objeto',
    body: `Estos Términos y Condiciones regulan el acceso y uso del sitio web kikifragancia.com, así como la compra de fragancias originales y productos relacionados a través de nuestros canales de venta (sitio web, WhatsApp e Instagram).

Al navegar por el sitio o realizar un pedido, aceptas las presentes condiciones en su totalidad.`,
  },
  {
    title: '3. Productos',
    body: `Todos los productos ofrecidos en kikifragancia.com son fragancias 100% originales y verificadas, provenientes de las mejores casas del mundo.

Las imágenes, descripciones y notas olfativas son referenciales. Nos reservamos el derecho de modificar el catálogo, los precios y la disponibilidad sin previo aviso.`,
  },
  {
    title: '4. Precios y moneda',
    body: `Los precios se expresan en moneda extranjera como referencia (REF). El pago en divisa aplica exclusivamente para precios promocionales o precios especiales.

El pago en bolívares (Bs.) se realiza según la tasa BCV Euro vigente al momento del pago.

KiKi Fragancia no es responsable de variaciones cambiarias entre el momento del pedido y el momento del pago. El precio confirmado en el momento de la orden es el que aplica.`,
  },
  {
    title: '5. Proceso de pedido',
    body: `Los pedidos se gestionan a través de WhatsApp (+58 414-911-2002). Al iniciar una conversación con nosotros:

• Confirmarás la fragancia, tamaño y cantidad.
• Recibirás el monto total y las instrucciones de pago.
• El pedido se reserva una vez confirmado el pago.

KiKi Fragancia no está obligada a aceptar un pedido hasta que el pago haya sido verificado.`,
  },
  {
    title: '6. Envíos',
    body: `Realizamos envíos a todo el territorio nacional venezolano. Los tiempos y costos de envío se informan al momento de confirmar el pedido según la ciudad de destino.

Para pedidos especiales como el Día del Padre u otras campañas, se indica una fecha límite de pedido para garantizar la entrega en tiempo.`,
  },
  {
    title: '7. Devoluciones y cambios',
    body: `Debido a la naturaleza de los productos de perfumería, no se aceptan devoluciones de frascos abiertos o usados.

Aceptamos cambios o devoluciones únicamente en los siguientes casos:
• Producto recibido en mal estado o defectuoso (envases rotos, sellado violado).
• Error en el producto enviado (fragancia distinta a la pedida).

Para gestionar un cambio, el cliente debe contactarnos en un plazo máximo de 48 horas tras recibir el pedido, con foto o video como evidencia. El producto debe estar en su empaque original, sin abrir.`,
  },
  {
    title: '8. Privacidad y cookies',
    body: `El sitio utiliza almacenamiento esencial para recordar tus preferencias, mantener la sesión y gestionar funciones como el carrito y los favoritos. Estas funciones no requieren aceptar las herramientas opcionales.

Con tu autorización, la tienda activa herramientas de medición de Vercel (Analytics y Speed Insights) y el píxel de Meta para medición publicitaria. Si eliges solo esenciales, esas herramientas no se cargan. Puedes cambiar tu elección en esta página; el cambio no elimina datos que se hayan enviado previamente.

Los datos de contacto que compartes a través de WhatsApp (nombre, número, dirección de entrega) se utilizan para gestionar tu pedido.`,
  },
  {
    title: '9. Propiedad intelectual',
    body: `Todo el contenido de kikifragancia.com — incluyendo el diseño, logotipo, textos, fotografías y código fuente — es propiedad de KiKi Fragancia o de sus respectivos titulares con licencia de uso.

Está prohibida la reproducción, distribución o uso comercial de cualquier contenido sin autorización escrita previa.`,
  },
  {
    title: '10. Limitación de responsabilidad',
    body: `KiKi Fragancia no será responsable por daños indirectos, pérdidas de datos ni por interrupciones del servicio derivadas de causas ajenas a nuestra operación (cortes de luz, fallas del operador, casos de fuerza mayor).

Hacemos el mayor esfuerzo por mantener la información del sitio actualizada y precisa, pero no garantizamos su exactitud en todo momento.`,
  },
  {
    title: '11. Modificaciones',
    body: `Nos reservamos el derecho de actualizar estos Términos y Condiciones en cualquier momento. Los cambios entran en vigencia desde su publicación en el sitio web. El uso continuado del sitio implica la aceptación de las condiciones vigentes.`,
  },
  {
    title: '12. Legislación aplicable',
    body: `Estos Términos y Condiciones se rigen por las leyes de la República Bolivariana de Venezuela. Cualquier disputa será resuelta ante los tribunales competentes de la ciudad de Caracas.`,
  },
]

const SECTION_IDS = ['identificacion','objeto','productos','precios','pedidos','envios','cambios','cookies','propiedad','responsabilidad','modificaciones','legislacion']

function CookiePreferences() {
  const consent = useCookieConsent()
  return <div className="kf-privacy-panel" aria-label="Preferencias de cookies">
    <h3>Controla tus preferencias</h3>
    <div className="kf-privacy-option"><div><strong>Esenciales</strong><p>Sesión, carrito, favoritos y preferencias de navegación.</p></div><span className="kf-privacy-status">Siempre disponibles</span></div>
    <div className="kf-privacy-option"><div><strong>Medición y publicidad</strong><p>Vercel Analytics, Speed Insights y el píxel de Meta.</p></div><span className="kf-privacy-status" data-enabled={consent === 'accepted'}>{consent === 'accepted' ? 'Permitidas' : 'No permitidas'}</span></div>
    <p className="kf-privacy-current" role="status">{consent === 'accepted' ? 'Preferencia guardada: opcionales aceptadas.' : consent === 'rejected' ? 'Preferencia guardada: solo esenciales.' : 'Aún no has guardado una preferencia.'}</p>
    <div className="kf-privacy-actions"><button type="button" onClick={() => setCookieConsent('rejected')}>Solo esenciales</button><button type="button" onClick={() => setCookieConsent('accepted')}>Aceptar opcionales</button></div>
  </div>
}

export default function TerminosPage() {
  const { hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    const section = document.getElementById(hash.slice(1))
    if (section) requestAnimationFrame(() => section.scrollIntoView({ behavior: 'auto', block: 'start' }))
  }, [hash])
  return (
    <>
      <main className="terminos-page terminos-page--retail">
        <Helmet>
          <title>Términos y Condiciones · KiKi Fragancia</title>
          <meta name="description" content="Términos y condiciones de uso, política de ventas, devoluciones y privacidad de KiKi Fragancia." />
          <link rel="canonical" href="https://kikifragancia.com/terminos-y-condiciones" />
          <meta name="robots" content="noindex" />
        </Helmet>
        <div className="terminos-inner">
          <Link to="/" className="terminos-back">← Volver al inicio</Link>
          <header className="terminos-header">
            <h1 className="terminos-title">Términos y condiciones</h1>
            <p>Información sobre tus compras, envíos y privacidad en Kiki Fragancia.</p>
            <p className="terminos-date">Condiciones comerciales: junio de 2026 · Información de cookies revisada en diciembre de 2026</p>
          </header>
          <div className="terminos-layout">
            <nav className="terminos-index" aria-label="Contenido de los términos">
              <h2>Contenido</h2>
              {SECTIONS.map((s,i) => <a href={'#' + SECTION_IDS[i]} key={s.title}>{s.title}</a>)}
            </nav>
            <div className="terminos-body">
              {SECTIONS.map((s,i) => (
                <section key={s.title} id={SECTION_IDS[i]} className="terminos-section">
                  <h2 className="terminos-section-title">{s.title}</h2>
                  {s.body.split('\n\n').map((para, j) => <p key={j} className="terminos-para">{para}</p>)}
                  {SECTION_IDS[i] === 'cookies' && <CookiePreferences />}
                </section>
              ))}
              <div className="terminos-help">
                <h2>¿Tienes alguna duda?</h2>
                <p>Escríbenos para aclarar cualquier consulta sobre tu compra.</p>
                <a href={`https://wa.me/584149112002?text=${encodeURIComponent('Hola! Tengo una duda sobre los términos y condiciones de la tienda.')}`} target="_blank" rel="noopener noreferrer" className="terminos-wa-link">Hablar por WhatsApp →</a>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
