export function callPhone(phone: string) {
  if (phone) window.location.href = `tel:${phone.replace(/\s+/g, '')}`;
}

/** Opens a WhatsApp chat with a number, or the contact picker when no number is given. */
export function openWhatsApp(phone: string, text = '') {
  const digits = phone.replace(/\D+/g, '');
  window.open(`https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`, '_blank', 'noopener');
}
