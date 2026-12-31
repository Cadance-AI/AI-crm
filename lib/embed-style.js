/** Colours and fonts offered for the website embeds (class booking and chat). */

export const LIGHT = { bg: '#ffffff', text: '#1f1421' }
export const DARK = { bg: '#1c1120', text: '#fbf6ee' }

export const SYSTEM_FONTS = ['Arial', 'Georgia', 'Helvetica', 'Times New Roman', 'Verdana']
// Keep in step with WEB_FONTS in the backend's classBookingWidget.js and chatWidget.js, which load these.
export const WEB_FONTS = ['Fraunces', 'Inter', 'Lato', 'Lora', 'Montserrat', 'Nunito', 'Open Sans', 'Playfair Display', 'Poppins', 'Raleway', 'Roboto']
export const CUSTOM_FONT = '__custom'

function luminance(hex) {
  const channel = (i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/** WCAG contrast of two #rrggbb colours: 4.5 is the usual floor for body text. */
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

export const isDark = (bg) => luminance(bg) < 0.2
