// Keep the entire invitation in one text item. Some share targets split a
// separate URL and message, or discard one of them.
export function invitationMessage(name: string, url: string, code?: string) {
  if (!code) return "🎄 ¡Acá está la lista de deseos de nuestro Amigo Secreto!\n" + url;
  return [
    `¡Hola, ${name}! 🎁 Te llegó tu invitación al Amigo Secreto.`,
    `Tu código personal es ${code}. No reenvíes este mensaje.`,
    url,
  ].join("\n\n");
}
