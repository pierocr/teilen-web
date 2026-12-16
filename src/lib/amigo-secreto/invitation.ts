// Keep the entire invitation in one text item. Some share targets split a
// separate URL and message, or discard one of them.
export function invitationMessage(name: string, url: string, personal = false) {
  if (!personal) return "🎄 ¡Acá está la lista de deseos de nuestro Amigo Secreto!\n" + url;
  return [
    `¡Hola, ${name}! 🎁 Te llegó tu invitación al Amigo Secreto.`,
    "Este enlace es solo para ti. No lo reenvíes.",
    url,
  ].join("\n\n");
}
